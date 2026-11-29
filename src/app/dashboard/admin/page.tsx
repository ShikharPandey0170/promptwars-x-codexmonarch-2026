'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getClientAuth } from '@/lib/firebase-client';

type AdminReport = {
  reportId: string;
  companyName: string;
  hrEmail: string | null;
  hrDomain: string | null;
  reasonCategory: string;
  description: string;
  evidenceSummary: string;
  evidenceOfferSnapshot?: {
    offerId: string;
    fileHash: string | null;
    riskScore: number | null;
    verdict: string | null;
  } | null;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  createdAt: string;
};

type AuditEntry = {
  logId: string;
  action: string;
  actorRole?: string;
  createdAt: string;
};

export default function AdminModerationPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadQueue = useCallback(async (u: User) => {
    const token = await u.getIdToken();
    const [meRes, repRes, logRes] = await Promise.all([
      fetch('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } }),
      fetch('/api/reports?status=PENDING', { headers: { Authorization: `Bearer ${token}` } }),
      fetch('/api/audit-logs', { headers: { Authorization: `Bearer ${token}` } }),
    ]);

    const meData = await meRes.json().catch(() => ({}));
    if (!meRes.ok || meData.user?.role !== 'ADMIN') {
      throw new Error('Forbidden: ADMIN access required');
    }

    const repData = await repRes.json().catch(() => ({}));
    const logData = await logRes.json().catch(() => ({}));
    setReports(repData.reports ?? []);
    setLogs((logData.logs ?? []).slice(0, 15));
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(getClientAuth(), async (u) => {
      if (!u) {
        router.replace('/');
        return;
      }
      setUser(u);
      setError(null);
      setLoading(true);
      try {
        await loadQueue(u);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load moderation queue');
      } finally {
        setLoading(false);
      }
    });
    return () => unsub();
  }, [router, loadQueue]);

  async function handleReview(reportId: string, decision: 'APPROVED' | 'REJECTED') {
    if (!user) return;
    const adminNotes = (notesById[reportId] ?? '').trim();
    if (adminNotes.length < 3) {
      setError('Please enter moderator verification notes (at least 3 characters) before deciding.');
      return;
    }

    setError(null);
    setNotice(null);
    setBusyId(reportId);
    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/admin/reports/${reportId}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ decision, adminNotes }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Review action failed');
      setNotice(
        decision === 'APPROVED'
          ? 'Report approved: entity added to public blacklist and matching offers re-scored.'
          : 'Report rejected and logged to audit trail.',
      );
      await loadQueue(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Review failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Admin Moderation Queue</h1>
        <p className="mt-1 text-sm text-slate-600">
          Review pending fraud reports. Approving a report blacklists the entity and re-scores matching offers.
        </p>
      </div>

      {error && (
        <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {notice && (
        <div className="mb-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white lg:col-span-2" />
          <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-3">
          <section className="space-y-4 lg:col-span-2">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Pending Fraud Reports ({reports.length})
            </h2>
            {reports.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
                All caught up — no pending fraud reports in the queue.
              </div>
            ) : (
              reports.map((r) => (
                <div key={r.reportId} className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-[#0F172A]">{r.companyName}</h3>
                      <p className="font-mono text-xs text-slate-500">
                        {r.reasonCategory}
                        {r.hrEmail ? ` · ${r.hrEmail}` : ''} · {new Date(r.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
                      PENDING
                    </span>
                  </div>

                  <p className="mt-3 text-sm text-slate-700">{r.description}</p>
                  <div className="mt-3 rounded-lg border border-slate-100 bg-slate-50 p-3 text-xs text-slate-700">
                    <p>
                      <strong>Evidence:</strong> {r.evidenceSummary}
                    </p>
                    {r.evidenceOfferSnapshot && (
                      <p className="mt-1 font-mono text-[11px] text-slate-600">
                        Offer {r.evidenceOfferSnapshot.offerId} · Hash:{' '}
                        {r.evidenceOfferSnapshot.fileHash
                          ? `${r.evidenceOfferSnapshot.fileHash.slice(0, 14)}...`
                          : 'N/A'}{' '}
                        · Risk {r.evidenceOfferSnapshot.riskScore ?? '—'}/100
                      </p>
                    )}
                  </div>

                  <div className="mt-4 space-y-3">
                    <label htmlFor={`notes-${r.reportId}`} className="sr-only">
                      Admin Notes
                    </label>
                    <input
                      id={`notes-${r.reportId}`}
                      value={notesById[r.reportId] ?? ''}
                      onChange={(e) => setNotesById({ ...notesById, [r.reportId]: e.target.value })}
                      placeholder="Enter moderator verification notes (required)"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3730A3] focus:outline-none"
                    />
                    <div className="flex flex-wrap gap-2.5">
                      <button
                        type="button"
                        disabled={busyId === r.reportId}
                        onClick={() => handleReview(r.reportId, 'APPROVED')}
                        className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white transition hover:bg-red-800 disabled:opacity-50"
                      >
                        {busyId === r.reportId ? 'Processing...' : 'Approve & Blacklist'}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === r.reportId}
                        onClick={() => handleReview(r.reportId, 'REJECTED')}
                        className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-50"
                      >
                        Reject Report
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-base font-semibold text-[#0F172A]">Recent Audit Activity</h2>
            <ul className="mt-3 divide-y divide-slate-100 text-xs">
              {logs.map((l) => (
                <li key={l.logId} className="py-2.5">
                  <span className="font-mono font-semibold text-[#0F172A]">{l.action}</span>
                  <p className="mt-0.5 font-mono tabular-nums text-slate-500">
                    {l.actorRole ?? 'USER'} · {new Date(l.createdAt).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        </div>
      )}
    </main>
  );
}
