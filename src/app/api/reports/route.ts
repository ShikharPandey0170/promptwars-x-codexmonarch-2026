import { NextResponse } from 'next/server';
import { parseJsonBody, sortByIsoDesc } from '@/lib/api-utils';
import { requireAuth } from '@/lib/auth-server';
import { getAdminDb } from '@/lib/firebase-admin';
import { checkRateLimit } from '@/lib/rate-limit';
import { normalizeText } from '@/lib/risk-engine';
import { CreateReportBodySchema } from '@/lib/schemas';

export async function GET(request: Request) {
  const authResult = await requireAuth(request, ['CANDIDATE', 'HR', 'ADMIN']);
  if (!authResult.ok) return authResult.response;

  const db = getAdminDb();
  const { searchParams } = new URL(request.url);
  const statusFilter = searchParams.get('status');
  const hasValidStatus =
    statusFilter !== null && ['PENDING', 'APPROVED', 'REJECTED'].includes(statusFilter);

  let reports: FirebaseFirestore.DocumentData[];
  if (authResult.profile.role === 'ADMIN') {
    const snap = hasValidStatus
      ? await db.collection('fraudReports').where('status', '==', statusFilter).get()
      : await db.collection('fraudReports').get();
    reports = snap.docs.map((d) => d.data());
  } else {
    const snap = await db
      .collection('fraudReports')
      .where('reporterUid', '==', authResult.uid)
      .get();
    reports = snap.docs.map((d) => d.data());
    if (hasValidStatus) {
      reports = reports.filter((r) => r.status === statusFilter);
    }
  }

  sortByIsoDesc(reports);

  return NextResponse.json({ reports });
}

export async function POST(request: Request) {
  const authResult = await requireAuth(request, ['CANDIDATE', 'HR', 'ADMIN']);
  if (!authResult.ok) return authResult.response;

  const limit = checkRateLimit(`report:${authResult.uid}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many fraud reports. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } },
    );
  }

  const body = await parseJsonBody(request, CreateReportBodySchema);
  if (!body.ok) return body.response;

  const db = getAdminDb();
  const data = body.data;
  let evidenceOfferSnapshot: {
    offerId: string;
    fileHash: string | null;
    riskScore: number | null;
    verdict: string | null;
  } | null = null;

  if (data.offerId) {
    const offerSnap = await db.collection('offers').doc(data.offerId).get();
    if (!offerSnap.exists) {
      return NextResponse.json({ error: 'Referenced offer not found' }, { status: 404 });
    }
    const o = offerSnap.data()!;
    evidenceOfferSnapshot = {
      offerId: data.offerId,
      fileHash: (o.fileHash as string | null) ?? null,
      riskScore: typeof o.riskScore === 'number' ? o.riskScore : null,
      verdict: (o.verdict as string | null) ?? null,
    };
  }

  const hrDomain = data.hrEmail ? data.hrEmail.split('@')[1]?.toLowerCase() ?? null : null;
  const now = new Date().toISOString();
  const reportRef = db.collection('fraudReports').doc();
  const logRef = db.collection('auditLogs').doc();

  const report = {
    reportId: reportRef.id,
    offerId: data.offerId ?? null,
    evidenceOfferSnapshot,
    companyName: data.companyName,
    normalizedCompany: normalizeText(data.companyName),
    hrEmail: data.hrEmail,
    hrDomain,
    reporterUid: authResult.uid,
    reasonCategory: data.reasonCategory,
    description: data.description,
    evidenceSummary: data.evidenceSummary,
    status: 'PENDING',
    adminNotes: null,
    reviewedByUid: null,
    reviewedAt: null,
    createdAt: now,
  };

  const batch = db.batch();
  batch.set(reportRef, report);
  batch.set(logRef, {
    logId: logRef.id,
    action: 'FRAUD_REPORT_SUBMITTED',
    actorUid: authResult.uid,
    actorRole: authResult.profile.role,
    targetType: 'FRAUD_REPORT',
    targetId: reportRef.id,
    metadata: {
      companyName: data.companyName,
      reasonCategory: data.reasonCategory,
      offerId: data.offerId ?? null,
    },
    createdAt: now,
  });

  await batch.commit();

  return NextResponse.json({ report }, { status: 201 });
}
