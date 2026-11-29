import { NextResponse } from 'next/server';
import { jsonWithCache, sortByIsoDesc } from '@/lib/api-utils';
import { requireAuth } from '@/lib/auth-server';
import { findActiveConsent, type ConsentGrantRecord } from '@/lib/consent-utils';
import { getAdminDb } from '@/lib/firebase-admin';

const MAX_GRANTS_CHECK = 50;
const MAX_OFFER_AUDIT_LOGS = 50;
const RETURNED_AUDIT_LOGS = 25;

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
  const compRef = offerRef.collection('private').doc('compensation');

  let activeGrant: { grantId: string } | null = null;
  let compensation: unknown = null;
  let auditLogs: unknown[] = [];

  if (isOwner || isAdmin) {
    // Owner/Admin can always view compensation and audit logs; fetch both in parallel.
    const [compSnap, logsSnap] = await Promise.all([
      compRef.get(),
      db.collection('auditLogs').where('targetId', '==', id).limit(MAX_OFFER_AUDIT_LOGS).get(),
    ]);
    if (compSnap.exists) {
      compensation = compSnap.data();
    }
    auditLogs = sortByIsoDesc(logsSnap.docs.map((d) => d.data())).slice(0, RETURNED_AUDIT_LOGS);
  } else if (requesterEmail) {
    const grantsSnap = await db
      .collection('consentGrants')
      .where('offerId', '==', id)
      .select('grantId', 'recipientEmail', 'revokedAt', 'expiresAt')
      .limit(MAX_GRANTS_CHECK)
      .get();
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

    if (activeGrant) {
      const compSnap = await compRef.get();
      if (compSnap.exists) {
        compensation = compSnap.data();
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
    }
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

  return jsonWithCache(
    {
      offer,
      compensation,
      isOwner,
      hasActiveConsent: activeGrant !== null,
      auditLogs,
    },
    { cache: 'private' },
  );
}
