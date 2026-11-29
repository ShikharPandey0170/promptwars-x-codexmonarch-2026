import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth-server';
import { findActiveConsent, type ConsentGrantRecord } from '@/lib/consent-utils';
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

  const rawOffer = offerSnap.data()!;
  const isOwner = rawOffer.ownerUid === authResult.uid;
  const isAdmin = authResult.profile.role === 'ADMIN';
  const requesterEmail = authResult.email.trim().toLowerCase();

  let activeGrant: { grantId: string } | null = null;
  if (!isOwner && !isAdmin && requesterEmail) {
    const grantsSnap = await db.collection('consentGrants').where('offerId', '==', id).get();
    const grantRecords: ConsentGrantRecord[] = grantsSnap.docs.map((doc) => {
      const g = doc.data();
      return {
        grantId: typeof g.grantId === 'string' ? g.grantId : doc.id,
        recipientEmail: typeof g.recipientEmail === 'string' ? g.recipientEmail : null,
        revokedAt: typeof g.revokedAt === 'string' ? g.revokedAt : null,
        expiresAt: typeof g.expiresAt === 'string' ? g.expiresAt : null,
      };
    });
    activeGrant = findActiveConsent(grantRecords, requesterEmail);
  }

  const canViewCompensation = isOwner || isAdmin || activeGrant !== null;
  let compensation: unknown = null;
  if (canViewCompensation) {
    const compSnap = await offerRef.collection('private').doc('compensation').get();
    if (compSnap.exists) {
      compensation = compSnap.data();
    }
  }

  if (activeGrant && compensation) {
    const now = new Date().toISOString();
    const logRef = db.collection('auditLogs').doc();
    await logRef.set({
      logId: logRef.id,
      action: 'COMPENSATION_ACCESSED',
      actorUid: authResult.uid,
      actorRole: authResult.profile.role,
      targetType: 'OFFER',
      targetId: id,
      metadata: {
        grantId: activeGrant.grantId,
        offerId: id,
        timestamp: now,
      },
      createdAt: now,
    });
  }

  // Non-owners receive only the public verification summary (no candidate/HR PII or internal hashes).
  const offer = isOwner || isAdmin
    ? rawOffer
    : {
        offerId: rawOffer.offerId ?? id,
        company: rawOffer.company,
        role: rawOffer.role,
        location: rawOffer.location ?? null,
        status: rawOffer.status,
        riskScore: rawOffer.riskScore,
        riskLevel: rawOffer.riskLevel,
        verdict: rawOffer.verdict,
        riskReasons: rawOffer.riskReasons ?? [],
        duplicateStatus: rawOffer.duplicateStatus ?? 'UNIQUE',
        createdAt: rawOffer.createdAt,
      };

  let auditLogs: unknown[] = [];
  if (isOwner || isAdmin) {
    const logsSnap = await db.collection('auditLogs').where('targetId', '==', id).get();
    auditLogs = logsSnap.docs
      .map((d) => d.data())
      .sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')))
      .slice(0, 25);
  }

  return NextResponse.json({
    offer,
    compensation,
    isOwner,
    hasActiveConsent: activeGrant !== null,
    auditLogs,
  });
}
