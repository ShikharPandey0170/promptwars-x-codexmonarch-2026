'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { AdminReportCard, type AdminReport } from '@/components/AdminReportCard';
import { PageHeader } from '@/components/PageHeader';
import { RiskBadge } from '@/components/RiskBadge';
import { ToastNotification } from '@/components/ToastNotification';
import { authFetchJson } from '@/lib/client-api';
import { getClientAuth } from '@/lib/firebase-client';
import type { AuditLogEntry } from '@/lib/types';

const MAX_RECENT_AUDIT_ITEMS = 15;

export default function AdminModerationPage() {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [reports, setReports] = useState<AdminReport[]>([]);
  const [statusFilter, setStatusFilter] = useState<'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'>('PENDING');
  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [notesById, setNotesById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadQueue = useCallback(async (u: User, signal?: AbortSignal) => {
    const token = await u.getIdToken();
    if (signal?.aborted) return;
    const headers = { Authorization: `Bearer ${token}` };
    const [meRes, repRes, logRes] = await Promise.all([
      fetch('/api/auth/me', { headers, signal }),
      fetch('/api/reports', { headers, signal }),
      fetch('/api/audit-logs', { headers, signal }),
    ]);

    const meData = await meRes.json().catch(() => ({}));
    if (!meRes.ok || meData.user?.role !== 'ADMIN') {
      throw new Error('Forbidden: ADMIN access required');
    }

    const [repData, logData] = await Promise.all([
      repRes.json().catch(() => ({})),
      logRes.json().catch(() => ({})),
    ]);
    if (signal?.aborted) return;
    setReports(repData.reports ?? []);
    setLogs((logData.logs ?? []).slice(0, MAX_RECENT_AUDIT_ITEMS));
  }, []);

  useEffect(() => {
    let controller: AbortController | null = null;
    const unsub = onAuthStateChanged(getClientAuth(), async (u) => {
      controller?.abort();
      if (!u) {
        router.replace('/');
        return;
      }
      controller = new AbortController();
      const { signal } = controller;
      setUser(u);
      setError(null);
      setLoading(true);
      try {
        await loadQueue(u, signal);
      } catch (err) {
        if (!signal.aborted) {
          setError(err instanceof Error ? err.message : 'Unable to load moderation queue');
        }
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    });
    return () => {
      controller?.abort();
      unsub();
    };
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
      await authFetchJson(user, `/api/admin/reports/${reportId}/review`, {
        method: 'POST',
        body: { decision, adminNotes },
        fallbackError: 'Review action failed',
      });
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

  const tabCounts = useMemo(
    () => ({
      PENDING: reports.filter((r) => r.status === 'PENDING').length,
      APPROVED: reports.filter((r) => r.status === 'APPROVED').length,
      REJECTED: reports.filter((r) => r.status === 'REJECTED').length,
      ALL: reports.length,
    }),
    [reports],
  );

  const visibleReports = useMemo(
    () => (statusFilter === 'ALL' ? reports : reports.filter((r) => r.status === statusFilter)),
    [reports, statusFilter],
  );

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
              label={`Pending: ${tabCounts.PENDING}`}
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
                Fraud reports ({tabCounts[statusFilter]})
              </h2>
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter fraud reports">
                {(['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as const).map((tab) => {
                  const count = tabCounts[tab];
                  return (
                    <button
                      key={tab}
                      type="button"
                      aria-pressed={statusFilter === tab}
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

            <p role="status" aria-live="polite" className="sr-only">
              Showing {visibleReports.length} fraud reports
            </p>
            {visibleReports.length === 0 ? (
              <div className="rounded-md border border-dashed border-[#D4CFC4] bg-white p-10 text-center text-sm text-[#4A5056]">
                No {statusFilter === 'ALL' ? '' : statusFilter.toLowerCase()} fraud reports.
              </div>
            ) : (
              visibleReports.map((r) => (
                <AdminReportCard
                  key={r.reportId}
                  report={r}
                  notes={notesById[r.reportId] ?? ''}
                  busy={busyId === r.reportId}
                  onNotesChange={(reportId, value) =>
                    setNotesById((prev) => ({ ...prev, [reportId]: value }))
                  }
                  onReview={handleReview}
                />
              ))
            )}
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
