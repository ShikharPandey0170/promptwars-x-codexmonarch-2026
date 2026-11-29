'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { EmptyState } from '@/components/EmptyState';
import { LoadingSkeleton } from '@/components/LoadingSkeleton';
import { PageHeader } from '@/components/PageHeader';
import { RiskBadge } from '@/components/RiskBadge';
import { ToastNotification } from '@/components/ToastNotification';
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

const CATEGORY_LABELS: Record<string, string> = {
  SECURITY_DEPOSIT_FEE: 'Security deposit / fee request',
  FAKE_DOMAIN_IMPERSONATION: 'Fake domain impersonation',
  FORGED_LETTER: 'Forged offer letter',
  OTHER: 'Other fraud',
};

function statusBadge(status: FraudReportItem['status']): string {
  if (status === 'APPROVED') return 'border-[#9E2A2B]/30 bg-[#9E2A2B]/10 text-[#9E2A2B]';
  if (status === 'REJECTED') return 'border-[#E5E2D9] bg-[#F7F6F2] text-[#4A5056]';
  return 'border-[#B45309]/30 bg-[#B45309]/10 text-[#B45309]';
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
  const [toast, setToast] = useState<string | null>(null);

  const loadReports = useCallback(async (u: User, signal?: AbortSignal) => {
    const token = await u.getIdToken();
    const res = await fetch('/api/reports', {
      headers: { Authorization: `Bearer ${token}` },
      signal,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || 'Failed to load reports');
    setReports(data.reports ?? []);
  }, []);

  useEffect(() => {
    let generation = 0;
    let controller: AbortController | null = null;
    const unsub = onAuthStateChanged(getClientAuth(), async (u) => {
      controller?.abort();
      const currentGen = ++generation;
      if (!u) {
        router.replace('/');
        return;
      }

      controller = new AbortController();
      const { signal } = controller;
      setUser(u);
      setReports([]);
      setError(null);
      setLoading(true);

      try {
        const token = await u.getIdToken();
        if (signal.aborted) return;

        // Run reports list and optional prefill offer lookup in parallel; offer failure must not discard reports.
        const [reportsRes, offerRes] = await Promise.all([
          fetch('/api/reports', {
            headers: { Authorization: `Bearer ${token}` },
            signal,
          }),
          prefillOfferId
            ? fetch(`/api/offers/${prefillOfferId}`, {
                headers: { Authorization: `Bearer ${token}` },
                signal,
              }).catch(() => null)
            : Promise.resolve(null),
        ]);

        const reportsData = await reportsRes.json().catch(() => ({}));
        if (!reportsRes.ok) throw new Error(reportsData.error || 'Failed to load reports');
        if (currentGen !== generation || signal.aborted) return;

        setReports(reportsData.reports ?? []);
        if (offerRes?.ok) {
          const offerData = await offerRes.json().catch(() => ({}));
          if (currentGen === generation && !signal.aborted) {
            if (offerData.offer?.company) setCompanyName(offerData.offer.company);
            if (offerData.offer?.hrEmail) setHrEmail(offerData.offer.hrEmail);
          }
        }
      } catch (err) {
        if (currentGen === generation && !signal.aborted) {
          setError(err instanceof Error ? err.message : 'Unable to load reports');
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
      setToast('Fraud report submitted for moderator review.');
      await loadReports(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Submission failed');
    } finally {
      setSubmitting(false);
    }
  }

  const visibleReports = filter === 'ALL' ? reports : reports.filter((r) => r.status === filter);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <ToastNotification message={toast} onDismiss={() => setToast(null)} />
      <PageHeader
        title="Fraud reports"
        description="Submit evidence-backed reports against fake recruiters. Moderators verify evidence before any entity enters the public blacklist."
      />

      {error && (
        <div role="alert" className="mb-6 rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-4 py-3 text-sm text-[#9E2A2B]">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="mb-10 space-y-4 rounded-md border border-[#E5E2D9] bg-white p-6">
        <h2 className="font-serif text-lg font-semibold text-[#14171A]">Submit a fraud report</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="companyName" className="block text-xs font-medium text-[#14171A]">
              Company or entity name *
            </label>
            <input
              id="companyName"
              required
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Apex Global Solutions"
              className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="hrEmail" className="block text-xs font-medium text-[#14171A]">
              Recruiter or HR email
            </label>
            <input
              id="hrEmail"
              type="email"
              value={hrEmail}
              onChange={(e) => setHrEmail(e.target.value)}
              placeholder="recruiter@example.com"
              className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="reasonCategory" className="block text-xs font-medium text-[#14171A]">
              Category *
            </label>
            <select
              id="reasonCategory"
              value={reasonCategory}
              onChange={(e) => setReasonCategory(e.target.value as typeof reasonCategory)}
              className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
            >
              <option value="SECURITY_DEPOSIT_FEE">Security deposit or fee request</option>
              <option value="FAKE_DOMAIN_IMPERSONATION">Fake domain impersonation</option>
              <option value="FORGED_LETTER">Forged offer letter</option>
              <option value="OTHER">Other fraud</option>
            </select>
          </div>
          <div>
            <label htmlFor="offerId" className="block text-xs font-medium text-[#14171A]">
              Related offer ID (optional)
            </label>
            <input
              id="offerId"
              value={offerId}
              onChange={(e) => setOfferId(e.target.value)}
              placeholder="Auto-filled when reporting an offer"
              className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 font-mono text-sm focus:border-[#1B365D] focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label htmlFor="description" className="block text-xs font-medium text-[#14171A]">
            Incident description *
          </label>
          <textarea
            id="description"
            required
            minLength={10}
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe what happened (for example, asked for a refundable laptop deposit via UPI)."
            className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="evidenceSummary" className="block text-xs font-medium text-[#14171A]">
            Mandatory evidence summary *
          </label>
          <textarea
            id="evidenceSummary"
            required
            minLength={5}
            rows={2}
            value={evidenceSummary}
            onChange={(e) => setEvidenceSummary(e.target.value)}
            placeholder="Email headers, payment request message, domain mismatch, or offer SHA-256 reference."
            className="mt-1 w-full rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="rounded bg-[#9E2A2B] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-[#7F2122] disabled:opacity-50"
        >
          {submitting ? 'Submitting report...' : 'Submit fraud report'}
        </button>
      </form>

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-serif text-xl font-semibold text-[#14171A]">Submitted reports</h2>
          <div className="flex flex-wrap gap-1.5">
            {(['ALL', 'PENDING', 'APPROVED', 'REJECTED'] as const).map((tab) => {
              const count =
                tab === 'ALL' ? reports.length : reports.filter((r) => r.status === tab).length;
              return (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilter(tab)}
                  className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs font-medium transition ${
                    filter === tab
                      ? 'border-[#1B365D] bg-[#1B365D] text-white'
                      : 'border-[#E5E2D9] bg-white text-[#4A5056] hover:border-[#1B365D] hover:text-[#14171A]'
                  }`}
                >
                  <span>{tab === 'ALL' ? 'All' : tab.charAt(0) + tab.slice(1).toLowerCase()}</span>
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] tabular-nums ${
                      filter === tab ? 'bg-white/20 text-white' : 'bg-[#F7F6F2] text-[#14171A]'
                    }`}
                  >
                    {loading ? '—' : count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="space-y-3">
            {[1, 2].map((n) => (
              <div key={n} className="h-24 animate-pulse rounded-md border border-[#E5E2D9] bg-white" />
            ))}
          </div>
        ) : visibleReports.length === 0 ? (
          <div className="rounded-md border border-dashed border-[#D4CFC4] bg-white p-10 text-center text-sm text-[#4A5056]">
            No fraud reports match this filter.
          </div>
        ) : (
          <div className="divide-y divide-[#E5E2D9] rounded-md border border-[#E5E2D9] bg-white">
            {visibleReports.map((r) => (
              <div key={r.reportId} className="p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-medium text-[#14171A]">{r.companyName}</h3>
                    <p className="text-xs text-[#4A5056]">
                      {CATEGORY_LABELS[r.reasonCategory] ?? r.reasonCategory} ({new Date(r.createdAt).toLocaleString()})
                    </p>
                  </div>
                  <span className={`rounded border px-2.5 py-0.5 text-xs font-medium ${statusBadge(r.status)}`}>
                    {r.status}
                  </span>
                </div>
                <p className="mt-2.5 text-sm text-[#14171A]">{r.description}</p>
                <p className="mt-1.5 font-mono text-xs text-[#4A5056]">Evidence: {r.evidenceSummary}</p>
                {r.adminNotes && (
                  <p className="mt-2.5 rounded border border-[#E5E2D9] bg-[#F7F6F2] px-3 py-2 text-xs text-[#14171A]">
                    Moderator notes: {r.adminNotes}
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
    <Suspense fallback={<div className="mx-auto max-w-5xl p-10"><div className="h-40 animate-pulse rounded-md bg-white" /></div>}>
      <ReportsContent />
    </Suspense>
  );
}
