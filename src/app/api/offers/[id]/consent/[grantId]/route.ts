import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth-server';
import { getAdminDb } from '@/lib/firebase-admin';

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; grantId: string }> },
) {
  const authResult = await requireAuth(request, ['CANDIDATE', 'HR']);
  if (!authResult.ok) return authResult.response;

  const { id, grantId } = await params;
  const db = getAdminDb();

  const offerSnap = await db.collection('offers').doc(id).get();
  if (!offerSnap.exists) {
    return NextResponse.json({ error: 'Offer not found' }, { status: 404 });
  }
  if (offerSnap.data()!.ownerUid !== authResult.uid) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const grantRef = db.collection('consentGrants').doc(grantId);
  const result = await db.runTransaction(async (tx) => {
    const grantSnap = await tx.get(grantRef);
    if (!grantSnap.exists || grantSnap.data()!.offerId !== id) {
      return { notFound: true as const };
    }

    const grant = grantSnap.data()!;
    if (grant.revokedAt) {
      return { notFound: false as const, grant };
    }

    const now = new Date().toISOString();
    const logRef = db.collection('auditLogs').doc();
    tx.update(grantRef, { revokedAt: now });
    tx.set(logRef, {
      logId: logRef.id,
      action: 'CONSENT_REVOKED',
      actorUid: authResult.uid,
      actorRole: authResult.profile.role,
      targetType: 'OFFER',
      targetId: id,
      metadata: {
        grantId,
        recipientEmail: grant.recipientEmail,
      },
      createdAt: now,
    });

    return { notFound: false as const, grant: { ...grant, revokedAt: now } };
  });

  if (result.notFound) {
    return NextResponse.json({ error: 'Consent grant not found' }, { status: 404 });
  }

  return NextResponse.json({ grant: result.grant });
}
