'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { getClientAuth } from '@/lib/firebase-client';

type OfferDetail = {
  offerId: string;
  company: string;
  role: string;
  candidateName?: string;
  location: string | null;
  hrName?: string | null;
  hrEmail?: string | null;
  fileName?: string | null;
  fileHash?: string | null;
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

type ConsentGrant = {
  grantId: string;
  recipientEmail: string;
  expiresAt: string;
  revokedAt: string | null;
  createdAt: string;
};

type AuditEvent = {
  logId: string;
  action: string;
  actorRole?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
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

function grantStatus(grant: ConsentGrant): 'Revoked' | 'Expired' | 'Active' {
  if (grant.revokedAt) return 'Revoked';
  if (new Date(grant.expiresAt).getTime() <= Date.now()) return 'Expired';
  return 'Active';
}

export default function OfferDetailPage() {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const offerId = params.id;

  const [user, setUser] = useState<User | null>(null);
  const [offer, setOffer] = useState<OfferDetail | null>(null);
  const [compensation, setCompensation] = useState<Compensation | null>(null);
  const [isOwner, setIsOwner] = useState(false);
  const [grants, setGrants] = useState<ConsentGrant[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [recipientEmail, setRecipientEmail] = useState('');
  const [expiresInHours, setExpiresInHours] = useState('72');
  const [granting, setGranting] = useState(false);
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const loadGrants = useCallback(
    async (currentUser: User) => {
      const token = await currentUser.getIdToken();
      const res = await fetch(`/api/offers/${offerId}/consent`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setGrants(data.grants ?? []);
      }
    },
    [offerId],
  );

  useEffect(() => {
    let generation = 0;
    const unsub = onAuthStateChanged(getClientAuth(), async (u) => {
      const currentGen = ++generation;
      if (!u) {
        router.replace('/');
        return;
      }

      setUser(u);
      setOffer(null);
      setCompensation(null);
      setGrants([]);
      setAuditLogs([]);
      setError(null);
      setLoading(true);

      try {
        const token = await u.getIdToken();
        const res = await fetch(`/api/offers/${offerId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to load offer');
        if (currentGen !== generation) return;

        setOffer(data.offer ?? null);
        setCompensation(data.compensation ?? null);
        setIsOwner(Boolean(data.isOwner));
        setAuditLogs(data.auditLogs ?? []);

        if (data.isOwner) {
          await loadGrants(u);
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
  }, [offerId, router, loadGrants]);

  async function handleGrant(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setConsentError(null);
    setGranting(true);

    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/offers/${offerId}/consent`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          recipientEmail,
          expiresInHours: Number(expiresInHours),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to grant consent');

      setRecipientEmail('');
      await loadGrants(user);
    } catch (err) {
      setConsentError(err instanceof Error ? err.message : 'Unable to grant consent');
    } finally {
      setGranting(false);
    }
  }

  async function handleRevoke(grantId: string) {
    if (!user) return;
    setConsentError(null);
    setRevokingId(grantId);

    try {
      const token = await user.getIdToken();
      const res = await fetch(`/api/offers/${offerId}/consent/${grantId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Failed to revoke consent');
      await loadGrants(user);
    } catch (err) {
      setConsentError(err instanceof Error ? err.message : 'Unable to revoke consent');
    } finally {
      setRevokingId(null);
    }
  }

  async function handleCopyLink() {
    await navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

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
        <div className="flex items-center gap-3">
          <Link
            href={`/dashboard/reports?offerId=${offer.offerId}`}
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
          >
            Report Fraud
          </Link>
          <span className="font-mono text-xs text-slate-500">ID: {offer.offerId}</span>
        </div>
      </div>

      <header className="mb-8 border-b border-slate-200 pb-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {offer.role} — {offer.company}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {offer.candidateName ? `Candidate: ${offer.candidateName}` : 'Verified Offer Summary'}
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
            This offer matches {dupCount > 0 ? dupCount : 'existing'} submission
            {dupCount === 1 ? '' : 's'} in TrustOffer. Other submitters&apos; private details remain hidden.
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
              {isOwner && (
                <>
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
                    <dd className="truncate text-right font-medium text-slate-900">
                      {offer.fileName ?? 'Manual entry'}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">File SHA-256</dt>
                    <dd className="font-mono text-xs text-slate-700">
                      {offer.fileHash ? `${offer.fileHash.slice(0, 16)}...` : '—'}
                    </dd>
                  </div>
                </>
              )}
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
              <p className="mt-2 text-sm text-slate-600">
                Locked. Ask the candidate to grant consent for your verified account email to view compensation.
              </p>
            )}
          </div>
        </section>
      </div>

      {isOwner && (
        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Share Compensation with Consent
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Grant a specific HR or verifier email temporary access to your private compensation.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyLink}
              className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {copied ? 'Copied Link' : 'Copy Verification Link'}
            </button>
          </div>

          {consentError && (
            <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
              {consentError}
            </div>
          )}

          <form onSubmit={handleGrant} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <label htmlFor="recipientEmail" className="sr-only">
              Recipient Email
            </label>
            <input
              id="recipientEmail"
              type="email"
              required
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="hr@company.com"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
            <label htmlFor="expiresInHours" className="sr-only">
              Expiry
            </label>
            <select
              id="expiresInHours"
              value={expiresInHours}
              onChange={(e) => setExpiresInHours(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            >
              <option value="24">24 hours</option>
              <option value="72">3 days (72h)</option>
              <option value="168">7 days</option>
              <option value="720">30 days</option>
            </select>
            <button
              type="submit"
              disabled={granting}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {granting ? 'Granting...' : 'Grant Access'}
            </button>
          </form>

          {grants.length > 0 && (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs font-semibold uppercase text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Recipient</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Expires</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {grants.map((g) => {
                    const st = grantStatus(g);
                    return (
                      <tr key={g.grantId}>
                        <td className="py-2.5 pr-4 font-medium text-slate-900">{g.recipientEmail}</td>
                        <td className="py-2.5 pr-4">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                              st === 'Active'
                                ? 'bg-emerald-50 text-emerald-800'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {st}
                          </span>
                        </td>
                        <td className="py-2.5 pr-4 tabular-nums text-slate-600">
                          {new Date(g.expiresAt).toLocaleString()}
                        </td>
                        <td className="py-2.5 text-right">
                          {st === 'Active' ? (
                            <button
                              type="button"
                              disabled={revokingId === g.grantId}
                              onClick={() => handleRevoke(g.grantId)}
                              className="text-xs font-semibold text-red-700 hover:underline disabled:opacity-50"
                            >
                              {revokingId === g.grantId ? 'Revoking...' : 'Revoke'}
                            </button>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {isOwner && auditLogs.length > 0 && (
        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-slate-900">Offer Activity Timeline</h2>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {auditLogs.map((log) => (
              <li key={log.logId} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="font-mono text-xs font-semibold text-slate-800">{log.action}</span>
                <span className="tabular-nums text-xs text-slate-500">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </main>
  );
}
