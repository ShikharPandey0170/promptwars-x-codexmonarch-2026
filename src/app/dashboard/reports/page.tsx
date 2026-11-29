'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getClientAuth } from '@/lib/firebase-client';

type FraudReportItem = {
  reportId: string;
  offerId: string | null;
  companyName: string;
  hrEmail: string | null;
  reasonCategory: string;
  description: string;
  evidenceSummary: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  adminNotes: string | null;
  createdAt: string;
};

function statusBadge(status: FraudReportItem['status']): string {
  if (status === 'APPROVED') return 'bg-red-50 text-red-800 ring-1 ring-red-200';
  if (status === 'REJECTED') return 'bg-slate-100 text-slate-700 ring-1 ring-slate-200';
  return 'bg-amber-50 text-amber-800 ring-1 ring-amber-200';
}

function ReportsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const prefillOfferId = searchParams.get('offerId') ?? '';

  const [user, setUser] = useState<User | null>(null);
  const [reports, setReports] = useState<FraudReportItem[]>([]);
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('ALL');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [offerId, setOfferId] = useState(prefillOfferId);
  const [companyName, setCompanyName] = useState('');
  const [hrEmail, setHrEmail] = useState('');
  const [reasonCategory, setReasonCategory] = useState<
    'SECURITY_DEPOSIT_FEE' | 'FAKE_DOMAIN_IMPERSONATION' | 'FORGED_LETTER' | 'OTHER'
  >('SECURITY_DEPOSIT_FEE');
  const [description, setDescription] = useState('');
  const [evidenceSummary, setEvidenceSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadReports = useCallback(async (u: User) => {
    const token = await u.getIdToken();
    const res = await fetch('/api/reports', {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Failed to load reports');
    setReports(data.reports ?? []);
  }, []);

  useEffect(() => {
    let generation = 0;
    const unsub = onAuthStateChanged(getClientAuth(), async (u) => {
      const currentGen = ++generation;
      if (!u) {
        router.replace('/');
        return;
      }

      setUser(u);
      setReports([]);
      setError(null);
      setLoading(true);

      try {
        await loadReports(u);
        if (prefillOfferId) {
          const token = await u.getIdToken();
          const offerRes = await fetch(`/api/offers/${prefillOfferId}`, {
            headers: { Authorization: `Bearer ${token}` },
          });
          if (offerRes.ok && currentGen === generation) {
            const offerData = await offerRes.json();
            if (offerData.offer?.company) setCompanyName(offerData.offer.company);
            if (offerData.offer?.hrEmail) setHrEmail(offerData.offer.hrEmail);
          }
        }
      } catch (err) {
        if (currentGen === generation) {
          setError(err instanceof Error ? err.message : 'Unable to load reports');
        }
      } finally {
        if (currentGen === generation) setLoading(false);
      }
    });

    return () => {
      generation++;
      unsub();
    };
  }, [router, prefillOfferId, loadReports]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setError(null);
    setSubmitting(true);

    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          offerId: offerId || null,
          companyName,
          hrEmail: hrEmail || null,
          reasonCategory,
          description,
          evidenceSummary,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to submit fraud report');

      setOfferId('');
      setCompanyName('');
      setHrEmail('');
      setDescription('');
      setEvidenceSummary('');
      await loadReports(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  }

  const visibleReports = filter === 'ALL' ? reports : reports.filter((r) => r.status === filter);

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-8 border-b border-slate-200 pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-[#0F172A]">Fraud Reports</h1>
        <p className="mt-1 text-sm text-slate-600">
          Submit evidence-backed reports against fake recruiters. Moderator-approved reports update the public blacklist.
        </p>
      </div>

      {error && (
        <div role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mb-10 space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-[#0F172A]">Submit a Fraud Report</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="companyName" className="block text-xs font-semibold text-slate-700">
              Company / Entity Name *
            </label>
            <input
              id="companyName"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="FakeTech Solutions"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3730A3] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="hrEmail" className="block text-xs font-semibold text-slate-700">
              Recruiter / HR Email
            </label>
            <input
              id="hrEmail"
              type="email"
              value={hrEmail}
              onChange={(e) => setHrEmail(e.target.value)}
              placeholder="recruiter@example.com"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3730A3] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="reasonCategory" className="block text-xs font-semibold text-slate-700">
              Category *
            </label>
            <select
              id="reasonCategory"
              value={reasonCategory}
              onChange={(e) => setReasonCategory(e.target.value as typeof reasonCategory)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3730A3] focus:outline-none"
            >
              <option value="SECURITY_DEPOSIT_FEE">Security Deposit / Fee Request</option>
              <option value="FAKE_DOMAIN_IMPERSONATION">Fake Domain / Impersonation</option>
              <option value="FORGED_LETTER">Forged Offer Letter</option>
              <option value="OTHER">Other Fraud</option>
            </select>
          </div>
          <div>
            <label htmlFor="offerId" className="block text-xs font-semibold text-slate-700">
              Related Offer ID (optional)
            </label>
            <input
              id="offerId"
              value={offerId}
              onChange={(e) => setOfferId(e.target.value)}
              placeholder="Auto-filled if reporting an offer"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-[#3730A3] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="description" className="block text-xs font-semibold text-slate-700">
            Incident Description *
          </label>
          <textarea
            id="description"
            required
            minLength={10}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what happened (e.g., asked for a refundable laptop deposit via UPI)."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3730A3] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="evidenceSummary" className="block text-xs font-semibold text-slate-700">
            Mandatory Evidence Summary *
          </label>
          <textarea
            id="evidenceSummary"
            required
            minLength={5}
            rows={2}
            value={evidenceSummary}
            onChange={(e) => setEvidenceSummary(e.target.value)}
            placeholder="Email headers, payment request message, domain mismatch, or offer SHA-256 reference."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3730A3] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-red-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-red-800 disabled:opacity-50"
        >
          {submitting ? 'Submitting Report...' : 'Submit Fraud Report'}
        </button>
      </form>

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-[#0F172A]">Submitted Reports</h2>
          <div className="flex rounded-lg border border-slate-200 bg-white p-1 text-xs font-semibold">
            {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`rounded-md px-2.5 py-1 transition ${
                  filter === tab ? 'bg-[#1E293B] text-white' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div key={n} className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white" />
            ))}
          </div>
        ) : visibleReports.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-600">
            No fraud reports match this filter.
          </div>
        ) : (
          <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            {visibleReports.map((r) => (
              <div key={r.reportId} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-[#0F172A]">{r.companyName}</h3>
                    <p className="font-mono text-xs text-slate-500">
                      {r.reasonCategory} · {new Date(r.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge(r.status)}`}>
                    {r.status}
                  </span>
                </div>
                <p className="mt-2.5 text-sm text-slate-700">{r.description}</p>
                <p className="mt-1.5 font-mono text-xs text-slate-500">Evidence: {r.evidenceSummary}</p>
                {r.adminNotes && (
                  <p className="mt-2.5 rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
                    <strong>Moderator Notes:</strong> {r.adminNotes}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-5xl p-10"><div className="h-40 animate-pulse rounded-xl bg-white" /></div>}>
      <ReportsContent />
    </Suspense>
  );
}
