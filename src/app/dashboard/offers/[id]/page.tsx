'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { LoadingSkeleton } from '@/components/LoadingSkeleton';
import { RiskBadge } from '@/components/RiskBadge';
import { RiskScoreMeter } from '@/components/RiskScoreMeter';
import { ToastNotification } from '@/components/ToastNotification';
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
  fingerprint?: string | null;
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

function sealClasses(level?: string): string {
  if (level === 'HIGH') return 'border-[#9E2A2B] text-[#9E2A2B] bg-[#9E2A2B]/5';
  if (level === 'MEDIUM') return 'border-[#B45309] text-[#B45309] bg-[#B45309]/5';
  return 'border-[#16423C] text-[#16423C] bg-[#16423C]/5';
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
  if (hours < 24) return `${Math.max(1, hours)}h remaining`;
  return `${Math.ceil(hours / 24)}d remaining`;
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
  const [toast, setToast] = useState<string | null>(null);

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
      setToast('Consent grant created and logged to audit trail.');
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
      setToast('Consent revoked immediately.');
      await loadGrants(user);
    } catch (err) {
      setConsentError(err instanceof Error ? err.message : 'Unable to revoke consent');
    } finally {
      setRevokingId(null);
    }
  }

  async function handleCopyLink() {
    await navigator.clipboard.writeText(window.location.href);
    setToast('Verification certificate link copied to clipboard.');
  }

  if (loading) {
    return (
      <main className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
        <LoadingSkeleton rows={4} />
      </main>
    );
  }

  if (error || !offer) {
    return (
      <main className="mx-auto max-w-xl px-4 py-12">
        <div role="alert" className="rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 p-6 text-sm text-[#9E2A2B]">
          {error || 'Offer not found'}
        </div>
        <Link
          href="/dashboard/offers"
          className="mt-4 inline-block text-sm font-medium text-[#1B365D] underline underline-offset-4"
        >
          Back to offer ledger
        </Link>
      </main>
    );
  }

  const score = offer.riskScore ?? 0;
  const dupCount = offer.duplicateOfferIds?.length ?? 0;
  const isBlacklistMatch = (offer.riskReasons ?? []).some((r) =>
    r.toLowerCase().includes('blacklist'),
  );

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <ToastNotification message={toast} onDismiss={() => setToast(null)} />

      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 text-xs print:hidden">
        <Link href="/dashboard/offers" className="font-medium text-[#1B365D] underline underline-offset-4">
          Back to offer ledger
        </Link>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded border border-[#D4CFC4] bg-white px-3 py-1.5 font-medium text-[#14171A] hover:border-[#1B365D]"
          >
            Print / Save certificate PDF
          </button>
          <Link
            href={`/dashboard/reports?offerId=${offer.offerId}`}
            className="rounded border border-[#9E2A2B]/40 bg-[#9E2A2B]/5 px-3 py-1.5 font-medium text-[#9E2A2B] hover:bg-[#9E2A2B]/10"
          >
            Report fraud
          </Link>
          <span className="font-mono text-[#4A5056]">Record {offer.offerId}</span>
        </div>
      </div>

      {/* Signature Digital Verification Certificate */}
      <article className="rounded-md border-2 border-[#1B365D]/30 bg-white p-6 ring-1 ring-[#E5E2D9] ring-offset-4 ring-offset-[#F7F6F2] sm:p-8">
        <header className="flex flex-wrap items-start justify-between gap-6 border-b-2 border-[#14171A] pb-6">
          <div>
            <p className="text-xs font-medium text-[#4A5056]">Digital verification certificate</p>
            <h1 className="mt-1 font-serif text-3xl font-semibold tracking-[-0.02em] text-[#14171A]">
              {offer.role}, {offer.company}
            </h1>
            <p className="mt-1.5 text-sm text-[#4A5056]">
              {offer.candidateName ? `Candidate: ${offer.candidateName}` : 'Public verification record'}
              {offer.location ? ` (${offer.location})` : ''}
            </p>
          </div>

          <div className="flex flex-col items-end gap-2">
            <div
              className={`flex flex-col items-center justify-center rounded border-2 px-4 py-2 text-center ${sealClasses(offer.riskLevel)}`}
            >
              <span className="font-mono text-xs font-semibold uppercase tracking-wide">
                {offer.verdict ?? offer.status}
              </span>
              <span className="mt-0.5 font-mono text-xl font-bold tabular-nums">{score}/100</span>
            </div>
            <RiskScoreMeter score={score} level={offer.riskLevel} />
          </div>
        </header>

        {/* Three Distinct Verification Pillars */}
        <section className="mt-6 grid gap-4 border-b border-[#E5E2D9] pb-6 sm:grid-cols-3">
          <div className="rounded border border-[#E5E2D9] bg-[#F7F6F2] p-4">
            <p className="text-xs font-medium text-[#4A5056]">AI risk assessment</p>
            <div className="mt-2">
              <RiskBadge level={offer.riskLevel} label={`${offer.riskLevel ?? 'LOW'} (${score}/100)`} />
            </div>
            <p className="mt-2 text-xs text-[#4A5056]">
              Automated check of document red flags and HR domain alignment.
            </p>
          </div>

          <div className="rounded border border-[#E5E2D9] bg-[#F7F6F2] p-4">
            <p className="text-xs font-medium text-[#4A5056]">Duplicate detection</p>
            <div className="mt-2">
              <RiskBadge
                level={offer.duplicateStatus && offer.duplicateStatus !== 'UNIQUE' ? 'HIGH' : 'LOW'}
                label={
                  offer.duplicateStatus === 'EXACT_FILE_MATCH'
                    ? `Exact match (${dupCount})`
                    : offer.duplicateStatus === 'FIELD_FINGERPRINT_MATCH'
                      ? `Fingerprint match (${dupCount})`
                      : 'Unique record'
                }
              />
            </div>
            <p className="mt-2 text-xs text-[#4A5056]">
              Checked against SHA-256 file hashes and normalized field fingerprints.
            </p>
          </div>

          <div className="rounded border border-[#E5E2D9] bg-[#F7F6F2] p-4">
            <p className="text-xs font-medium text-[#4A5056]">Confirmed company verification</p>
            <div className="mt-2">
              <RiskBadge
                level={isBlacklistMatch ? 'HIGH' : 'MEDIUM'}
                label={isBlacklistMatch ? 'Blacklist flagged' : 'Unconfirmed by employer'}
              />
            </div>
            <p className="mt-2 text-xs text-[#4A5056]">
              Low AI risk does not constitute independent employer countersignature.
            </p>
          </div>
        </section>

        <div className="mt-6 grid gap-8 border-b border-[#E5E2D9] pb-8 md:grid-cols-2">
          <section>
            <h2 className="font-serif text-lg font-semibold text-[#14171A]">Explainable risk factors</h2>
            <ul className="mt-3 divide-y divide-[#E5E2D9] border-t border-[#E5E2D9] text-sm">
              {(offer.riskReasons ?? ['No risk signals recorded.']).map((reason, idx) => (
                <li key={`${idx}-${reason.slice(0, 16)}`} className="flex items-start gap-2.5 py-2.5 text-[#14171A]">
                  {offer.riskLevel === 'LOW' ? (
                    <svg className="mt-0.5 h-4 w-4 shrink-0 text-[#16423C]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <svg className="mt-0.5 h-4 w-4 shrink-0 text-[#9E2A2B]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="9" />
                      <path strokeLinecap="round" d="M12 8v4m0 4h.01" />
                    </svg>
                  )}
                  <span>{reason}</span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="font-serif text-lg font-semibold text-[#14171A]">Extraction metadata</h2>
            <dl className="mt-3 divide-y divide-[#E5E2D9] border-t border-[#E5E2D9] text-sm">
              {isOwner && (
                <>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#4A5056]">HR contact</dt>
                    <dd className="text-right font-medium text-[#14171A]">{offer.hrName ?? '—'}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#4A5056]">HR email</dt>
                    <dd className="text-right font-mono text-xs text-[#14171A]">{offer.hrEmail ?? '—'}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#4A5056]">Source document</dt>
                    <dd className="truncate text-right text-[#14171A]">{offer.fileName ?? 'Manual entry'}</dd>
                  </div>
                  <div className="flex justify-between gap-4 py-2.5">
                    <dt className="text-[#4A5056]">File SHA-256</dt>
                    <dd className="font-mono text-xs text-[#14171A]">
                      {offer.fileHash ? `${offer.fileHash.slice(0, 18)}...` : '—'}
                    </dd>
                  </div>
                </>
              )}
              <div className="flex justify-between gap-4 py-2.5">
                <dt className="text-[#4A5056]">Recorded at</dt>
                <dd className="text-right font-mono text-xs tabular-nums text-[#14171A]">
                  {new Date(offer.createdAt).toLocaleString()}
                </dd>
              </div>
            </dl>
          </section>
        </div>

        {/* Compensation Access Vault */}
        <section className="mt-6 rounded border border-[#E5E2D9] bg-[#F7F6F2] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-serif text-lg font-semibold text-[#14171A]">
              Compensation access status
            </h2>
            <RiskBadge
              level={compensation ? 'LOW' : 'MEDIUM'}
              label={compensation ? 'Unlocked (authorized)' : 'Sealed (consent required)'}
            />
          </div>

          {compensation ? (
            <dl className="mt-4 grid gap-4 border-t border-[#E5E2D9] pt-4 sm:grid-cols-2">
              <div>
                <dt className="text-xs text-[#4A5056]">Annual CTC</dt>
                <dd className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-[#14171A]">
                  {compensation.currency} {compensation.ctc.toLocaleString()}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#4A5056]">Joining date</dt>
                <dd className="mt-0.5 font-mono text-base tabular-nums text-[#14171A]">
                  {compensation.joiningDate ?? '—'}
                </dd>
              </div>
            </dl>
          ) : (
            <p className="mt-2 text-xs leading-relaxed text-[#4A5056]">
              Compensation details are sealed by default. Ask the candidate to grant time-bound
              consent for your verified email address to unlock this vault.
            </p>
          )}
        </section>
      </article>

      {isOwner && (
        <section className="mt-8 rounded-md border border-[#E5E2D9] bg-white p-6 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-lg font-semibold text-[#14171A]">
                Consent management
              </h2>
              <p className="mt-0.5 text-xs text-[#4A5056]">
                Grant a specific HR or verifier email temporary access and revoke anytime.
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyLink}
              className="rounded border border-[#D4CFC4] bg-[#F7F6F2] px-3 py-1.5 text-xs font-medium text-[#14171A] hover:border-[#1B365D]"
            >
              Copy verification link
            </button>
          </div>

          {consentError && (
            <div role="alert" className="mt-4 rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-3 py-2 text-sm text-[#9E2A2B]">
              {consentError}
            </div>
          )}

          <form onSubmit={handleGrant} className="mt-4 flex flex-col gap-3 sm:flex-row">
            <label htmlFor="recipientEmail" className="sr-only">
              Recipient email
            </label>
            <input
              id="recipientEmail"
              type="email"
              required
              value={recipientEmail}
              onChange={(e) => setRecipientEmail(e.target.value)}
              placeholder="hr@company.com"
              className="flex-1 rounded border border-[#D4CFC4] px-3.5 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
            />
            <label htmlFor="expiresInHours" className="sr-only">
              Expiry
            </label>
            <select
              id="expiresInHours"
              value={expiresInHours}
              onChange={(e) => setExpiresInHours(e.target.value)}
              className="rounded border border-[#D4CFC4] px-3 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
            >
              <option value="24">24 hours</option>
              <option value="72">3 days (72h)</option>
              <option value="168">7 days</option>
              <option value="720">30 days</option>
            </select>
            <button
              type="submit"
              disabled={granting}
              className="rounded bg-[#1B365D] px-4 py-2 text-sm font-medium text-white hover:bg-[#142947] disabled:opacity-50"
            >
              {granting ? 'Granting...' : 'Grant access'}
            </button>
          </form>

          {grants.length > 0 && (
            <div className="mt-5 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E5E2D9] text-xs font-medium text-[#4A5056]">
                  <tr>
                    <th className="py-2.5 pr-4">Recipient</th>
                    <th className="py-2.5 pr-4">Status</th>
                    <th className="py-2.5 pr-4">Expiry</th>
                    <th className="py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E2D9]">
                  {grants.map((g) => {
                    const st = grantStatus(g);
                    return (
                      <tr key={g.grantId}>
                        <td className="py-3 pr-4 font-mono text-xs text-[#14171A]">{g.recipientEmail}</td>
                        <td className="py-3 pr-4">
                          <RiskBadge level={st === 'Active' ? 'LOW' : 'MEDIUM'} label={st} />
                        </td>
                        <td className="py-3 pr-4 font-mono text-xs tabular-nums text-[#4A5056]">
                          {st === 'Active' ? formatExpiryCountdown(g.expiresAt) : '—'}
                        </td>
                        <td className="py-3 text-right">
                          {st === 'Active' ? (
                            <button
                              type="button"
                              disabled={revokingId === g.grantId}
                              onClick={() => handleRevoke(g.grantId)}
                              className="text-xs font-medium text-[#9E2A2B] underline underline-offset-4 disabled:opacity-50"
                            >
                              {revokingId === g.grantId ? 'Revoking...' : 'Revoke access'}
                            </button>
                          ) : (
                            <span className="text-xs text-[#4A5056]">—</span>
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
        <section className="mt-6 rounded-md border border-[#E5E2D9] bg-white p-6 print:hidden">
          <h2 className="font-serif text-lg font-semibold text-[#14171A]">Audit timeline</h2>
          <ul className="mt-3 divide-y divide-[#E5E2D9] text-sm">
            {auditLogs.map((log) => (
              <li key={log.logId} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <span className="font-mono text-xs font-medium text-[#14171A]">{log.action}</span>
                <span className="font-mono text-xs tabular-nums text-[#4A5056]">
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
