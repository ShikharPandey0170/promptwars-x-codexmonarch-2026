import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth-server';
import { getAdminDb } from '@/lib/firebase-admin';
import {
  computeOfferFingerprint,
  scoreOfferRisk,
  type BlacklistMatchInput,
} from '@/lib/risk-engine';
import { SaveOfferBodySchema } from '@/lib/schemas';

export async function GET(request: Request) {
  const authResult = await requireAuth(request, ['CANDIDATE', 'HR', 'ADMIN']);
  if (!authResult.ok) return authResult.response;

  const snap = await getAdminDb()
    .collection('offers')
    .where('ownerUid', '==', authResult.uid)
    .get();

  const offers = snap.docs
    .map((doc) => doc.data())
    .sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));

  return NextResponse.json({ offers });
}

export async function POST(request: Request) {
  const authResult = await requireAuth(request, ['CANDIDATE', 'HR']);
  if (!authResult.ok) return authResult.response;

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = SaveOfferBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const db = getAdminDb();
  const { ctc, currency, joiningDate, ...publicFields } = parsed.data;
  const fingerprint = computeOfferFingerprint({
    company: publicFields.company,
    role: publicFields.role,
    candidateName: publicFields.candidateName,
    ctc,
    joiningDate,
  });

  const blacklistSnap = await db.collection('blacklist').get();
  const blacklistEntries = blacklistSnap.docs.map((d) => d.data() as BlacklistMatchInput);
  const risk = scoreOfferRisk({
    company: publicFields.company,
    ctc,
    currency,
    location: publicFields.location ?? null,
    hrName: publicFields.hrName ?? null,
    hrEmail: publicFields.hrEmail ?? null,
    redFlags: publicFields.redFlags,
    blacklistEntries,
  });

  const offerRef = db.collection('offers').doc();
  const hashRef = publicFields.fileHash
    ? db.collection('offerHashes').doc(publicFields.fileHash)
    : null;
  const fpRef = db.collection('offerFingerprints').doc(fingerprint);

  const offerDoc = await db.runTransaction(async (tx) => {
    const [hashSnap, fpSnap] = await Promise.all([
      hashRef ? tx.get(hashRef) : Promise.resolve(null),
      tx.get(fpRef),
    ]);

    const exactMatchIds = Array.isArray(hashSnap?.data()?.offerIds)
      ? (hashSnap!.data()!.offerIds as string[])
      : [];
    const fingerprintMatchIds = Array.isArray(fpSnap.data()?.offerIds)
      ? (fpSnap.data()!.offerIds as string[])
      : [];

    const duplicateOfferIds = Array.from(new Set([...exactMatchIds, ...fingerprintMatchIds]));
    const duplicateStatus =
      exactMatchIds.length > 0
        ? 'EXACT_FILE_MATCH'
        : fingerprintMatchIds.length > 0
          ? 'FIELD_FINGERPRINT_MATCH'
          : 'UNIQUE';

    const now = new Date().toISOString();
    const docData = {
      offerId: offerRef.id,
      ...publicFields,
      fingerprint,
      riskScore: risk.riskScore,
      riskLevel: risk.riskLevel,
      verdict: risk.verdict,
      riskReasons: risk.riskReasons,
      duplicateStatus,
      duplicateOfferIds,
      ownerUid: authResult.uid,
      uploadedByUid: authResult.uid,
      uploadedByRole: authResult.profile.role,
      status: risk.riskLevel === 'LOW' && duplicateStatus === 'UNIQUE' ? 'VERIFIED' : 'FLAGGED',
      createdAt: now,
    };

    tx.set(offerRef, docData);
    tx.set(offerRef.collection('private').doc('compensation'), {
      ctc,
      currency,
      joiningDate,
    });

    if (hashRef) {
      tx.set(hashRef, { offerIds: [...exactMatchIds, offerRef.id] }, { merge: true });
    }
    tx.set(fpRef, { offerIds: [...fingerprintMatchIds, offerRef.id] }, { merge: true });

    const uploadLogRef = db.collection('auditLogs').doc();
    tx.set(uploadLogRef, {
      logId: uploadLogRef.id,
      action: 'OFFER_UPLOADED',
      actorUid: authResult.uid,
      actorRole: authResult.profile.role,
      targetType: 'OFFER',
      targetId: offerRef.id,
      createdAt: now,
    });

    const riskLogRef = db.collection('auditLogs').doc();
    tx.set(riskLogRef, {
      logId: riskLogRef.id,
      action: 'RISK_SCORED',
      actorUid: authResult.uid,
      actorRole: authResult.profile.role,
      targetType: 'OFFER',
      targetId: offerRef.id,
      metadata: { riskScore: risk.riskScore, riskLevel: risk.riskLevel },
      createdAt: now,
    });

    if (duplicateStatus !== 'UNIQUE') {
      const dupLogRef = db.collection('auditLogs').doc();
      tx.set(dupLogRef, {
        logId: dupLogRef.id,
        action: 'DUPLICATE_DETECTED',
        actorUid: authResult.uid,
        actorRole: authResult.profile.role,
        targetType: 'OFFER',
        targetId: offerRef.id,
        metadata: { duplicateStatus, matchCount: duplicateOfferIds.length },
        createdAt: now,
      });
    }

    return docData;
  });

  return NextResponse.json({ offer: offerDoc }, { status: 201 });
}
