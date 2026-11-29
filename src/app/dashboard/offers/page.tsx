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
  fileHash: string | null;
  createdAt: string;
};

function verdictBadgeClasses(level?: string): string {
  if (level === 'HIGH') return 'bg-red-50 text-red-800 ring-1 ring-red-200';
  if (level === 'MEDIUM') return 'bg-amber-50 text-amber-800 ring-1 ring-amber-200';
  return 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200';
}

function meterColor(level?: string): string {
  if (level === 'HIGH') return 'bg-red-600';
  if (level === 'MEDIUM') return 'bg-amber-500';
  return 'bg-emerald-600';
}

export default function MyOffersPage() {
  const router = useRouter();
  const [offers, setOffers] = useState<OfferItem[]>([]);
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

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">My Offers</h1>
          <p className="mt-1 text-sm text-slate-600">
            Risk-scored offer certificates. Private compensation stays hidden unless you grant consent.
          </p>
        </div>
        <Link
          href="/dashboard/upload"
          className="rounded-lg bg-[#3730A3] px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-900"
        >
          + Upload Offer
        </Link>
      </div>

      {error && (
        <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-20 animate-pulse rounded-xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : offers.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <p className="text-base font-semibold text-[#0F172A]">No offers uploaded yet</p>
          <p className="mt-1.5 text-sm text-slate-600">
            Upload an offer PDF or image to run Gemini extraction, risk scoring, and duplicate checks.
          </p>
          <Link
            href="/dashboard/upload"
            className="mt-5 inline-block rounded-lg bg-[#3730A3] px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-900"
          >
            Upload Your First Offer
          </Link>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          {offers.map((offer) => {
            const score = offer.riskScore ?? 0;
            return (
              <Link
                key={offer.offerId}
                href={`/dashboard/offers/${offer.offerId}`}
                className="flex flex-col gap-4 px-5 py-4 transition hover:bg-slate-50/90 focus:bg-slate-50 focus:outline-none sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-base font-semibold text-[#0F172A]">{offer.role}</h2>
                    <span className="text-sm font-medium text-slate-500">at {offer.company}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    {offer.candidateName}
                    {offer.location ? ` · ${offer.location}` : ''} ·{' '}
                    <span className="font-mono tabular-nums">
                      {new Date(offer.createdAt).toLocaleDateString()}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3 sm:shrink-0">
                  {offer.duplicateStatus && offer.duplicateStatus !== 'UNIQUE' && (
                    <span className="rounded-full bg-rose-50 px-2.5 py-1 text-xs font-semibold text-rose-800 ring-1 ring-rose-200">
                      {offer.duplicateStatus === 'EXACT_FILE_MATCH'
                        ? 'Exact Duplicate'
                        : 'Near Duplicate'}
                    </span>
                  )}

                  <div className="flex items-center gap-2">
                    <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 sm:block">
                      <div
                        className={`h-full ${meterColor(offer.riskLevel)}`}
                        style={{ width: `${score}%` }}
                      />
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 font-mono text-xs font-semibold tabular-nums ${verdictBadgeClasses(offer.riskLevel)}`}
                    >
                      {offer.verdict ?? offer.status} · {score}/100
                    </span>
                  </div>

                  <span className="text-xs font-semibold text-[#3730A3]">Open →</span>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </main>
  );
}
