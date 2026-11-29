import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth-server';
import { getAdminDb } from '@/lib/firebase-admin';
import { CreateConsentBodySchema } from '@/lib/schemas';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authResult = await requireAuth(request, ['CANDIDATE', 'HR', 'ADMIN']);
  if (!authResult.ok) return authResult.response;

  const { id } = await params;
  const db = getAdminDb();
  const offerSnap = await db.collection('offers').doc(id).get();
  if (!offerSnap.exists) {
    return NextResponse.json({ error: 'Offer not found' }, { status: 404 });
  }

  const offer = offerSnap.data()!;
  if (offer.ownerUid !== authResult.uid && authResult.profile.role !== 'ADMIN') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const snap = await db.collection('consentGrants').where('offerId', '==', id).get();
  const grants = snap.docs
    .map((d) => d.data())
    .sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')));

  return NextResponse.json({ grants });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authResult = await requireAuth(request, ['CANDIDATE', 'HR']);
  if (!authResult.ok) return authResult.response;

  const { id } = await params;
  const db = getAdminDb();
  const offerSnap = await db.collection('offers').doc(id).get();
  if (!offerSnap.exists) {
    return NextResponse.json({ error: 'Offer not found' }, { status: 404 });
  }

  if (offerSnap.data()!.ownerUid !== authResult.uid) {
    return NextResponse.json({ error: 'Forbidden: only the offer owner can grant consent' }, { status: 403 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = CreateConsentBodySchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Validation failed', issues: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const now = new Date();
  const expiresAt = new Date(now.getTime() + parsed.data.expiresInHours * 3_600_000).toISOString();
  const createdAt = now.toISOString();

  const grantRef = db.collection('consentGrants').doc();
  const logRef = db.collection('auditLogs').doc();

  const grant = {
    grantId: grantRef.id,
    offerId: id,
    ownerUid: authResult.uid,
    recipientEmail: parsed.data.recipientEmail,
    recipientUid: null,
    scope: 'COMPENSATION',
    expiresAt,
    revokedAt: null,
    createdAt,
  };

  const batch = db.batch();
  batch.set(grantRef, grant);
  batch.set(logRef, {
    logId: logRef.id,
    action: 'CONSENT_GRANTED',
    actorUid: authResult.uid,
    actorRole: authResult.profile.role,
    targetType: 'OFFER',
    targetId: id,
    metadata: {
      grantId: grantRef.id,
      recipientEmail: parsed.data.recipientEmail,
      expiresAt,
    },
    createdAt,
  });

  await batch.commit();

  return NextResponse.json({ grant }, { status: 201 });
}
