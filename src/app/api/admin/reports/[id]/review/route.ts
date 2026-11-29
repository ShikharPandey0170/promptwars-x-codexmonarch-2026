import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { parseJsonBody } from '@/lib/api-utils';
import { requireAuth } from '@/lib/auth-server';
import { getAdminDb } from '@/lib/firebase-admin';
import {
  isFreeWebmailDomain,
  scoreOfferRisk,
  type BlacklistMatchInput,
} from '@/lib/risk-engine';
import { ReviewReportBodySchema } from '@/lib/schemas';

const MAX_BLACKLIST_RESCORE = 500;
const RESCORE_BATCH_SIZE = 400;

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authResult = await requireAuth(request, ['ADMIN']);
  if (!authResult.ok) return authResult.response;

  const body = await parseJsonBody(request, ReviewReportBodySchema);
  if (!body.ok) return body.response;

  const { id } = await params;
  const db = getAdminDb();
  const reportRef = db.collection('fraudReports').doc(id);
  const { decision, adminNotes } = body.data;

  const txResult = await db.runTransaction(async (tx) => {
    const reportSnap = await tx.get(reportRef);
    if (!reportSnap.exists) {
      return { kind: 'not_found' as const };
    }

    const report = reportSnap.data()!;
    if (report.status !== 'PENDING') {
      return { kind: 'already_reviewed' as const, status: report.status };
    }

    const now = new Date().toISOString();
    const normalizedCompany = String(report.normalizedCompany ?? '');
    const hrDomain = typeof report.hrDomain === 'string' ? report.hrDomain : null;
    const corporateDomain = hrDomain && !isFreeWebmailDomain(hrDomain) ? hrDomain : null;

    let blacklistDocId: string | null = null;
    let existingBlData: FirebaseFirestore.DocumentData | undefined;

    if (decision === 'APPROVED') {
      const key = normalizedCompany || corporateDomain || id;
      blacklistDocId = createHash('sha256').update(key).digest('hex').slice(0, 24);
      const blSnap = await tx.get(db.collection('blacklist').doc(blacklistDocId));
      existingBlData = blSnap.exists ? blSnap.data() : undefined;
    }

    tx.update(reportRef, {
      status: decision,
      adminNotes,
      reviewedByUid: authResult.uid,
      reviewedAt: now,
    });

    const reviewLogRef = db.collection('auditLogs').doc();
    tx.set(reviewLogRef, {
      logId: reviewLogRef.id,
      action: 'FRAUD_REPORT_REVIEWED',
      actorUid: authResult.uid,
      actorRole: 'ADMIN',
      targetType: 'FRAUD_REPORT',
      targetId: id,
      metadata: { decision, companyName: report.companyName },
      createdAt: now,
    });

    if (decision === 'APPROVED' && blacklistDocId) {
      const prevSources = Array.isArray(existingBlData?.sourceReportIds)
        ? (existingBlData!.sourceReportIds as string[])
        : [];
      const sourceReportIds = prevSources.includes(id) ? prevSources : [...prevSources, id];
      const reason = `${report.reasonCategory}: ${adminNotes}`;

      const blRef = db.collection('blacklist').doc(blacklistDocId);
      tx.set(
        blRef,
        {
          entryId: blacklistDocId,
          companyName: report.companyName,
          normalizedCompany,
          domain: corporateDomain ?? existingBlData?.domain ?? null,
          reason,
          evidenceCount: sourceReportIds.length,
          sourceReportIds,
          addedByUid: existingBlData?.addedByUid ?? authResult.uid,
          createdAt: existingBlData?.createdAt ?? now,
          updatedAt: now,
        },
        { merge: true },
      );

      const blLogRef = db.collection('auditLogs').doc();
      tx.set(blLogRef, {
        logId: blLogRef.id,
        action: 'BLACKLIST_UPDATED',
        actorUid: authResult.uid,
        actorRole: 'ADMIN',
        targetType: 'BLACKLIST',
        targetId: blacklistDocId,
        metadata: { companyName: report.companyName, reportId: id },
        createdAt: now,
      });
    }

    return {
      kind: 'ok' as const,
      report: {
        ...report,
        status: decision,
        adminNotes,
        reviewedByUid: authResult.uid,
        reviewedAt: now,
      },
    };
  });

  if (txResult.kind === 'not_found') {
    return NextResponse.json({ error: 'Report not found' }, { status: 404 });
  }
  if (txResult.kind === 'already_reviewed') {
    return NextResponse.json(
      { error: `Report already reviewed (${txResult.status})` },
      { status: 409 },
    );
  }

  // Re-score existing offers against the updated blacklist when approved.
  if (decision === 'APPROVED') {
    const [blSnap, offersSnap] = await Promise.all([
      db
        .collection('blacklist')
        .select('companyName', 'normalizedCompany', 'domain')
        .limit(MAX_BLACKLIST_RESCORE)
        .get(),
      db
        .collection('offers')
        .select('company', 'hrEmail', 'location', 'hrName', 'redFlags', 'riskScore', 'verdict', 'duplicateStatus')
        .get(),
    ]);
    const blacklistEntries = blSnap.docs.map((d) => d.data() as BlacklistMatchInput);
    const reportRecord = txResult.report as Record<string, unknown>;
    const targetCompany = String(reportRecord.normalizedCompany ?? '');
    const targetDomain = typeof reportRecord.hrDomain === 'string' ? reportRecord.hrDomain : '';

    // Filter matching offers first, then batch-read private/compensation and commit in bounded chunks.
    const matchingDocs = offersSnap.docs.filter((doc) => {
      const o = doc.data();
      const offerCompany = String(o.company ?? '').toLowerCase();
      const offerDomain = typeof o.hrEmail === 'string' ? o.hrEmail.split('@')[1]?.toLowerCase() ?? '' : '';
      return (
        (Boolean(targetCompany) && offerCompany.includes(targetCompany)) ||
        (Boolean(targetDomain) && offerDomain === targetDomain)
      );
    });

    for (let start = 0; start < matchingDocs.length; start += RESCORE_BATCH_SIZE) {
      const chunk = matchingDocs.slice(start, start + RESCORE_BATCH_SIZE);
      const compRefs = chunk.map((doc) => doc.ref.collection('private').doc('compensation'));
      const compSnaps = await db.getAll(...compRefs);
      const updateBatch = db.batch();
      let updatedCount = 0;

      for (let i = 0; i < chunk.length; i++) {
        const doc = chunk[i];
        const compData = compSnaps[i]?.data();
        const o = doc.data();
        const ctc = typeof compData?.ctc === 'number' ? compData.ctc : 0;
        const currency = typeof compData?.currency === 'string' ? compData.currency : 'USD';

        const rescored = scoreOfferRisk({
          company: String(o.company ?? ''),
          ctc,
          currency,
          location: (o.location as string | null) ?? null,
          hrName: (o.hrName as string | null) ?? null,
          hrEmail: (o.hrEmail as string | null) ?? null,
          redFlags: Array.isArray(o.redFlags) ? (o.redFlags as string[]) : [],
          blacklistEntries,
        });

        if (rescored.riskScore !== o.riskScore || rescored.verdict !== o.verdict) {
          updateBatch.update(doc.ref, {
            riskScore: rescored.riskScore,
            riskLevel: rescored.riskLevel,
            verdict: rescored.verdict,
            riskReasons: rescored.riskReasons,
            status: rescored.riskLevel === 'LOW' && o.duplicateStatus === 'UNIQUE' ? 'VERIFIED' : 'FLAGGED',
          });
          updatedCount++;
        }
      }

      if (updatedCount > 0) {
        await updateBatch.commit();
      }
    }
  }

  return NextResponse.json({ report: txResult.report });
}
