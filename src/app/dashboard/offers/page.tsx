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
  fileHash: string | null;
  redFlags?: string[];
  createdAt: string;
};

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
    <main className="mx-auto max-w-4xl px-4 py-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Offers</h1>
          <p className="text-sm text-slate-600">
            Compensation details are stored privately and hidden by default.
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href="/dashboard"
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            Dashboard
          </Link>
          <Link
            href="/dashboard/upload"
            className="rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            + Upload Offer
          </Link>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <p className="text-sm text-slate-500">Loading offers...</p>
      ) : offers.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm text-slate-600">No offers uploaded yet.</p>
          <Link
            href="/dashboard/upload"
            className="mt-3 inline-block rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white"
          >
            Upload Your First Offer
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          {offers.map((offer) => (
            <div key={offer.offerId} className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900">
                    {offer.role} — {offer.company}
                  </h2>
                  <p className="text-sm text-slate-600">
                    Candidate: {offer.candidateName}
                    {offer.location ? ` · ${offer.location}` : ''}
                  </p>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {offer.status}
                </span>
              </div>

              {offer.redFlags && offer.redFlags.length > 0 && (
                <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">
                  <strong>Red Flags ({offer.redFlags.length}):</strong> {offer.redFlags.join(' · ')}
                </div>
              )}

              <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                <span>Uploaded: {new Date(offer.createdAt).toLocaleString()}</span>
                {offer.fileHash && <span className="font-mono">SHA-256: {offer.fileHash.slice(0, 12)}...</span>}
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
