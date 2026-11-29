'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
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

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Fraud Reports</h1>
          <p className="mt-1 text-sm text-slate-600">
            Report suspicious offers or recruiters with verifiable evidence. Verified reports update the public blacklist.
          </p>
        </div>
        <div className="flex gap-3">
          <Link
            href="/blacklist"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Public Blacklist
          </Link>
          <Link
            href="/dashboard"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Dashboard
          </Link>
        </div>
      </div>

      {error && (
        <div className="mb-6 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mb-10 space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <h2 className="text-base font-semibold text-slate-900">Submit a Fraud Report</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="companyName" className="block text-sm font-medium text-slate-700">
              Company / Entity Name *
            </label>
            <input
              id="companyName"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="FakeTech Solutions"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="hrEmail" className="block text-sm font-medium text-slate-700">
              Recruiter / HR Email
            </label>
            <input
              id="hrEmail"
              type="email"
              value={hrEmail}
              onChange={(e) => setHrEmail(e.target.value)}
              placeholder="recruiter@example.com"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label htmlFor="reasonCategory" className="block text-sm font-medium text-slate-700">
              Category *
            </label>
            <select
              id="reasonCategory"
              value={reasonCategory}
              onChange={(e) => setReasonCategory(e.target.value as typeof reasonCategory)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="SECURITY_DEPOSIT_FEE">Security Deposit / Fee Request</option>
              <option value="FAKE_DOMAIN_IMPERSONATION">Fake Domain / Impersonation</option>
              <option value="FORGED_LETTER">Forged Offer Letter</option>
              <option value="OTHER">Other Fraud</option>
            </select>
          </div>
          <div>
            <label htmlFor="offerId" className="block text-sm font-medium text-slate-700">
              Related Offer ID (optional)
            </label>
            <input
              id="offerId"
              value={offerId}
              onChange={(e) => setOfferId(e.target.value)}
              placeholder="Auto-filled if reporting an offer"
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm"
            />
          </div>
        </div>

        <div>
          <label htmlFor="description" className="block text-sm font-medium text-slate-700">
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
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label htmlFor="evidenceSummary" className="block text-sm font-medium text-slate-700">
            Mandatory Evidence Summary *
          </label>
          <textarea
            id="evidenceSummary"
            required
            minLength={5}
            rows={2}
            value={evidenceSummary}
            onChange={(e) => setEvidenceSummary(e.target.value)}
            placeholder="Email headers, payment request message, domain WHOIS mismatch, or offer hash reference."
            className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 disabled:opacity-50"
        >
          {submitting ? 'Submitting Report...' : 'Submit Fraud Report'}
        </button>
      </form>

      <section>
        <h2 className="mb-4 text-lg font-semibold text-slate-900">My Submitted Reports</h2>
        {loading ? (
          <p className="text-sm text-slate-600">Loading reports...</p>
        ) : reports.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
            You have not submitted any fraud reports yet.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
            {reports.map((r) => (
              <div key={r.reportId} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-semibold text-slate-900">{r.companyName}</h3>
                    <p className="text-xs text-slate-500">
                      {r.reasonCategory} · {new Date(r.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusBadge(r.status)}`}>
                    {r.status}
                  </span>
                </div>
                <p className="mt-2 text-sm text-slate-700">{r.description}</p>
                <p className="mt-1 text-xs text-slate-500">Evidence: {r.evidenceSummary}</p>
                {r.adminNotes && (
                  <p className="mt-2 rounded bg-slate-50 px-3 py-1.5 text-xs text-slate-700">
                    Admin Notes: {r.adminNotes}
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
    <Suspense fallback={<div className="p-8 text-center text-sm text-slate-500">Loading...</div>}>
      <ReportsContent />
    </Suspense>
  );
}
