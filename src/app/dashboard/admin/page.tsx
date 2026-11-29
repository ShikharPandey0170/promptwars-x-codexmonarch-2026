'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { EmptyState } from '@/components/EmptyState';
import { LoadingSkeleton } from '@/components/LoadingSkeleton';
import { PageHeader } from '@/components/PageHeader';
import { RiskBadge } from '@/components/RiskBadge';
import { ToastNotification } from '@/components/ToastNotification';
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
  adminNotes?: string | null;
  reviewedAt?: string | null;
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
  const [statusFilter, setStatusFilter] = useState<'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'>('PENDING');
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
      fetch('/api/reports', { headers: { Authorization: `Bearer ${token}` } }),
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
      setError('Enter moderator verification notes (at least 3 characters) before deciding.');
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
          ? 'Report approved. Entity added to public blacklist and matching offers re-scored.'
          : 'Report rejected and recorded in the audit ledger.',
      );
      await loadQueue(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Review failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <ToastNotification message={notice} onDismiss={() => setNotice(null)} />
      <PageHeader
        title="Security operations & moderation"
        description="Review pending fraud reports. Approving a report blacklists the entity and re-scores matching offers."
        actions={
          <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
            <RiskBadge
              level="MEDIUM"
              label={`Pending: ${reports.filter((r) => r.status === 'PENDING').length}`}
            />
            <span className="rounded border border-[#E5E2D9] bg-white px-2.5 py-1 text-[#4A5056]">
              Audit events: {logs.length}
            </span>
          </div>
        }
      />

      {error && (
        <div role="alert" className="mb-6 rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-4 py-3 text-sm text-[#9E2A2B]">
          {error}
        </div>
      )}

      {notice && (
        <div className="mb-6 rounded border border-[#16423C]/30 bg-[#16423C]/10 px-4 py-3 text-sm font-medium text-[#16423C]">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="h-64 animate-pulse rounded-md border border-[#E5E2D9] bg-white lg:col-span-2" />
          <div className="h-64 animate-pulse rounded-md border border-[#E5E2D9] bg-white" />
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-3">
          <section className="space-y-4 lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-serif text-lg font-semibold text-[#14171A]">
                Fraud reports ({statusFilter === 'ALL' ? reports.length : reports.filter((r) => r.status === statusFilter).length})
              </h2>
              <div className="flex flex-wrap gap-1.5">
                {(['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as const).map((tab) => {
                  const count =
                    tab === 'ALL' ? reports.length : reports.filter((r) => r.status === tab).length;
                  return (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setStatusFilter(tab)}
                      className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium transition ${
                        statusFilter === tab
                          ? 'border-[#1B365D] bg-[#1B365D] text-white'
                          : 'border-[#E5E2D9] bg-white text-[#4A5056] hover:border-[#1B365D]'
                      }`}
                    >
                      <span>{tab === 'ALL' ? 'All' : tab.charAt(0) + tab.slice(1).toLowerCase()}</span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                          statusFilter === tab ? 'bg-white/20 text-white' : 'bg-[#F7F6F2] text-[#14171A]'
                        }`}
                      >
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {(() => {
              const visibleReports =
                statusFilter === 'ALL' ? reports : reports.filter((r) => r.status === statusFilter);
              if (visibleReports.length === 0) {
                return (
                  <div className="rounded-md border border-dashed border-[#D4CFC4] bg-white p-10 text-center text-sm text-[#4A5056]">
                    No {statusFilter === 'ALL' ? '' : statusFilter.toLowerCase()} fraud reports.
                  </div>
                );
              }
              return visibleReports.map((r) => (
                <div key={r.reportId} className="rounded-md border border-[#E5E2D9] bg-white p-6">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-serif text-lg font-semibold text-[#14171A]">{r.companyName}</h3>
                      <p className="font-mono text-xs text-[#4A5056]">
                        {r.reasonCategory}
                        {r.hrEmail ? ` (${r.hrEmail})` : ''} {new Date(r.createdAt).toLocaleString()}
                      </p>
                    </div>
                    <RiskBadge
                      level={r.status === 'APPROVED' ? 'HIGH' : r.status === 'PENDING' ? 'MEDIUM' : 'LOW'}
                      label={r.status}
                    />
                  </div>

                  <p className="mt-3 text-sm text-[#14171A]">{r.description}</p>
                  <div className="mt-3 rounded border border-[#E5E2D9] bg-[#F7F6F2] p-3 text-xs text-[#14171A]">
                    <p>Evidence: {r.evidenceSummary}</p>
                    {r.evidenceOfferSnapshot && (
                      <p className="mt-1 font-mono text-[11px] text-[#4A5056]">
                        Offer {r.evidenceOfferSnapshot.offerId}, hash{' '}
                        {r.evidenceOfferSnapshot.fileHash
                          ? `${r.evidenceOfferSnapshot.fileHash.slice(0, 14)}...`
                          : 'N/A'}, risk {r.evidenceOfferSnapshot.riskScore ?? '—'}/100
                      </p>
                    )}
                  </div>

                  {r.status === 'PENDING' ? (
                    <div className="mt-4 space-y-3">
                      <label htmlFor={`notes-${r.reportId}`} className="sr-only">
                        Admin notes
                      </label>
                      <input
                        id={`notes-${r.reportId}`}
                        value={notesById[r.reportId] ?? ''}
                        onChange={(e) => setNotesById({ ...notesById, [r.reportId]: e.target.value })}
                        placeholder="Enter moderator verification notes (required)"
                        className="w-full rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
                      />
                      <div className="flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          disabled={busyId === r.reportId}
                          onClick={() => handleReview(r.reportId, 'APPROVED')}
                          className="rounded bg-[#9E2A2B] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#7F2122] disabled:opacity-50"
                        >
                          {busyId === r.reportId ? 'Processing...' : 'Approve and blacklist'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === r.reportId}
                          onClick={() => handleReview(r.reportId, 'REJECTED')}
                          className="rounded border border-[#D4CFC4] bg-white px-4 py-2 text-xs font-medium text-[#14171A] transition hover:border-[#1B365D] disabled:opacity-50"
                        >
                          Reject report
                        </button>
                      </div>
                    </div>
                  ) : (
                    r.adminNotes && (
                      <p className="mt-3 rounded border border-[#E5E2D9] bg-[#F7F6F2] px-3 py-2 text-xs text-[#14171A]">
                        Moderator notes: {r.adminNotes}
                        {r.reviewedAt ? ` (${new Date(r.reviewedAt).toLocaleString()})` : ''}
                      </p>
                    )
                  )}
                </div>
              ));
            })()}
          </section>

          <section className="rounded-md border border-[#E5E2D9] bg-white p-5">
            <h2 className="border-b border-[#E5E2D9] pb-3 font-serif text-lg font-semibold text-[#14171A]">
              Recent audit activity
            </h2>
            <ul className="divide-y divide-[#E5E2D9] text-xs">
              {logs.map((l) => (
                <li key={l.logId} className="py-2.5">
                  <span className="font-mono font-medium text-[#14171A]">{l.action}</span>
                  <p className="mt-0.5 font-mono tabular-nums text-[#4A5056]">
                    {l.actorRole ?? 'USER'} {new Date(l.createdAt).toLocaleString()}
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
