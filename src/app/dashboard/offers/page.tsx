'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged } from 'firebase/auth';
import { EmptyState } from '@/components/EmptyState';
import { LoadingSkeleton } from '@/components/LoadingSkeleton';
import { PageHeader } from '@/components/PageHeader';
import { RiskBadge } from '@/components/RiskBadge';
import { RiskScoreMeter } from '@/components/RiskScoreMeter';
import { authFetchJson } from '@/lib/client-api';
import { getClientAuth } from '@/lib/firebase-client';
import type { OfferSummary } from '@/lib/types';

type OfferFilter = 'ALL' | 'GENUINE' | 'FLAGGED' | 'DUPLICATES';

function accentBorderClass(level?: string): string {
  if (level === 'HIGH') return 'border-l-4 border-l-[#9E2A2B]';
  if (level === 'MEDIUM') return 'border-l-4 border-l-[#B45309]';
  return 'border-l-4 border-l-[#16423C]';
}

export default function MyOffersPage() {
  const router = useRouter();
  const [offers, setOffers] = useState<OfferSummary[]>([]);
  const [filter, setFilter] = useState<OfferFilter>('ALL');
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
      setOffers([]);
      setError(null);
      setLoading(true);

      try {
        const data = await authFetchJson<{ offers?: OfferSummary[] }>(user, '/api/offers', {
          signal,
          fallbackError: 'Failed to load offers',
        });
        if (currentGen === generation && !signal.aborted) setOffers(data.offers ?? []);
      } catch (err) {
        if (currentGen === generation && !signal.aborted) {
          setError(err instanceof Error ? err.message : 'Unable to load offers');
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

  const counts = useMemo(
    () => ({
      ALL: offers.length,
      GENUINE: offers.filter((o) => o.riskLevel === 'LOW').length,
      FLAGGED: offers.filter((o) => o.riskLevel === 'MEDIUM' || o.riskLevel === 'HIGH').length,
      DUPLICATES: offers.filter((o) => o.duplicateStatus && o.duplicateStatus !== 'UNIQUE').length,
    }),
    [offers],
  );

  const visibleOffers = useMemo(
    () =>
      offers.filter((o) => {
        if (filter === 'GENUINE') return o.riskLevel === 'LOW';
        if (filter === 'FLAGGED') return o.riskLevel === 'MEDIUM' || o.riskLevel === 'HIGH';
        if (filter === 'DUPLICATES') {
          return Boolean(o.duplicateStatus && o.duplicateStatus !== 'UNIQUE');
        }
        return true;
      }),
    [offers, filter],
  );

  const tabs: { key: OfferFilter; label: string }[] = [
    { key: 'ALL', label: 'All offers' },
    { key: 'GENUINE', label: 'Low AI risk' },
    { key: 'FLAGGED', label: 'Flagged / high risk' },
    { key: 'DUPLICATES', label: 'Duplicates' },
  ];

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <PageHeader
        title="Offer ledger"
        description="Risk-scored offer records. Compensation remains sealed unless you grant consent."
        actions={
          <Link
            href="/dashboard/upload"
            className="rounded bg-[#1B365D] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#142947]"
          >
            Upload offer letter
          </Link>
        }
      />

      <div className="mb-6 flex flex-wrap gap-1.5" role="group" aria-label="Filter offers">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
            aria-pressed={filter === tab.key}
            onClick={() => setFilter(tab.key)}
            className={`inline-flex items-center gap-2 rounded border px-3 py-1.5 text-xs font-medium transition ${
              filter === tab.key
                ? 'border-[#1B365D] bg-[#1B365D] text-white'
                : 'border-[#E5E2D9] bg-white text-[#4A5056] hover:border-[#1B365D] hover:text-[#14171A]'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                filter === tab.key ? 'bg-white/20 text-white' : 'bg-[#F7F6F2] text-[#14171A]'
              }`}
            >
              {loading ? '—' : counts[tab.key]}
            </span>
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="mb-6 rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-4 py-3 text-sm text-[#9E2A2B]">
          {error}
        </div>
      )}

      <p role="status" aria-live="polite" className="sr-only">
        {loading ? 'Loading offers' : `Showing ${visibleOffers.length} offers`}
      </p>

      {loading ? (
        <div aria-busy="true">
          <LoadingSkeleton rows={3} />
        </div>
      ) : visibleOffers.length === 0 ? (
        <EmptyState
          title={offers.length === 0 ? 'No offers uploaded yet' : 'No offers match this filter'}
          description={
            offers.length === 0
              ? 'Upload a PDF or image to run your first AI extraction and risk check.'
              : 'Select another filter tab above or upload a new offer letter.'
          }
          actionLabel={offers.length === 0 ? 'Upload offer letter' : undefined}
          actionHref={offers.length === 0 ? '/dashboard/upload' : undefined}
        />
      ) : (
        <div className="space-y-3">
          {visibleOffers.map((offer) => {
            const score = offer.riskScore ?? 0;
            return (
              <Link
                key={offer.offerId}
                href={`/dashboard/offers/${offer.offerId}`}
                className={`flex flex-col gap-4 rounded-md border border-[#E5E2D9] bg-white px-5 py-4 transition hover:border-[#1B365D] sm:flex-row sm:items-center sm:justify-between ${accentBorderClass(offer.riskLevel)}`}
              >
                <div className="min-w-0">
                  <p className="font-serif text-lg font-semibold text-[#14171A]">
                    {offer.role}, {offer.company}
                  </p>
                  <p className="mt-0.5 text-xs text-[#4A5056]">
                    Candidate: {offer.candidateName}
                    {offer.location ? ` (${offer.location})` : ''} —{' '}
                    <span className="font-mono tabular-nums">
                      {new Date(offer.createdAt).toLocaleDateString()}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-4 sm:shrink-0">
                  {offer.duplicateStatus && offer.duplicateStatus !== 'UNIQUE' && (
                    <RiskBadge
                      level="HIGH"
                      label={
                        offer.duplicateStatus === 'EXACT_FILE_MATCH'
                          ? 'Exact file match'
                          : 'Fingerprint match'
                      }
                    />
                  )}
                  <RiskScoreMeter score={score} level={offer.riskLevel} compact />
                  <RiskBadge level={offer.riskLevel} label={offer.verdict ?? offer.status} />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
