import { NextResponse } from 'next/server';
import { parseJsonBody, sortByIsoDesc } from '@/lib/api-utils';
import { requireAuth } from '@/lib/auth-server';
import { getAdminDb } from '@/lib/firebase-admin';
import { CreateConsentBodySchema } from '@/lib/schemas';

const MAX_CONSENT_GRANTS = 100;
const MS_PER_HOUR = 3_600_000;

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

  const snap = await db
    .collection('consentGrants')
    .where('offerId', '==', id)
    .limit(MAX_CONSENT_GRANTS)
    .get();
  const grants = sortByIsoDesc(snap.docs.map((d) => d.data()));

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

  const body = await parseJsonBody(request, CreateConsentBodySchema);
  if (!body.ok) return body.response;

  const now = new Date();
  const expiresAt = new Date(now.getTime() + body.data.expiresInHours * MS_PER_HOUR).toISOString();
  const createdAt = now.toISOString();

  const grantRef = db.collection('consentGrants').doc();
  const logRef = db.collection('auditLogs').doc();

  const grant = {
    grantId: grantRef.id,
    offerId: id,
    ownerUid: authResult.uid,
    recipientEmail: body.data.recipientEmail,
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
      recipientEmail: body.data.recipientEmail,
      expiresAt,
    },
    createdAt,
  });

  await batch.commit();

  return NextResponse.json({ grant }, { status: 201 });
}
