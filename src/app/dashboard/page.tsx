'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged } from 'firebase/auth';
import { LoadingSkeleton } from '@/components/LoadingSkeleton';
import { PageHeader } from '@/components/PageHeader';
import { RiskBadge } from '@/components/RiskBadge';
import { StatCard } from '@/components/StatCard';
import { getClientAuth } from '@/lib/firebase-client';
import type { UserProfile } from '@/lib/schemas';

type OfferSummary = {
  offerId: string;
  company: string;
  role: string;
  status?: string;
  riskScore?: number;
  riskLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
  verdict?: string;
  createdAt: string;
};

type AuditItem = {
  logId: string;
  action: string;
  targetId?: string;
  createdAt: string;
};

type BlacklistPreview = {
  entryId: string;
  companyName: string;
  domain: string | null;
  evidenceCount: number;
};

const ENGINE_MODULES = [
  'Gemini 2.5 Flash OCR',
  'SHA-256 Deduplication',
  'Consent-Gated Vault',
  'Blacklist Guard',
];

export default function DashboardPage() {
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [offers, setOffers] = useState<OfferSummary[]>([]);
  const [pendingReportsCount, setPendingReportsCount] = useState(0);
  const [recentLogs, setRecentLogs] = useState<AuditItem[]>([]);
  const [watchlist, setWatchlist] = useState<BlacklistPreview[]>([]);
  const [sharedOfferInput, setSharedOfferInput] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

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
      setError(null);
      setProfile(null);
      setLoading(true);

      try {
        const token = await user.getIdToken();
        if (signal.aborted) return;
        const headers = { Authorization: `Bearer ${token}` };
        const [meRes, offersRes, reportsRes, logsRes, blRes] = await Promise.all([
          fetch('/api/auth/me', { headers, signal }),
          fetch('/api/offers', { headers, signal }),
          fetch('/api/reports', { headers, signal }),
          fetch('/api/audit-logs', { headers, signal }),
          fetch('/api/blacklist', { signal }),
        ]);

        if (!meRes.ok) {
          const body = await meRes.json().catch(() => ({}));
          throw new Error(body.error || 'Failed to load profile');
        }

        const [meData, offersData, reportsData, logsData, blData] = await Promise.all([
          meRes.json(),
          offersRes.ok ? offersRes.json() : Promise.resolve({ offers: [] }),
          reportsRes.ok ? reportsRes.json() : Promise.resolve({ reports: [] }),
          logsRes.ok ? logsRes.json() : Promise.resolve({ logs: [] }),
          blRes.ok ? blRes.json() : Promise.resolve({ entries: [] }),
        ]);

        if (currentGen !== generation || signal.aborted) return;

        const offerList: OfferSummary[] = Array.isArray(offersData.offers) ? offersData.offers : [];
        const reportList = Array.isArray(reportsData.reports) ? reportsData.reports : [];
        const logList = Array.isArray(logsData.logs) ? logsData.logs : [];
        const blList = Array.isArray(blData.entries) ? blData.entries : [];

        setProfile(meData.user);
        setOffers(offerList);
        setPendingReportsCount(
          reportList.filter((r: { status?: string }) => r.status === 'PENDING').length,
        );
        setRecentLogs(logList.slice(0, 6));
        setWatchlist(blList.slice(0, 4));
      } catch (err) {
        if (currentGen === generation && !signal.aborted) {
          setError(err instanceof Error ? err.message : 'Unable to load dashboard');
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

  if (loading) {
    return (
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
        <LoadingSkeleton rows={4} />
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

  const lowCount = offers.filter((o) => o.riskLevel === 'LOW').length;
  const mediumCount = offers.filter((o) => o.riskLevel === 'MEDIUM').length;
  const highCount = offers.filter((o) => o.riskLevel === 'HIGH').length;
  const totalScored = Math.max(1, lowCount + mediumCount + highCount);

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
      <PageHeader
        title={`Welcome back, ${profile.displayName}`}
        description={
          profile.role === 'ADMIN'
            ? 'Review pending fraud evidence, maintain the public blacklist, and inspect platform audit events.'
            : 'Upload employment offers for AI extraction, inspect explainable risk scores, and manage consent.'
        }
        actions={
          <>
            {profile.role === 'ADMIN' ? (
              <Link
                href="/dashboard/admin"
                className="rounded bg-[#1B365D] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#142947]"
              >
                Open moderation queue
              </Link>
            ) : (
              <Link
                href="/dashboard/upload"
                className="rounded bg-[#1B365D] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#142947]"
              >
                Verify an offer
              </Link>
            )}
            <Link
              href="/dashboard/offers"
              className="rounded border border-[#D4CFC4] bg-white px-4 py-2 text-xs font-medium text-[#14171A] transition hover:border-[#1B365D]"
            >
              Offer ledger
            </Link>
          </>
        }
      />

      {/* Verification Engine Status */}
      <div className="flex flex-wrap items-center gap-2">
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

      {/* KPI Stat Cards */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Low-risk offers"
          value={lowCount}
          caption="No AI fraud signals found"
          tone="seal"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
            </svg>
          }
        />
        <StatCard
          label="Suspicious offers"
          value={mediumCount}
          caption="Domain or field anomalies"
          tone="ochre"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <circle cx="12" cy="12" r="9" />
              <path strokeLinecap="round" d="M12 8v4m0 4h.01" />
            </svg>
          }
        />
        <StatCard
          label="High-risk detections"
          value={highCount}
          caption="Fee demands or blacklist hits"
          tone="crimson"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v4m0 4h.01M10.29 3.86l-7.4 12.82A2 2 0 004.62 19.5h14.76a2 2 0 001.73-2.82L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
          }
        />
        <StatCard
          label="Pending fraud reports"
          value={pendingReportsCount}
          caption="Awaiting moderator review"
          icon={
            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75">
              <path strokeLinecap="round" strokeLinejoin="round" d="M3 21v-4m0 0V5a2 2 0 012-2h6.5l1 1H21l-3 6 3 6h-8.5l-1-1H5a2 2 0 00-2 2z" />
            </svg>
          }
        />
      </section>

      {/* Risk Distribution Visualization */}
      <section className="rounded-md border border-[#E5E2D9] bg-white px-5 py-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-medium text-[#14171A]">Risk distribution</span>
          <div className="flex flex-wrap gap-4 font-mono tabular-nums text-[#4A5056]">
            <span className="text-[#16423C]">Low risk: {lowCount}</span>
            <span className="text-[#B45309]">Suspicious: {mediumCount}</span>
            <span className="text-[#9E2A2B]">High risk: {highCount}</span>
          </div>
        </div>
        <div className="mt-2.5 flex h-2 w-full overflow-hidden rounded-full bg-[#F7F6F2]">
          {offers.length === 0 ? (
            <div className="h-full w-full bg-[#E5E2D9]" />
          ) : (
            <>
              <div className="h-full bg-[#16423C]" style={{ width: `${(lowCount / totalScored) * 100}%` }} />
              <div className="h-full bg-[#B45309]" style={{ width: `${(mediumCount / totalScored) * 100}%` }} />
              <div className="h-full bg-[#9E2A2B]" style={{ width: `${(highCount / totalScored) * 100}%` }} />
            </>
          )}
        </div>
      </section>

      {/* Role-Specific Primary Action Panel */}
      {profile.role === 'HR' ? (
        <section className="rounded-md border border-[#1B365D]/30 bg-white p-6">
          <h2 className="font-serif text-lg font-semibold text-[#14171A]">
            Open consent-shared offer certificate
          </h2>
          <p className="mt-1 text-xs text-[#4A5056]">
            Paste a candidate&apos;s offer ID or shared verification URL to inspect risk signals and
            unlock private compensation (requires active consent for {profile.email}).
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const trimmed = sharedOfferInput.trim();
              if (!trimmed) return;
              const match = trimmed.match(/\/dashboard\/offers\/([^/?#]+)/);
              const targetId = match ? match[1] : trimmed;
              router.push(`/dashboard/offers/${encodeURIComponent(targetId)}`);
            }}
            className="mt-4 flex flex-col gap-3 sm:flex-row"
          >
            <label htmlFor="sharedOfferInput" className="sr-only">
              Offer ID or verification link
            </label>
            <input
              id="sharedOfferInput"
              value={sharedOfferInput}
              onChange={(e) => setSharedOfferInput(e.target.value)}
              placeholder="demo-offer-genuine or https://.../dashboard/offers/..."
              className="flex-1 rounded border border-[#D4CFC4] px-3.5 py-2 font-mono text-xs focus:border-[#1B365D] focus:outline-none"
            />
            <button
              type="submit"
              className="rounded bg-[#1B365D] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#142947]"
            >
              Inspect certificate
            </button>
          </form>
        </section>
      ) : profile.role === 'ADMIN' ? (
        <section className="flex flex-wrap items-center justify-between gap-4 rounded-md border border-[#B45309]/40 bg-white px-6 py-5">
          <div>
            <h2 className="font-serif text-lg font-semibold text-[#14171A]">
              Moderator review queue
            </h2>
            <p className="mt-0.5 text-xs text-[#4A5056]">
              {pendingReportsCount} pending fraud {pendingReportsCount === 1 ? 'report' : 'reports'} awaiting evidence verification.
            </p>
          </div>
          <Link
            href="/dashboard/admin"
            className="rounded bg-[#1B365D] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#142947]"
          >
            Review pending reports
          </Link>
        </section>
      ) : (
        <section
          onClick={() => router.push('/dashboard/upload')}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') router.push('/dashboard/upload');
          }}
          role="button"
          tabIndex={0}
          className="flex cursor-pointer flex-wrap items-center justify-between gap-4 rounded-md border border-dashed border-[#1B365D]/40 bg-white px-6 py-5 transition hover:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D]"
        >
          <div>
            <h2 className="font-serif text-lg font-semibold text-[#14171A]">
              Instant offer verification intake
            </h2>
            <p className="mt-0.5 text-xs text-[#4A5056]">
              Upload a PDF or image, or run a 1-click sample genuine or scam offer test.
            </p>
          </div>
          <span className="rounded bg-[#1B365D] px-4 py-2 text-xs font-medium text-white">
            Start intake
          </span>
        </section>
      )}

      {/* Recent Offer Records + Audit Activity + Blacklist Watchlist */}
      <section className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-md border border-[#E5E2D9] bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#E5E2D9] pb-3">
            <h2 className="font-serif text-lg font-semibold text-[#14171A]">Recent offer records</h2>
            <Link href="/dashboard/offers" className="text-xs font-medium text-[#1B365D] underline underline-offset-4">
              View all
            </Link>
          </div>
          {offers.length === 0 ? (
            <p className="mt-4 text-sm text-[#4A5056]">No offers uploaded yet.</p>
          ) : (
            <ul className="divide-y divide-[#E5E2D9] text-sm">
              {offers.slice(0, 4).map((o) => (
                <li key={o.offerId} className="flex items-center justify-between gap-3 py-3">
                  <Link href={`/dashboard/offers/${o.offerId}`} className="min-w-0 hover:underline">
                    <p className="truncate font-medium text-[#14171A]">{o.role}</p>
                    <p className="truncate text-xs text-[#4A5056]">{o.company}</p>
                  </Link>
                  <RiskBadge
                    level={o.riskLevel}
                    label={`${o.verdict ?? o.status} (${o.riskScore ?? 0})`}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-md border border-[#E5E2D9] bg-white p-6 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#E5E2D9] pb-3">
            <h2 className="font-serif text-lg font-semibold text-[#14171A]">Recent audit activity</h2>
            <Link href="/dashboard/audit" className="text-xs font-medium text-[#1B365D] underline underline-offset-4">
              Full ledger
            </Link>
          </div>
          {recentLogs.length === 0 ? (
            <p className="mt-4 text-sm text-[#4A5056]">No audit events recorded yet.</p>
          ) : (
            <ul className="divide-y divide-[#E5E2D9] text-xs">
              {recentLogs.map((log) => (
                <li key={log.logId} className="flex items-center justify-between gap-2 py-2.5">
                  <span className="font-mono font-medium text-[#14171A]">{log.action}</span>
                  <span className="font-mono tabular-nums text-[#4A5056]">
                    {new Date(log.createdAt).toLocaleString()}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="rounded-md border border-[#E5E2D9] bg-white p-6">
        <div className="flex items-center justify-between border-b border-[#E5E2D9] pb-3">
          <h2 className="font-serif text-lg font-semibold text-[#14171A]">
            Public blacklist watchlist
          </h2>
          <Link href="/blacklist" className="text-xs font-medium text-[#1B365D] underline underline-offset-4">
            Explore full directory
          </Link>
        </div>
        {watchlist.length === 0 ? (
          <p className="mt-4 text-sm text-[#4A5056]">No blacklisted entities recorded yet.</p>
        ) : (
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {watchlist.map((entry) => (
              <div
                key={entry.entryId}
                className="flex items-center justify-between gap-3 rounded border border-[#E5E2D9] bg-[#F7F6F2] px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[#14171A]">{entry.companyName}</p>
                  <p className="truncate font-mono text-xs text-[#4A5056]">
                    {entry.domain ?? 'No corporate domain'}
                  </p>
                </div>
                <RiskBadge
                  level="HIGH"
                  label={`${entry.evidenceCount} ${entry.evidenceCount === 1 ? 'report' : 'reports'}`}
                />
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
