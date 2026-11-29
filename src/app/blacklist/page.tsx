'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { BrandMark } from '@/components/BrandMark';
import { EmptyState } from '@/components/EmptyState';
import { LoadingSkeleton } from '@/components/LoadingSkeleton';
import { PageHeader } from '@/components/PageHeader';
import { RiskBadge } from '@/components/RiskBadge';
import type { BlacklistEntry } from '@/lib/types';

function formatReason(raw: string): string {
  return raw
    .replace('SECURITY_DEPOSIT_FEE:', 'Security deposit / fee:')
    .replace('FAKE_DOMAIN_IMPERSONATION:', 'Fake domain impersonation:')
    .replace('FORGED_LETTER:', 'Forged offer letter:')
    .replace('OTHER:', 'Other fraud:');
}

export default function PublicBlacklistPage() {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'ALL' | 'SECURITY_DEPOSIT_FEE' | 'FAKE_DOMAIN_IMPERSONATION' | 'FORGED_LETTER' | 'OTHER'>('ALL');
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

  const visibleEntries = useMemo(
    () => (category === 'ALL' ? entries : entries.filter((e) => e.reason.startsWith(category))),
    [entries, category],
  );

  return (
    <div className="min-h-screen bg-[#F7F6F2]">
      <header className="border-b border-[#E5E2D9] bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4 sm:px-6">
          <BrandMark href="/" />
          <div className="flex items-center gap-2.5">
            <Link
              href="/dashboard"
              className="rounded border border-[#D4CFC4] bg-white px-3 py-1.5 text-xs font-medium text-[#14171A] hover:border-[#1B365D]"
            >
              Workspace
            </Link>
            <Link
              href="/auth"
              className="rounded bg-[#1B365D] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#142947]"
            >
              Sign in
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <PageHeader
          title="Public fraud intelligence directory"
          description="Searchable registry of companies and recruiter domains confirmed through moderator-reviewed fraud reports. Reporter identities are never disclosed."
          actions={
            <RiskBadge
              level="HIGH"
              label={
                loading
                  ? 'Loading...'
                  : `${entries.length} verified ${entries.length === 1 ? 'entity' : 'entities'}`
              }
            />
          }
        />

        <div className="mb-6 rounded-md border border-[#E5E2D9] bg-white p-5">
          <p className="text-xs font-semibold text-[#14171A]">What blacklist inclusion means</p>
          <p className="mt-1 text-xs leading-relaxed text-[#4A5056]">
            Entities appear here only after a platform moderator verifies submitted evidence.
            Any offer letter matching a blacklisted company or corporate domain automatically
            receives a minimum 85/100 High Risk score.
          </p>
        </div>

        <div className="mb-4">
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

        <div className="mb-6 flex flex-wrap gap-1.5" role="group" aria-label="Filter by classification">
          {(
            [
              { key: 'ALL', label: 'All classifications' },
              { key: 'SECURITY_DEPOSIT_FEE', label: 'Security deposit / fee' },
              { key: 'FAKE_DOMAIN_IMPERSONATION', label: 'Fake domain' },
              { key: 'FORGED_LETTER', label: 'Forged letter' },
              { key: 'OTHER', label: 'Other' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              aria-pressed={category === tab.key}
              onClick={() => setCategory(tab.key)}
              className={`rounded border px-3 py-1 text-xs font-medium transition ${
                category === tab.key
                  ? 'border-[#1B365D] bg-[#1B365D] text-white'
                  : 'border-[#E5E2D9] bg-white text-[#4A5056] hover:border-[#1B365D] hover:text-[#14171A]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {error && (
          <div role="alert" className="mb-6 rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-4 py-3 text-sm text-[#9E2A2B]">
            {error}
          </div>
        )}

        <p role="status" aria-live="polite" className="sr-only">
          {loading ? 'Searching blacklist' : `Showing ${visibleEntries.length} blacklisted entities`}
        </p>

        {loading ? (
          <div aria-busy="true">
            <LoadingSkeleton rows={3} />
          </div>
        ) : visibleEntries.length === 0 ? (
          <EmptyState
            title="No matching blacklisted entities"
            description="Clear your search filter or report a suspicious recruiter from your dashboard."
          />
        ) : (
          <>
            {/* Mobile card list */}
            <div className="space-y-3 md:hidden">
              {visibleEntries.map((e) => (
                <div key={e.entryId} className="rounded-md border border-[#E5E2D9] bg-white p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-[#14171A]">{e.companyName}</p>
                      <p className="mt-0.5 font-mono text-xs text-[#4A5056]">{e.domain ?? 'No domain'}</p>
                    </div>
                    <RiskBadge
                      level="HIGH"
                      label={`${e.evidenceCount} ${e.evidenceCount === 1 ? 'report' : 'reports'}`}
                    />
                  </div>
                  <p className="mt-2.5 text-xs leading-relaxed text-[#14171A]">{formatReason(e.reason)}</p>
                  {e.updatedAt && (
                    <p className="mt-2 font-mono text-[11px] tabular-nums text-[#4A5056]">
                      Updated {new Date(e.updatedAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto rounded-md border border-[#E5E2D9] bg-white md:block">
              <table className="w-full text-left text-sm" aria-label="Blacklisted entities">
                <caption className="sr-only">Verified fraudulent companies and recruiter domains</caption>
                <thead className="border-b border-[#E5E2D9] bg-[#F7F6F2] text-xs font-medium text-[#4A5056]">
                  <tr>
                    <th scope="col" className="px-5 py-3">Company or entity</th>
                    <th scope="col" className="px-5 py-3">Domain</th>
                    <th scope="col" className="px-5 py-3">Verified classification and reason</th>
                    <th scope="col" className="px-5 py-3">Updated</th>
                    <th scope="col" className="px-5 py-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E2D9]">
                  {visibleEntries.map((e) => (
                    <tr key={e.entryId} className="transition hover:bg-[#F7F6F2]/60">
                      <td className="px-5 py-4 font-medium text-[#14171A]">{e.companyName}</td>
                      <td className="whitespace-nowrap px-5 py-4 font-mono text-xs text-[#4A5056]">
                        {e.domain ?? '—'}
                      </td>
                      <td className="px-5 py-4 text-[#14171A]">{formatReason(e.reason)}</td>
                      <td className="whitespace-nowrap px-5 py-4 font-mono text-xs tabular-nums text-[#4A5056]">
                        {e.updatedAt ? new Date(e.updatedAt).toLocaleDateString() : '—'}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <RiskBadge
                          level="HIGH"
                          label={`${e.evidenceCount} ${e.evidenceCount === 1 ? 'report' : 'reports'}`}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
