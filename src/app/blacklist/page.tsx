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
    <div className="min-h-screen bg-[#F8FAFC]">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2 text-base font-bold tracking-tight text-[#0F172A]">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#1E293B] text-white">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 3l7 3v6c0 5-3.5 8.5-7 9.5-3.5-1-7-4.5-7-9.5V6l7-3z" />
                <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 12l2 2 3.5-3.5" />
              </svg>
            </span>
            <span>TrustOffer</span>
          </Link>
          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Dashboard
            </Link>
            <Link
              href="/"
              className="rounded-lg bg-[#3730A3] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-900"
            >
              Sign In
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight text-[#0F172A]">
              Verified Fraud Blacklist
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              Public registry of companies and domains confirmed through moderator-reviewed evidence.
            </p>
          </div>
          <span className="rounded-full bg-red-50 px-3 py-1 font-mono text-xs font-semibold text-red-800 ring-1 ring-red-200 tabular-nums">
            {loading ? '—' : `${entries.length} Verified`}
          </span>
        </div>

        <div className="relative mb-6">
          <label htmlFor="blacklistSearch" className="sr-only">
            Search blacklisted companies or domains
          </label>
          <svg
            className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
          >
            <circle cx="11" cy="11" r="8" />
            <path strokeLinecap="round" d="M21 21l-4.35-4.35" />
          </svg>
          <input
            id="blacklistSearch"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search company name, domain, or fraud reason..."
            className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pl-10 pr-4 text-sm text-[#0F172A] shadow-xs placeholder:text-slate-400 focus:border-[#3730A3] focus:outline-none focus:ring-2 focus:ring-[#3730A3]/20"
          />
        </div>

        {error && (
          <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {loading ? (
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
            {[1, 2, 3].map((n) => (
              <div key={n} className="h-10 animate-pulse rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <p className="text-sm font-semibold text-slate-800">No matching blacklisted entities</p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your search filter or report a suspicious recruiter from your dashboard.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Company / Entity</th>
                  <th className="px-5 py-3.5">Domain</th>
                  <th className="px-5 py-3.5">Verified Reason</th>
                  <th className="px-5 py-3.5 text-right">Evidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {entries.map((e) => (
                  <tr key={e.entryId} className="transition hover:bg-slate-50/80">
                    <td className="px-5 py-4 font-semibold text-[#0F172A]">{e.companyName}</td>
                    <td className="px-5 py-4 font-mono text-xs text-slate-600">{e.domain ?? '—'}</td>
                    <td className="px-5 py-4 text-slate-700">{e.reason}</td>
                    <td className="px-5 py-4 text-right">
                      <span className="inline-flex rounded-full bg-red-50 px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-red-800 ring-1 ring-red-200">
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
