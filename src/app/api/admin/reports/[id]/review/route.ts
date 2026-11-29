import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth-server';
import { getAdminDb } from '@/lib/firebase-admin';
import {
  isFreeWebmailDomain,
  scoreOfferRisk,
  type BlacklistMatchInput,
} from '@/lib/risk-engine';
import { ReviewReportBodySchema } from '@/lib/schemas';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authResult = await requireAuth(request, ['ADMIN']);
  if (!authResult.ok) return authResult.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = ReviewReportBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const { id } = await params;
  const db = getAdminDb();
  const reportRef = db.collection('fraudReports').doc(id);
  const { decision, adminNotes } = parsed.data;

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
      db.collection('blacklist').get(),
      db.collection('offers').get(),
    ]);
    const blacklistEntries = blSnap.docs.map((d) => d.data() as BlacklistMatchInput);
    const updateBatch = db.batch();
    let updatedCount = 0;

    for (const doc of offersSnap.docs) {
      if (updatedCount >= 400) break;
      const o = doc.data();
      const offerCompany = String(o.company ?? '').toLowerCase();
      const offerDomain = typeof o.hrEmail === 'string' ? o.hrEmail.split('@')[1]?.toLowerCase() ?? '' : '';
      const reportRecord = txResult.report as Record<string, unknown>;
      const targetCompany = String(reportRecord.normalizedCompany ?? '');
      const targetDomain = typeof reportRecord.hrDomain === 'string' ? reportRecord.hrDomain : '';

      // Skip unrelated offers to avoid unnecessary private/compensation subcollection reads.
      const potentiallyMatches =
        (targetCompany && offerCompany.includes(targetCompany)) ||
        (targetDomain && offerDomain === targetDomain);
      if (!potentiallyMatches) continue;

      const compSnap = await doc.ref.collection('private').doc('compensation').get();
      const ctc = typeof compSnap.data()?.ctc === 'number' ? compSnap.data()!.ctc : 0;
      const currency = typeof compSnap.data()?.currency === 'string' ? compSnap.data()!.currency : 'USD';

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

  return NextResponse.json({ report: txResult.report });
}
