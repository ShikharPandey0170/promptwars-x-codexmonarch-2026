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
  createdAt: string;
};

function strokeColor(level?: string): string {
  if (level === 'HIGH') return '#DC2626';
  if (level === 'MEDIUM') return '#D97706';
  return '#059669';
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

function formatExpiryCountdown(expiresAt: string): string {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return 'Expired';
  const hours = Math.floor(diffMs / 3_600_000);
  if (hours < 24) return `${Math.max(1, hours)}h left`;
  return `${Math.ceil(hours / 24)}d left`;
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
      <main className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
        <div className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white" />
        <div className="grid gap-6 md:grid-cols-2">
          <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
          <div className="h-64 animate-pulse rounded-xl border border-slate-200 bg-white" />
        </div>
      </main>
    );
  }

  if (error || !offer) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12">
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6 text-sm text-red-800">
          {error || 'Offer not found'}
        </div>
        <Link
          href="/dashboard/offers"
          className="mt-4 inline-block text-sm font-semibold text-[#3730A3] underline underline-offset-4"
        >
          ← Back to My Offers
        </Link>
      </main>
    );
  }

  const score = offer.riskScore ?? 0;
  const dupCount = offer.duplicateOfferIds?.length ?? 0;
  const circumference = 2 * Math.PI * 36;
  const dashOffset = circumference - (score / 100) * circumference;

  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard/offers"
          className="text-sm font-semibold text-slate-600 hover:text-[#0F172A]"
        >
          ← Back to My Offers
        </Link>
        <div className="flex items-center gap-3">
          <Link
            href={`/dashboard/reports?offerId=${offer.offerId}`}
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 transition hover:bg-red-100"
          >
            Report Fraud
          </Link>
          <span className="font-mono text-xs text-slate-500">ID: {offer.offerId}</span>
        </div>
      </div>

      <header className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              {offer.role} — {offer.company}
            </h1>
            <p className="mt-1.5 text-sm text-slate-600">
              {offer.candidateName ? `Candidate: ${offer.candidateName}` : 'Public Verification Certificate'}
              {offer.location ? ` · ${offer.location}` : ''}
            </p>
          </div>
          <span
            className={`rounded-full px-3.5 py-1 text-xs font-semibold ${verdictPillColor(offer.riskLevel)}`}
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
            Duplicate Detection Alert:{' '}
            {offer.duplicateStatus === 'EXACT_FILE_MATCH'
              ? 'Exact SHA-256 file match detected'
              : 'Matching normalized offer fingerprint detected'}
          </p>
          <p className="mt-1 text-rose-800">
            Matches {dupCount > 0 ? dupCount : 'existing'} submission{dupCount === 1 ? '' : 's'} in
            TrustOffer. Other submitters&apos; private details remain isolated.
          </p>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <h2 className="text-base font-semibold text-[#0F172A]">Risk Score Breakdown</h2>

          <div className="mt-5 flex items-center gap-6">
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
              <svg className="h-24 w-24 -rotate-90" viewBox="0 0 88 88" aria-hidden="true">
                <circle cx="44" cy="44" r="36" fill="none" stroke="#E2E8F0" strokeWidth="8" />
                <circle
                  cx="44"
                  cy="44"
                  r="36"
                  fill="none"
                  stroke={strokeColor(offer.riskLevel)}
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                />
              </svg>
              <span className="absolute font-mono text-xl font-bold tabular-nums text-[#0F172A]">
                {score}
              </span>
            </div>
            <div className="text-xs leading-relaxed text-slate-600">
              <p className="font-semibold text-[#0F172A]">
                Risk Level: <span className="font-mono">{offer.riskLevel ?? 'LOW'}</span> ({score}/100)
              </p>
              <p className="mt-1">
                Computed from AI red-flag extraction, HR email domain checks, and verified blacklist
                entries.
              </p>
            </div>
          </div>

          <ul className="mt-5 space-y-2 text-sm text-slate-700">
            {(offer.riskReasons ?? ['No risk signals recorded.']).map((reason, idx) => (
              <li
                key={`${idx}-${reason.slice(0, 16)}`}
                className="rounded-lg border border-slate-100 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-800"
              >
                {reason}
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-semibold text-[#0F172A]">Verification Metadata</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              {isOwner && (
                <>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">HR Contact</dt>
                    <dd className="text-right font-medium text-[#0F172A]">{offer.hrName ?? '—'}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">HR Email</dt>
                    <dd className="text-right font-medium text-[#0F172A]">{offer.hrEmail ?? '—'}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Document</dt>
                    <dd className="truncate text-right font-medium text-[#0F172A]">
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
                <dt className="text-slate-500">Recorded</dt>
                <dd className="text-right font-mono text-xs tabular-nums text-slate-700">
                  {new Date(offer.createdAt).toLocaleString()}
                </dd>
              </div>
            </dl>
          </div>

          <div
            className={`rounded-xl border p-6 shadow-xs ${
              compensation
                ? 'border-emerald-200 bg-emerald-50/40'
                : 'border-slate-200 bg-slate-100/70'
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0F172A]">Private Compensation Vault</h2>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                  compensation
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-slate-200 text-slate-700'
                }`}
              >
                {compensation ? 'UNLOCKED' : 'LOCKED'}
              </span>
            </div>

            {compensation ? (
              <dl className="mt-4 space-y-2.5 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-600">Annual CTC</dt>
                  <dd className="font-mono text-lg font-bold tabular-nums text-[#0F172A]">
                    {compensation.currency} {compensation.ctc.toLocaleString()}
                  </dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-slate-600">Joining Date</dt>
                  <dd className="font-mono text-sm tabular-nums text-[#0F172A]">
                    {compensation.joiningDate ?? '—'}
                  </dd>
                </div>
              </dl>
            ) : (
              <p className="mt-3 text-xs leading-relaxed text-slate-600">
                Compensation is encrypted/isolated by default. Ask the candidate to grant consent
                for your verified email to unlock CTC and joining date.
              </p>
            )}
          </div>
        </section>
      </div>

      {isOwner && (
        <section className="mt-8 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-[#0F172A]">
                Share Compensation with Consent
              </h2>
              <p className="mt-0.5 text-sm text-slate-600">
                Grant a specific HR or verifier email temporary access and revoke anytime.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyLink}
              className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
            >
              {copied ? 'Copied Verification Link ✓' : 'Copy Verification Link'}
            </button>
          </div>

          {consentError && (
            <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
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
              className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-[#3730A3] focus:outline-none"
            />
            <label htmlFor="expiresInHours" className="sr-only">
              Expiry
            </label>
            <select
              id="expiresInHours"
              value={expiresInHours}
              onChange={(e) => setExpiresInHours(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#3730A3] focus:outline-none"
            >
              <option value="24">24 hours</option>
              <option value="72">3 days (72h)</option>
              <option value="168">7 days</option>
              <option value="720">30 days</option>
            </select>
            <button
              type="submit"
              disabled={granting}
              className="rounded-lg bg-[#3730A3] px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-900 disabled:opacity-50"
            >
              {granting ? 'Granting...' : 'Grant Access'}
            </button>
          </form>

          {grants.length > 0 && (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4">Recipient</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Remaining</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {grants.map((g) => {
                    const st = grantStatus(g);
                    return (
                      <tr key={g.grantId}>
                        <td className="py-3 pr-4 font-medium text-[#0F172A]">{g.recipientEmail}</td>
                        <td className="py-3 pr-4">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              st === 'Active'
                                ? 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {st}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs tabular-nums text-slate-600">
                          {st === 'Active' ? formatExpiryCountdown(g.expiresAt) : '—'}
                        </td>
                        <td className="py-3 text-right">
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
          <h2 className="text-base font-semibold text-[#0F172A]">Offer Audit Timeline</h2>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {auditLogs.map((log) => (
              <li key={log.logId} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="font-mono text-xs font-semibold text-[#0F172A]">{log.action}</span>
                <span className="font-mono text-xs tabular-nums text-slate-500">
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
