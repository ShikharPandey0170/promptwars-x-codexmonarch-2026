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
    <main className="mx-auto max-w-5xl px-4 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Verified Fraud Blacklist
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Public directory of companies and domains flagged through moderator-verified evidence.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/dashboard"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Dashboard
          </Link>
          <Link
            href="/"
            className="rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Sign In
          </Link>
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
          placeholder="Search company name, domain, or reason..."
          className="w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm shadow-xs focus:border-slate-900 focus:outline-none"
        />
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <p className="py-12 text-center text-sm text-slate-600">Searching blacklist...</p>
      ) : entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
          No matching blacklisted entities found.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Company / Entity</th>
                <th className="px-4 py-3">Domain</th>
                <th className="px-4 py-3">Verified Reason</th>
                <th className="px-4 py-3 text-right">Reports</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {entries.map((e) => (
                <tr key={e.entryId} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-slate-900">{e.companyName}</td>
                  <td className="px-4 py-3 font-mono text-xs text-slate-600">{e.domain ?? '—'}</td>
                  <td className="px-4 py-3 text-slate-700">{e.reason}</td>
                  <td className="px-4 py-3 text-right font-semibold tabular-nums text-red-700">
                    {e.evidenceCount}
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
