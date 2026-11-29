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

function verdictClasses(level?: string): string {
  if (level === 'HIGH') return 'border-[#9E2A2B]/30 bg-[#9E2A2B]/10 text-[#9E2A2B]';
  if (level === 'MEDIUM') return 'border-[#B45309]/30 bg-[#B45309]/10 text-[#B45309]';
  return 'border-[#16423C]/30 bg-[#16423C]/10 text-[#16423C]';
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
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E2D9] pb-5">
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

      {error && (
        <div role="alert" className="mb-6 rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-4 py-3 text-sm text-[#9E2A2B]">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-16 animate-pulse rounded-md border border-[#E5E2D9] bg-white" />
          ))}
        </div>
      ) : offers.length === 0 ? (
        <div className="rounded-md border border-dashed border-[#D4CFC4] bg-white p-12 text-center">
          <p className="font-serif text-lg font-semibold text-[#14171A]">No offers uploaded yet</p>
          <p className="mt-1 text-sm text-[#4A5056]">
            Upload a PDF or image to run your first AI extraction and risk check.
          </p>
          <Link
            href="/dashboard/upload"
            className="mt-4 inline-block rounded bg-[#1B365D] px-4 py-2 text-sm font-medium text-white"
          >
            Upload offer letter
          </Link>
        </div>
      ) : (
        <div className="overflow-x-auto rounded-md border border-[#E5E2D9] bg-white">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E5E2D9] bg-[#F7F6F2] text-xs font-medium text-[#4A5056]">
              <tr>
                <th className="px-5 py-3">Role and company</th>
                <th className="px-5 py-3">Candidate</th>
                <th className="px-5 py-3">Risk score</th>
                <th className="px-5 py-3">Duplicate check</th>
                <th className="px-5 py-3">Recorded</th>
                <th className="px-5 py-3 text-right">Certificate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E5E2D9]">
              {offers.map((offer) => {
                const score = offer.riskScore ?? 0;
                return (
                  <tr key={offer.offerId} className="transition hover:bg-[#F7F6F2]/60">
                    <td className="px-5 py-4">
                      <p className="font-medium text-[#14171A]">{offer.role}</p>
                      <p className="text-xs text-[#4A5056]">
                        {offer.company}
                        {offer.location ? `, ${offer.location}` : ''}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-xs text-[#14171A]">{offer.candidateName}</td>
                    <td className="px-5 py-4">
                      <span
                        className={`inline-block rounded border px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums ${verdictClasses(offer.riskLevel)}`}
                      >
                        {offer.verdict ?? offer.status} ({score}/100)
                      </span>
                    </td>
                    <td className="px-5 py-4 text-xs">
                      {offer.duplicateStatus && offer.duplicateStatus !== 'UNIQUE' ? (
                        <span className="rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-2 py-0.5 font-medium text-[#9E2A2B]">
                          {offer.duplicateStatus === 'EXACT_FILE_MATCH'
                            ? 'Exact file match'
                            : 'Fingerprint match'}
                        </span>
                      ) : (
                        <span className="text-[#4A5056]">Unique</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 font-mono text-xs tabular-nums text-[#4A5056]">
                      {new Date(offer.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        href={`/dashboard/offers/${offer.offerId}`}
                        className="text-xs font-semibold text-[#1B365D] underline underline-offset-4"
                      >
                        Inspect
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
