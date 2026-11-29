'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged } from 'firebase/auth';
import { getClientAuth } from '@/lib/firebase-client';
import type { UserProfile } from '@/lib/schemas';

type OfferSummary = {
  offerId: string;
  status?: string;
  riskLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
};

type AuditItem = {
  logId: string;
  action: string;
  targetId?: string;
  targetType?: string;
  createdAt: string;
};

type BlacklistPreview = {
  entryId: string;
  companyName: string;
  domain: string | null;
  evidenceCount: number;
};

const ROLE_COPY: Record<UserProfile['role'], { title: string; summary: string }> = {
  CANDIDATE: {
    title: 'Candidate verification workspace',
    summary:
      'Upload offer letters for Gemini extraction, inspect risk certificates, and control time-bound compensation consent.',
  },
  HR: {
    title: 'HR verification workspace',
    summary:
      'Verify company offers, inspect consent-shared compensation vaults, and report fraudulent impersonations.',
  },
  ADMIN: {
    title: 'Compliance moderation workspace',
    summary:
      'Review evidence-backed fraud reports, maintain the public blacklist, and audit platform activity.',
  },
};

const ENGINE_MODULES = [
  'Gemini 2.5 Flash OCR',
  'SHA-256 Deduplication',
  'Consent-Gated Vault',
  'Blacklist Guard',
];

function actionPillClasses(action: string): string {
  if (action.includes('FRAUD') || action.includes('BLACKLIST') || action.includes('REVOKED')) {
    return 'border-[#9E2A2B]/30 bg-[#9E2A2B]/10 text-[#9E2A2B]';
  }
  if (action.includes('DUPLICATE') || action.includes('RISK')) {
    return 'border-[#B45309]/30 bg-[#B45309]/10 text-[#B45309]';
  }
  return 'border-[#16423C]/30 bg-[#16423C]/10 text-[#16423C]';
}

