import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth-server';
import { getAdminDb } from '@/lib/firebase-admin';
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
  const offerRef = db.collection('offers').doc();
  const logRef = db.collection('auditLogs').doc();
  const now = new Date().toISOString();
  const { ctc, currency, joiningDate, ...publicFields } = parsed.data;

  const offerDoc = {
    offerId: offerRef.id,
    ...publicFields,
    ownerUid: authResult.uid,
    uploadedByUid: authResult.uid,
    uploadedByRole: authResult.profile.role,
    status: 'PENDING_VERIFICATION',
    createdAt: now,
  };

  const batch = db.batch();
  batch.set(offerRef, offerDoc);
  batch.set(offerRef.collection('private').doc('compensation'), {
    ctc,
    currency,
    joiningDate,
  });
  batch.set(logRef, {
    logId: logRef.id,
    action: 'OFFER_UPLOADED',
    actorUid: authResult.uid,
    actorRole: authResult.profile.role,
    targetType: 'OFFER',
    targetId: offerRef.id,
    createdAt: now,
  });

  await batch.commit();

  return NextResponse.json({ offer: offerDoc }, { status: 201 });
}
