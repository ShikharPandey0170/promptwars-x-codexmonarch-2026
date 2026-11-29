import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth-server';
import { getAdminDb } from '@/lib/firebase-admin';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const authResult = await requireAuth(request, ['CANDIDATE', 'HR', 'ADMIN']);
  if (!authResult.ok) return authResult.response;

  const { id } = await params;
  const db = getAdminDb();
  const offerRef = db.collection('offers').doc(id);
  const offerSnap = await offerRef.get();

  if (!offerSnap.exists) {
    return NextResponse.json({ error: 'Offer not found' }, { status: 404 });
  }

  const offer = offerSnap.data()!;
  const isOwner = offer.ownerUid === authResult.uid;
  const isAdmin = authResult.profile.role === 'ADMIN';

  let hasActiveConsent = false;
  if (!isOwner && !isAdmin) {
    const consentSnap = await offerRef.collection('consents').doc(authResult.uid).get();
    if (consentSnap.exists) {
      const c = consentSnap.data()!;
      const notExpired = typeof c.expiresAt === 'string' && new Date(c.expiresAt).getTime() > Date.now();
      hasActiveConsent = c.revoked === false && notExpired;
    }
  }

  if (!isOwner && !isAdmin && !hasActiveConsent) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  let compensation: unknown = null;
  if (isOwner || isAdmin || hasActiveConsent) {
    const compSnap = await offerRef.collection('private').doc('compensation').get();
    if (compSnap.exists) {
      compensation = compSnap.data();
    }
  }

  return NextResponse.json({ offer, compensation });
}
