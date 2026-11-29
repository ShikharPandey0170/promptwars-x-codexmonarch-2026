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
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E2D9] pb-5">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-[-0.02em] text-[#14171A]">
            Audit ledger
          </h1>
          <p className="mt-1 text-sm text-[#4A5056]">
            Append-only log of uploads, risk scoring, consent grants, revocations, and compensation views.
          </p>
        </div>
        <span className="rounded border border-[#E5E2D9] bg-white px-3 py-1 font-mono text-xs tabular-nums text-[#14171A]">
          {loading ? '—' : `${logs.length} events`}
        </span>
      </div>

      {error && (
        <div role="alert" className="mb-6 rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-4 py-3 text-sm text-[#9E2A2B]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3 rounded-md border border-[#E5E2D9] bg-white p-5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-10 animate-pulse rounded bg-[#F7F6F2]" />
          ))}
        </div>
      ) : logs.length === 0 ? (
        <div className="rounded-md border border-dashed border-[#D4CFC4] bg-white p-12 text-center text-sm text-[#4A5056]">
          No audit events recorded yet.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-[#E5E2D9] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5E2D9] bg-[#F7F6F2] text-xs font-medium text-[#4A5056]">
              <tr>
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Actor role</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E2D9]">
              {logs.map((log) => (
                <tr key={log.logId} className="transition hover:bg-[#F7F6F2]/60">
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-[#4A5056]">
                    {new Date(log.createdAt).toLocaleString()}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-[#14171A]">
                    {log.action}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[#4A5056]">
                    {log.actorRole ?? '—'}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-xs text-[#1B365D]">
                    {log.targetId && log.targetType === 'OFFER' ? (
                      <Link href={`/dashboard/offers/${log.targetId}`} className="underline underline-offset-4">
                        {log.targetId.slice(0, 12)}...
                      </Link>
                    ) : (
                      <span className="text-[#4A5056]">{log.targetId ?? '—'}</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-[#4A5056]">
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
