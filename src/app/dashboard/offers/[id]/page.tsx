'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { onAuthStateChanged } from 'firebase/auth';
import { getClientAuth } from '@/lib/firebase-client';

type OfferDetail = {
  offerId: string;
  company: string;
  role: string;
  candidateName: string;
  location: string | null;
  hrName: string | null;
  hrEmail: string | null;
  fileName: string | null;
  fileHash: string | null;
  status: string;
  riskScore?: number;
  riskLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
  verdict?: string;
  riskReasons?: string[];
  duplicateStatus?: 'UNIQUE' | 'EXACT_FILE_MATCH' | 'FIELD_FINGERPRINT_MATCH';
  duplicateOfferIds?: string[];
  createdAt: string;
};

type Compensation = {
  ctc: number;
  currency: string;
  joiningDate: string | null;
};

function scoreBarColor(level?: string): string {
  if (level === 'HIGH') return 'bg-red-600';
  if (level === 'MEDIUM') return 'bg-amber-500';
  return 'bg-emerald-600';
}

function verdictPillColor(level?: string): string {
  if (level === 'HIGH') return 'bg-red-50 text-red-800 ring-1 ring-red-200';
  if (level === 'MEDIUM') return 'bg-amber-50 text-amber-800 ring-1 ring-amber-200';
  return 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200';
}

export default function OfferDetailPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const offerId = params.id;

  const [offer, setOffer] = useState<OfferDetail | null>(null);
  const [compensation, setCompensation] = useState<Compensation | null>(null);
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

      setOffer(null);
      setCompensation(null);
      setError(null);
      setLoading(true);

      try {
        const token = await user.getIdToken();
        const res = await fetch(`/api/offers/${offerId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to load offer');
        if (currentGen === generation) {
          setOffer(data.offer ?? null);
          setCompensation(data.compensation ?? null);
        }
      } catch (err) {
        if (currentGen === generation) {
          setError(err instanceof Error ? err.message : 'Unable to load offer');
        }
      } finally {
        if (currentGen === generation) setLoading(false);
      }
    });

    return () => {
      generation++;
      unsub();
    };
  }, [offerId, router]);

  if (loading) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-slate-600">
        Loading offer verification report...
      </main>
    );
  }

  if (error || !offer) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
          {error || 'Offer not found'}
        </div>
        <Link
          href="/dashboard/offers"
          className="mt-4 inline-block text-sm font-medium text-slate-700 underline underline-offset-4"
        >
          ← Back to My Offers
        </Link>
      </main>
    );
  }

  const score = offer.riskScore ?? 0;
  const dupCount = offer.duplicateOfferIds?.length ?? 0;

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <div className="mb-6 flex items-center justify-between">
        <Link
          href="/dashboard/offers"
          className="text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          ← Back to My Offers
        </Link>
        <span className="font-mono text-xs text-slate-500">ID: {offer.offerId}</span>
      </div>

      <header className="mb-8 border-b border-slate-200 pb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {offer.role} — {offer.company}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Candidate: {offer.candidateName}
              {offer.location ? ` · ${offer.location}` : ''}
            </p>
          </div>
          <span
            className={`rounded-full px-3 py-1 text-xs font-semibold ${verdictPillColor(offer.riskLevel)}`}
          >
            {offer.verdict ?? offer.status}
          </span>
        </div>
      </header>

      {offer.duplicateStatus && offer.duplicateStatus !== 'UNIQUE' && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-900"
        >
          <p className="font-semibold">
            Duplicate Alert:{' '}
            {offer.duplicateStatus === 'EXACT_FILE_MATCH'
              ? 'Exact file hash match detected'
              : 'Matching offer fingerprint detected'}
          </p>
          <p className="mt-1 text-rose-800">
            This offer matches {dupCount} existing submission{dupCount === 1 ? '' : 's'} in TrustOffer.
            Other submitters&apos; private details remain hidden.
          </p>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold text-slate-900">Risk Assessment</h2>
            <span className="text-2xl font-bold tabular-nums text-slate-900">
              {score}
              <span className="text-sm font-normal text-slate-500">/100</span>
            </span>
          </div>

          <div
            className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100"
            role="progressbar"
            aria-valuenow={score}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className={`h-full transition-all ${scoreBarColor(offer.riskLevel)}`}
              style={{ width: `${score}%` }}
            />
          </div>

          <h3 className="mt-5 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Signals &amp; Reasons
          </h3>
          <ul className="mt-2 space-y-2 text-sm text-slate-700">
            {(offer.riskReasons ?? ['No risk signals recorded.']).map((reason, idx) => (
              <li key={`${idx}-${reason.slice(0, 16)}`} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">Offer Metadata</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">HR Contact</dt>
                <dd className="text-right font-medium text-slate-900">{offer.hrName ?? '—'}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">HR Email</dt>
                <dd className="text-right font-medium text-slate-900">{offer.hrEmail ?? '—'}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Document</dt>
                <dd className="truncate text-right font-medium text-slate-900">{offer.fileName ?? 'Manual entry'}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">File SHA-256</dt>
                <dd className="font-mono text-xs text-slate-700">
                  {offer.fileHash ? `${offer.fileHash.slice(0, 16)}...` : '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-slate-500">Uploaded</dt>
                <dd className="text-right tabular-nums text-slate-700">
                  {new Date(offer.createdAt).toLocaleString()}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-slate-900">Private Compensation</h2>
            {compensation ? (
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Annual CTC</dt>
                  <dd className="font-semibold tabular-nums text-slate-900">
                    {compensation.currency} {compensation.ctc.toLocaleString()}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-500">Joining Date</dt>
                  <dd className="tabular-nums text-slate-900">{compensation.joiningDate ?? '—'}</dd>
                </div>
              </dl>
            ) : (
              <p className="mt-2 text-sm text-slate-500">
                Hidden. Only the offer owner, ADMIN, or viewers with active consent can view compensation.
              </p>
            )}
          </div>
        </section>
      </div>
    </main>
  );
}
