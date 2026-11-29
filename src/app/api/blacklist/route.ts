import { jsonWithCache } from '@/lib/api-utils';
import { getAdminDb } from '@/lib/firebase-admin';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get('q') ?? '').trim().toLowerCase();

  const snap = await getAdminDb()
    .collection('blacklist')
    .select('entryId', 'companyName', 'domain', 'reason', 'evidenceCount', 'updatedAt', 'createdAt')
    .get();
  let entries = snap.docs.map((d) => {
    const data = d.data();
    // Strip reporter/admin UIDs from public directory responses.
    return {
      entryId: data.entryId ?? d.id,
      companyName: data.companyName ?? '',
      domain: data.domain ?? null,
      reason: data.reason ?? '',
      evidenceCount: typeof data.evidenceCount === 'number' ? data.evidenceCount : 1,
      updatedAt: data.updatedAt ?? data.createdAt ?? '',
    };
  });

  if (query) {
    entries = entries.filter(
      (e) =>
        e.companyName.toLowerCase().includes(query) ||
        (e.domain && String(e.domain).toLowerCase().includes(query)) ||
        e.reason.toLowerCase().includes(query),
    );
  }

  entries.sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));

  return jsonWithCache({ entries }, { cache: 'public' });
}
