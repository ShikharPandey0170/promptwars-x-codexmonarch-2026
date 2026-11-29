'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged } from 'firebase/auth';
import { getClientAuth } from '@/lib/firebase-client';

type OfferItem = {
  offerId: string;
  company: string;
  role: string;
  candidateName: string;
  location: string | null;
  status: string;
  riskScore?: number;
  riskLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
  verdict?: string;
  duplicateStatus?: 'UNIQUE' | 'EXACT_FILE_MATCH' | 'FIELD_FINGERPRINT_MATCH';
  createdAt: string;
};

type OfferFilter = 'ALL' | 'GENUINE' | 'FLAGGED' | 'DUPLICATES';

function verdictClasses(level?: string): string {
  if (level === 'HIGH') return 'border-[#9E2A2B]/30 bg-[#9E2A2B]/10 text-[#9E2A2B]';
  if (level === 'MEDIUM') return 'border-[#B45309]/30 bg-[#B45309]/10 text-[#B45309]';
  return 'border-[#16423C]/30 bg-[#16423C]/10 text-[#16423C]';
}

function accentBorderClass(level?: string): string {
  if (level === 'HIGH') return 'border-l-4 border-l-[#9E2A2B]';
  if (level === 'MEDIUM') return 'border-l-4 border-l-[#B45309]';
  return 'border-l-4 border-l-[#16423C]';
}

function barColorClass(level?: string): string {
  if (level === 'HIGH') return 'bg-[#9E2A2B]';
  if (level === 'MEDIUM') return 'bg-[#B45309]';
  return 'bg-[#16423C]';
}

export default function MyOffersPage() {
  const router = useRouter();
  const [offers, setOffers] = useState<OfferItem[]>([]);
  const [filter, setFilter] = useState<OfferFilter>('ALL');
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

      setOffers([]);
      setError(null);
      setLoading(true);

      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/offers', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to load offers');
        if (currentGen === generation) setOffers(data.offers ?? []);
      } catch (err) {
        if (currentGen === generation) {
          setError(err instanceof Error ? err.message : 'Unable to load offers');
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

  const counts = {
    ALL: offers.length,
    GENUINE: offers.filter((o) => o.riskLevel === 'LOW').length,
    FLAGGED: offers.filter((o) => o.riskLevel === 'MEDIUM' || o.riskLevel === 'HIGH').length,
    DUPLICATES: offers.filter((o) => o.duplicateStatus && o.duplicateStatus !== 'UNIQUE').length,
  };

  const visibleOffers = offers.filter((o) => {
    if (filter === 'GENUINE') return o.riskLevel === 'LOW';
    if (filter === 'FLAGGED') return o.riskLevel === 'MEDIUM' || o.riskLevel === 'HIGH';
    if (filter === 'DUPLICATES') return Boolean(o.duplicateStatus && o.duplicateStatus !== 'UNIQUE');
    return true;
  });

  const tabs: { key: OfferFilter; label: string }[] = [
    { key: 'ALL', label: 'All offers' },
    { key: 'GENUINE', label: 'Likely genuine' },
    { key: 'FLAGGED', label: 'Flagged / high risk' },
    { key: 'DUPLICATES', label: 'Duplicates' },
  ];

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E2D9] pb-5">
        <div>
          <h1 className="font-serif text-3xl font-semibold tracking-[-0.02em] text-[#14171A]">
            Offer ledger
          </h1>
          <p className="mt-1 text-sm text-[#4A5056]">
            Risk-scored offer records. Compensation remains sealed unless you grant consent.
          </p>
        </div>
        <Link
          href="/dashboard/upload"
          className="rounded bg-[#1B365D] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#142947]"
        >
          Upload offer letter
        </Link>
      </div>

      <div className="mb-6 flex flex-wrap gap-1.5">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            type="button"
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
              {counts[tab.key]}
            </span>
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" className="mb-6 rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-4 py-3 text-sm text-[#9E2A2B]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-20 animate-pulse rounded-md border border-[#E5E2D9] bg-white" />
          ))}
        </div>
      ) : visibleOffers.length === 0 ? (
        <div className="rounded-md border border-dashed border-[#D4CFC4] bg-white p-12 text-center">
          <p className="font-serif text-lg font-semibold text-[#14171A]">
            {offers.length === 0 ? 'No offers uploaded yet' : 'No offers match this filter'}
          </p>
          <p className="mt-1 text-sm text-[#4A5056]">
            {offers.length === 0
              ? 'Upload a PDF or image to run your first AI extraction and risk check.'
              : 'Select another filter tab above or upload a new offer letter.'}
          </p>
        </div>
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
                    <span className="rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-2.5 py-0.5 text-xs font-medium text-[#9E2A2B]">
                      {offer.duplicateStatus === 'EXACT_FILE_MATCH'
                        ? 'Exact file match'
                        : 'Fingerprint match'}
                    </span>
                  )}

                  <div className="w-36">
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-[#4A5056]">
                      <span>Risk</span>
                      <span>{score}/100</span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#F7F6F2]">
                      <div
                        className={`h-full ${barColorClass(offer.riskLevel)}`}
                        style={{ width: `${score}%` }}
                      />
                    </div>
                  </div>

                  <span
                    className={`rounded border px-2.5 py-1 font-mono text-xs font-medium ${verdictClasses(offer.riskLevel)}`}
                  >
                    {offer.verdict ?? offer.status}
                  </span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
