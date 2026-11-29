import { jsonWithCache } from '@/lib/api-utils';
import { requireAuth } from '@/lib/auth-server';
import { getAdminDb } from '@/lib/firebase-admin';

const MAX_AUDIT_LOGS = 100;
const MAX_IN_FILTER_IDS = 30;

export async function GET(request: Request) {
  const authResult = await requireAuth(request, ['CANDIDATE', 'HR', 'ADMIN']);
  if (!authResult.ok) return authResult.response;

  const db = getAdminDb();

  if (authResult.profile.role === 'ADMIN') {
    const snap = await db
      .collection('auditLogs')
      .orderBy('createdAt', 'desc')
      .limit(MAX_AUDIT_LOGS)
      .get();
    return jsonWithCache({ logs: snap.docs.map((d) => d.data()) }, { cache: 'private' });
  }

  // Scope to events on the user's own offers or performed by the user, avoiding composite index requirements.
  const [offersSnap, actorLogsSnap] = await Promise.all([
    db.collection('offers').where('ownerUid', '==', authResult.uid).select().limit(MAX_IN_FILTER_IDS).get(),
    db.collection('auditLogs').where('actorUid', '==', authResult.uid).limit(MAX_AUDIT_LOGS).get(),
  ]);

  const ownOfferIds = new Set(offersSnap.docs.map((d) => d.id));
  const byId = new Map<string, FirebaseFirestore.DocumentData>();

  for (const doc of actorLogsSnap.docs) {
    byId.set(doc.id, doc.data());
  }

  if (ownOfferIds.size > 0) {
    const offerIdList = Array.from(ownOfferIds).slice(0, MAX_IN_FILTER_IDS);
    const targetSnap = await db
      .collection('auditLogs')
      .where('targetId', 'in', offerIdList)
      .limit(MAX_AUDIT_LOGS)
      .get();
    for (const doc of targetSnap.docs) {
      byId.set(doc.id, doc.data());
    }
  }

  const logs = Array.from(byId.values())
    .sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')))
    .slice(0, MAX_AUDIT_LOGS);

  return jsonWithCache({ logs }, { cache: 'private' });
}
