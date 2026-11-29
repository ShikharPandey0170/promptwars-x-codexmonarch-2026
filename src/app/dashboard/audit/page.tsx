'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged } from 'firebase/auth';
import { EmptyState } from '@/components/EmptyState';
import { LoadingSkeleton } from '@/components/LoadingSkeleton';
import { PageHeader } from '@/components/PageHeader';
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

const ACTION_LABELS: Record<string, string> = {
  OFFER_UPLOADED: 'Offer uploaded',
  RISK_SCORED: 'Risk scored',
  DUPLICATE_DETECTED: 'Duplicate detected',
  CONSENT_GRANTED: 'Consent granted',
  CONSENT_REVOKED: 'Consent revoked',
  COMPENSATION_ACCESSED: 'Compensation accessed',
  FRAUD_REPORT_SUBMITTED: 'Fraud report submitted',
  FRAUD_REPORT_REVIEWED: 'Fraud report reviewed',
  BLACKLIST_UPDATED: 'Blacklist updated',
};

const ACTION_DESCRIPTIONS: Record<string, string> = {
  OFFER_UPLOADED: 'Offer document hashed and saved to verification ledger.',
  RISK_SCORED: 'Automated AI and domain risk score computed.',
  DUPLICATE_DETECTED: 'Matching file hash or field fingerprint detected.',
  CONSENT_GRANTED: 'Time-bound compensation access granted to recipient.',
  CONSENT_REVOKED: 'Compensation access revoked by offer owner.',
  COMPENSATION_ACCESSED: 'Private compensation unlocked via active consent.',
  FRAUD_REPORT_SUBMITTED: 'Evidence-backed fraud report submitted.',
  FRAUD_REPORT_REVIEWED: 'Moderator decision recorded on fraud report.',
  BLACKLIST_UPDATED: 'Verified fraudulent entity added to public blacklist.',
};

function formatMetadataEntries(metadata?: Record<string, unknown>): [string, string][] {
  if (!metadata) return [];
  return Object.entries(metadata).map(([k, v]) => [k, String(v)]);
}

export default function AuditLogPage() {
  const router = useRouter();
  const [logs, setLogs] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let generation = 0;
    let controller: AbortController | null = null;
    const unsub = onAuthStateChanged(getClientAuth(), async (user) => {
      controller?.abort();
      const currentGen = ++generation;
      if (!user) {
        router.replace('/');
        return;
      }

      controller = new AbortController();
      const { signal } = controller;
      setLogs([]);
      setError(null);
      setLoading(true);

      try {
        const token = await user.getIdToken();
        if (signal.aborted) return;
        const res = await fetch('/api/audit-logs', {
          headers: { Authorization: `Bearer ${token}` },
          signal,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to load audit logs');
        if (currentGen === generation && !signal.aborted) setLogs(data.logs ?? []);
      } catch (err) {
        if (currentGen === generation && !signal.aborted) {
          setError(err instanceof Error ? err.message : 'Unable to load audit logs');
        }
      } finally {
        if (currentGen === generation && !signal.aborted) setLoading(false);
      }
    });

    return () => {
      generation++;
      controller?.abort();
      unsub();
    };
  }, [router]);

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <PageHeader
        title="Audit ledger"
        description="Append-only chronological timeline of uploads, risk scoring, consent grants, revocations, and compensation access."
        actions={
          <span className="rounded border border-[#E5E2D9] bg-white px-3 py-1.5 font-mono text-xs tabular-nums text-[#14171A]">
            {loading ? '—' : `${logs.length} events`}
          </span>
        }
      />

      {error && (
        <div role="alert" className="mb-6 rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-4 py-3 text-sm text-[#9E2A2B]">
          {error}
        </div>
      )}

      {loading ? (
        <LoadingSkeleton rows={4} />
      ) : logs.length === 0 ? (
        <EmptyState
          title="No audit events recorded yet"
          description="Upload an offer letter or grant consent to generate immutable audit records."
          actionLabel="Upload offer letter"
          actionHref="/dashboard/upload"
        />
      ) : (
        <div className="rounded-md border border-[#E5E2D9] bg-white p-6">
          <ol className="relative space-y-6 border-l border-[#E5E2D9] pl-6">
            {logs.map((log) => (
              <li key={log.logId} className="relative">
                <span className="absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#1B365D]" />
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="text-sm font-semibold text-[#14171A]">
                      {ACTION_LABELS[log.action] ?? log.action}
                    </span>
                    <span className="rounded border border-[#E5E2D9] bg-[#F7F6F2] px-2 py-0.5 font-mono text-[11px] text-[#4A5056]">
                      {log.actorRole ?? 'SYSTEM'}
                    </span>
                  </div>
                  <time className="font-mono text-xs tabular-nums text-[#4A5056]">
                    {new Date(log.createdAt).toLocaleString()}
                  </time>
                </div>

                <p className="mt-1 text-sm text-[#4A5056]">
                  {ACTION_DESCRIPTIONS[log.action] ?? 'Recorded verification event.'}
                </p>

                <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-xs text-[#4A5056]">
                  {log.targetId && log.targetType === 'OFFER' ? (
                    <Link
                      href={`/dashboard/offers/${log.targetId}`}
                      className="text-[#1B365D] underline underline-offset-4"
                    >
                      Offer {log.targetId.slice(0, 14)}
                    </Link>
                  ) : log.targetId ? (
                    <span>Target: {log.targetId}</span>
                  ) : null}
                  {formatMetadataEntries(log.metadata).map(([k, v]) => (
                    <span
                      key={k}
                      className="break-all rounded border border-[#E5E2D9] bg-[#F7F6F2] px-2 py-0.5 text-[11px]"
                    >
                      {k}: {v}
                    </span>
                  ))}
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </main>
  );
}
