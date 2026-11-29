import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth-server';
import { getAdminDb } from '@/lib/firebase-admin';

export async function GET(request: Request) {
  const authResult = await requireAuth(request, ['CANDIDATE', 'HR', 'ADMIN']);
  if (!authResult.ok) return authResult.response;

  const db = getAdminDb();

  if (authResult.profile.role === 'ADMIN') {
    const snap = await db.collection('auditLogs').orderBy('createdAt', 'desc').limit(100).get();
    return NextResponse.json({ logs: snap.docs.map((d) => d.data()) });
  }

  // Scope to events on the user's own offers or performed by the user, avoiding composite index requirements.
  const [offersSnap, actorLogsSnap] = await Promise.all([
    db.collection('offers').where('ownerUid', '==', authResult.uid).get(),
    db.collection('auditLogs').where('actorUid', '==', authResult.uid).get(),
  ]);

  const ownOfferIds = new Set(offersSnap.docs.map((d) => d.id));
  const byId = new Map<string, FirebaseFirestore.DocumentData>();

  for (const doc of actorLogsSnap.docs) {
    byId.set(doc.id, doc.data());
  }

  if (ownOfferIds.size > 0) {
    const offerIdList = Array.from(ownOfferIds).slice(0, 30);
    const targetSnap = await db.collection('auditLogs').where('targetId', 'in', offerIdList).get();
    for (const doc of targetSnap.docs) {
      byId.set(doc.id, doc.data());
    }
  }

  const logs = Array.from(byId.values())
    .sort((a, b) => String(b.createdAt ?? '').localeCompare(String(a.createdAt ?? '')))
    .slice(0, 100);

  return NextResponse.json({ logs });
}
