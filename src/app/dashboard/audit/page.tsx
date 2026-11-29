'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged } from 'firebase/auth';
import { getClientAuth } from '@/lib/firebase-client';

type AuditEntry = {
  logId: string;
  action: string;
  actorRole?: string;
  targetType?: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
};

export default function AuditLogPage() {
  const router = useRouter();
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let generation = 0;
    const unsub = onAuthStateChanged(getClientAuth(), async (user) => {
      const currentGen = ++generation;
      if (!user) {
        router.replace('/');
        return;
      }

      setLogs([]);
      setError(null);
      setLoading(true);

      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/audit-logs', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to load audit logs');
        if (currentGen === generation) setLogs(data.logs ?? []);
      } catch (err) {
        if (currentGen === generation) {
          setError(err instanceof Error ? err.message : 'Unable to load audit logs');
        }
      } finally {
        if (currentGen === generation) setLoading(false);
      }
    });

    return () => {
      generation++;
      unsub();
    };
  }, [router]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Immutable Audit Ledger</h1>
          <p className="mt-1 text-sm text-slate-600">
            Append-only log of offer uploads, risk scoring, consent grants, revocations, and compensation views.
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 font-mono text-xs font-semibold tabular-nums text-slate-700">
          {loading ? '—' : `${logs.length} Events`}
        </span>
      </div>

      {error && (
        <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-10 animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-600">
          No audit events recorded yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3.5">Timestamp</th>
                <th className="px-4 py-3.5">Action</th>
                <th className="px-4 py-3.5">Actor Role</th>
                <th className="px-4 py-3.5">Target</th>
                <th className="px-4 py-3.5">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((log) => (
                <tr key={log.logId} className="transition hover:bg-slate-50/80">
                  <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs tabular-nums text-slate-600">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs font-semibold text-[#0F172A]">
                    {log.action}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-700">
                    {log.actorRole ?? '—'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-[#3730A3]">
                    {log.targetId && log.targetType === 'OFFER' ? (
                      <Link href={`/dashboard/offers/${log.targetId}`} className="hover:underline">
                        {log.targetId.slice(0, 12)}...
                      </Link>
                    ) : (
                      <span className="text-slate-600">{log.targetId ?? '—'}</span>
                    )}
                  </td>
                  <td className="px-4 py-3.5 font-mono text-xs text-slate-600">
                    {log.metadata ? JSON.stringify(log.metadata) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
