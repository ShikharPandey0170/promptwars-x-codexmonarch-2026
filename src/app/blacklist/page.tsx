'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';

type BlacklistEntry = {
  entryId: string;
  companyName: string;
  domain: string | null;
  reason: string;
  evidenceCount: number;
  updatedAt: string;
};

export default function PublicBlacklistPage() {
  const [query, setQuery] = useState('');
  const [entries, setEntries] = useState<BlacklistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/blacklist?q=${encodeURIComponent(query)}`, {
          signal: controller.signal,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to load blacklist');
        setEntries(data.entries ?? []);
      } catch (err) {
        if ((err as { name?: string })?.name !== 'AbortError') {
          setError(err instanceof Error ? err.message : 'Unable to load blacklist');
        }
      } finally {
        setLoading(false);
      }
    }, 150);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <div className="min-h-screen bg-[#F7F6F2]">
      <header className="border-b border-[#E5E2D9] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded bg-[#1B365D] text-white">
              <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v6c0 5-3.5 8.5-7 9.5-3.5-1-7-4.5-7-9.5V6l7-3z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 12l2 2 3.5-3.5" />
              </svg>
            </span>
            <span className="font-serif text-lg font-semibold text-[#14171A]">TrustOffer</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="rounded border border-[#D4CFC4] bg-white px-3 py-1.5 text-xs font-medium text-[#14171A] hover:border-[#1B365D]"
            >
              Dashboard
            </Link>
            <Link
              href="/"
              className="rounded bg-[#1B365D] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#142947]"
            >
              Sign in
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E2D9] pb-5">
          <div>
            <h1 className="font-serif text-3xl font-semibold tracking-[-0.02em] text-[#14171A]">
              Verified fraud blacklist
            </h1>
            <p className="mt-1.5 text-sm text-[#4A5056]">
              Public registry of companies and domains confirmed through moderator-reviewed evidence.
            </p>
          </div>
          <span className="rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-3 py-1 font-mono text-xs font-medium tabular-nums text-[#9E2A2B]">
            {loading ? '—' : `${entries.length} verified`}
          </span>
        </div>

        <div className="mb-6 rounded-md border border-[#9E2A2B]/30 bg-[#14171A] px-5 py-4 text-white">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-serif text-base font-semibold">
                Active threat intelligence registry
              </p>
              <p className="mt-0.5 text-xs text-slate-300">
                Every verified entity here automatically triggers a minimum 85/100 High Risk score on matching offer letters.
              </p>
            </div>
            <div className="flex gap-4 font-mono text-xs tabular-nums">
              <div className="rounded border border-white/15 bg-white/10 px-3 py-1.5">
                <span className="text-slate-300">Entities: </span>
                <span className="font-semibold">{loading ? '—' : entries.length}</span>
              </div>
              <div className="rounded border border-white/15 bg-white/10 px-3 py-1.5">
                <span className="text-slate-300">Verified reports: </span>
                <span className="font-semibold">
                  {loading ? '—' : entries.reduce((sum, e) => sum + e.evidenceCount, 0)}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="mb-6">
          <label htmlFor="blacklistSearch" className="sr-only">
            Search blacklisted companies or domains
          </label>
          <input
            id="blacklistSearch"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search company name, domain, or fraud reason..."
            className="w-full rounded border border-[#D4CFC4] bg-white px-4 py-2.5 text-sm text-[#14171A] placeholder:text-[#78756E] focus:border-[#1B365D] focus:outline-none focus:ring-2 focus:ring-[#1B365D]/20"
          />
        </div>

        {error && (
          <div role="alert" className="mb-6 rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-4 py-3 text-sm text-[#9E2A2B]">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3 rounded-md border border-[#E5E2D9] bg-white p-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 animate-pulse rounded bg-[#F7F6F2]" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-md border border-dashed border-[#D4CFC4] bg-white p-12 text-center">
            <p className="font-serif text-lg font-semibold text-[#14171A]">No matching blacklisted entities</p>
            <p className="mt-1 text-xs text-[#4A5056]">
              Clear your search filter or report a suspicious recruiter from your dashboard.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-md border border-[#E5E2D9] bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E5E2D9] bg-[#F7F6F2] text-xs font-medium text-[#4A5056]">
                <tr>
                  <th className="px-5 py-3">Company or entity</th>
                  <th className="px-5 py-3">Domain</th>
                  <th className="px-5 py-3">Verified reason</th>
                  <th className="px-5 py-3 text-right">Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E2D9]">
                {entries.map((e) => (
                  <tr key={e.entryId} className="transition hover:bg-[#F7F6F2]/60">
                    <td className="px-5 py-4 font-medium text-[#14171A]">{e.companyName}</td>
                    <td className="px-5 py-4 font-mono text-xs text-[#4A5056]">{e.domain ?? '—'}</td>
                    <td className="px-5 py-4 text-[#14171A]">{e.reason}</td>
                    <td className="px-5 py-4 text-right">
                      <span className="inline-flex rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-[#9E2A2B]">
                        {e.evidenceCount} {e.evidenceCount === 1 ? 'report' : 'reports'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