export default function DashboardPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState({
    offers: 0,
    flagged: 0,
    reports: 0,
    low: 0,
    medium: 0,
    high: 0,
  });
  const [recentLogs, setRecentLogs] = useState<AuditItem[]>([]);
  const [watchlist, setWatchlist] = useState<BlacklistPreview[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let generation = 0;
    const unsub = onAuthStateChanged(getClientAuth(), async (user) => {
      const currentGen = ++generation;
      if (!user) {
        router.replace('/');
        return;
      }

      setError(null);
      setProfile(null);
      setLoading(true);

      try {
        const token = await user.getIdToken();
        const headers = { Authorization: `Bearer ${token}` };
        const [meRes, offersRes, reportsRes, logsRes, blRes] = await Promise.all([
          fetch('/api/auth/me', { headers }),
          fetch('/api/offers', { headers }),
          fetch('/api/reports', { headers }),
          fetch('/api/audit-logs', { headers }),
          fetch('/api/blacklist'),
        ]);

        if (!meRes.ok) {
          const body = await meRes.json().catch(() => ({}));
          throw new Error(body.error || 'Failed to load profile');
        }

        const meData = await meRes.json();
        const offersData = offersRes.ok ? await offersRes.json() : { offers: [] };
        const reportsData = reportsRes.ok ? await reportsRes.json() : { reports: [] };
        const logsData = logsRes.ok ? await logsRes.json() : { logs: [] };
        const blData = blRes.ok ? await blRes.json() : { entries: [] };

        if (currentGen !== generation) return;

        const offerList: OfferSummary[] = Array.isArray(offersData.offers) ? offersData.offers : [];
        const reportList = Array.isArray(reportsData.reports) ? reportsData.reports : [];
        const logList = Array.isArray(logsData.logs) ? logsData.logs : [];
        const blList = Array.isArray(blData.entries) ? blData.entries : [];

        setProfile(meData.user);
        setStats({
          offers: offerList.length,
          flagged: offerList.filter((o) => o.status === 'FLAGGED').length,
          reports: reportList.length,
          low: offerList.filter((o) => o.riskLevel === 'LOW').length,
          medium: offerList.filter((o) => o.riskLevel === 'MEDIUM').length,
          high: offerList.filter((o) => o.riskLevel === 'HIGH').length,
        });
        setRecentLogs(logList.slice(0, 6));
        setWatchlist(blList.slice(0, 4));
      } catch (err) {
        if (currentGen === generation) {
          setError(err instanceof Error ? err.message : 'Unable to load dashboard');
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

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <div className="h-28 animate-pulse rounded-md border border-[#E5E2D9] bg-white" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-28 animate-pulse rounded-md border border-[#E5E2D9] bg-white" />
          ))}
        </div>
      </main>
    );
  }

  if (error || !profile) {
    return (
      <main className="mx-auto max-w-md px-4 py-12">
        <p role="alert" className="rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-4 py-3 text-sm text-[#9E2A2B]">
          {error || 'Profile unavailable'}
        </p>
      </main>
    );
  }

  const panel = ROLE_COPY[profile.role];
  const totalScored = Math.max(1, stats.low + stats.medium + stats.high);

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <section className="border-b border-[#E5E2D9] pb-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-semibold tracking-[-0.02em] text-[#14171A]">
              {panel.title}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-[#4A5056]">{panel.summary}</p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            {profile.role === 'ADMIN' ? (
              <Link
                href="/dashboard/admin"
                className="rounded bg-[#1B365D] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#142947]"
              >
                Open moderation queue
              </Link>
            ) : (
              <Link
                href="/dashboard/upload"
                className="rounded bg-[#1B365D] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#142947]"
              >
                Upload offer letter
              </Link>
            )}
            <Link
              href="/dashboard/offers"
              className="rounded border border-[#D4CFC4] bg-white px-4 py-2 text-sm font-medium text-[#14171A] transition hover:border-[#1B365D]"
            >
              View my offers
            </Link>
          </div>
        </div>

        {/* Verification Engine Status Strip */}
        <div className="mt-5 flex flex-wrap items-center gap-2">
          {ENGINE_MODULES.map((mod) => (
            <span
              key={mod}
              className="inline-flex items-center gap-1.5 rounded border border-[#E5E2D9] bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-[#14171A]"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#16423C]" />
              {mod}
            </span>
          ))}
        </div>
      </section>

      {/* Rich Metric Cards + Segmented Risk Distribution */}
      <section className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-md border border-[#E5E2D9] bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#4A5056]">Recorded offers</p>
              <span className="flex h-8 w-8 items-center justify-center rounded border border-[#E5E2D9] bg-[#F7F6F2] text-[#1B365D]">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              </span>
            </div>
            <p className="mt-2 font-serif text-3xl font-semibold tabular-nums text-[#14171A]">
              {stats.offers}
            </p>
            <p className="mt-1 text-xs text-[#4A5056]">SHA-256 hashed and risk-scored</p>
          </div>

          <div className="rounded-md border border-[#E5E2D9] bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#4A5056]">Flagged or duplicate</p>
              <span className="flex h-8 w-8 items-center justify-center rounded border border-[#B45309]/30 bg-[#B45309]/10 text-[#B45309]">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86l-7.4 12.82A2 2 0 004.62 19.5h14.76a2 2 0 001.73-2.82L13.71 3.86a2 2 0 00-3.42 0z" />
                </svg>
              </span>
            </div>
            <p className="mt-2 font-serif text-3xl font-semibold tabular-nums text-[#B45309]">
              {stats.flagged}
            </p>
            <p className="mt-1 text-xs text-[#4A5056]">Medium/high risk or fingerprint matches</p>
          </div>

          <div className="rounded-md border border-[#E5E2D9] bg-white p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-[#4A5056]">
                {profile.role === 'ADMIN' ? 'Total fraud reports' : 'Submitted fraud reports'}
              </p>
              <span className="flex h-8 w-8 items-center justify-center rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 text-[#9E2A2B]">
                <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2z" />
                </svg>
              </span>
            </div>
            <p className="mt-2 font-serif text-3xl font-semibold tabular-nums text-[#14171A]">
              {stats.reports}
            </p>
            <p className="mt-1 text-xs text-[#4A5056]">Moderator-reviewed threat submissions</p>
          </div>
        </div>

        {/* Segmented Risk Distribution Bar */}
        <div className="rounded-md border border-[#E5E2D9] bg-white px-5 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-[#14171A]">Portfolio risk distribution</span>
            <div className="flex flex-wrap gap-4 font-mono tabular-nums text-[#4A5056]">
              <span className="text-[#16423C]">Genuine: {stats.low}</span>
              <span className="text-[#B45309]">Suspicious: {stats.medium}</span>
              <span className="text-[#9E2A2B]">High risk: {stats.high}</span>
            </div>
          </div>
          <div className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-[#F7F6F2]">
            {stats.offers === 0 ? (
              <div className="h-full w-full bg-[#E5E2D9]" />
            ) : (
              <>
                <div
                  className="h-full bg-[#16423C]"
                  style={{ width: `${(stats.low / totalScored) * 100}%` }}
                />
                <div
                  className="h-full bg-[#B45309]"
                  style={{ width: `${(stats.medium / totalScored) * 100}%` }}
                />
                <div
                  className="h-full bg-[#9E2A2B]"
                  style={{ width: `${(stats.high / totalScored) * 100}%` }}
                />
              </>
            )}
          </div>
        </div>
      </section>

      {/* Instant Offer Dropzone Card */}
      {profile.role !== 'ADMIN' && (
        <section
          onClick={() => router.push('/dashboard/upload')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') router.push('/dashboard/upload');
          }}
          role="button"
          tabIndex={0}
          className="flex cursor-pointer flex-wrap items-center justify-between gap-4 rounded-md border border-dashed border-[#1B365D]/40 bg-white px-6 py-5 transition hover:border-[#1B365D] hover:bg-[#F7F6F2]/70 focus:outline-none focus:ring-2 focus:ring-[#1B365D]"
        >
          <div className="flex items-center gap-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-[#1B365D]/20 bg-[#1B365D]/10 text-[#1B365D]">
              <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
              </svg>
            </span>
            <div>
              <h2 className="font-serif text-base font-semibold text-[#14171A]">
                Instant offer verification intake
              </h2>
              <p className="text-xs text-[#4A5056]">
                Click to upload a PDF, PNG, JPEG, or WEBP offer letter for Gemini AI extraction and duplicate scanning.
              </p>
            </div>
          </div>
          <span className="rounded bg-[#1B365D] px-3.5 py-2 text-xs font-medium text-white">
            Start intake
          </span>
        </section>
      )}

      {/* Recent Audit Ledger + Live Blacklist Watchlist Preview */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-md border border-[#E5E2D9] bg-white p-6 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-[#E5E2D9] pb-3">
            <h2 className="font-serif text-lg font-semibold text-[#14171A]">Recent audit ledger</h2>
            <Link href="/dashboard/audit" className="text-xs font-medium text-[#1B365D] underline underline-offset-4">
              Full ledger
            </Link>
          </div>
          {recentLogs.length === 0 ? (
            <p className="mt-4 text-sm text-[#4A5056]">
              No audit events recorded yet. Upload an offer or submit a report to begin.
            </p>
          ) : (
            <ul className="divide-y divide-[#E5E2D9] text-xs">
              {recentLogs.map((log) => (
                <li key={log.logId} className="flex flex-wrap items-center justify-between gap-2 py-3">
                  <div className="flex items-center gap-2.5">
                    <span className={`rounded border px-2 py-0.5 font-mono text-[11px] font-medium ${actionPillClasses(log.action)}`}>
                      {log.action}
                    </span>
                    {log.targetId && (
                      <span className="font-mono text-[#4A5056]">
                        {log.targetId.slice(0, 12)}...
                      </span>
                    )}
                  </div>
                  <span className="font-mono tabular-nums text-[#4A5056]">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-md border border-[#E5E2D9] bg-white p-6 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-[#E5E2D9] pb-3">
            <h2 className="font-serif text-lg font-semibold text-[#14171A]">
              Live blacklist watchlist
            </h2>
            <Link href="/blacklist" className="text-xs font-medium text-[#1B365D] underline underline-offset-4">
              Search all
            </Link>
          </div>
          {watchlist.length === 0 ? (
            <p className="mt-4 text-sm text-[#4A5056]">
              No blacklisted entities recorded yet.
            </p>
          ) : (
            <ul className="divide-y divide-[#E5E2D9] text-sm">
              {watchlist.map((entry) => (
                <li key={entry.entryId} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-[#14171A]">{entry.companyName}</p>
                    <p className="truncate font-mono text-xs text-[#4A5056]">
                      {entry.domain ?? 'No corporate domain'}
                    </p>
                  </div>
                  <span className="shrink-0 rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-2 py-0.5 font-mono text-[11px] font-medium tabular-nums text-[#9E2A2B]">
                    {entry.evidenceCount} {entry.evidenceCount === 1 ? 'report' : 'reports'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </main>
  );
}
