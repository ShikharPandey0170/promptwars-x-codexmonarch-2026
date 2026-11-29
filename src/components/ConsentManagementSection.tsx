import { RiskBadge } from '@/components/RiskBadge';
import type { ConsentGrant } from '@/lib/types';

export type { ConsentGrant };

const MS_PER_HOUR = 3_600_000;

function grantStatus(grant: ConsentGrant): 'Revoked' | 'Expired' | 'Active' {
  if (grant.revokedAt) return 'Revoked';
  if (new Date(grant.expiresAt).getTime() <= Date.now()) return 'Expired';
  return 'Active';
}

function formatExpiryCountdown(expiresAt: string): string {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return 'Expired';
  const hours = Math.floor(diffMs / MS_PER_HOUR);
  if (hours < 24) return `${Math.max(1, hours)}h remaining`;
  return `${Math.ceil(hours / 24)}d remaining`;
}

type ConsentManagementSectionProps = {
  grants: ConsentGrant[];
  recipientEmail: string;
  expiresInHours: string;
  granting: boolean;
  revokingId: string | null;
  consentError: string | null;
  onRecipientEmailChange: (value: string) => void;
  onExpiresInHoursChange: (value: string) => void;
  onGrant: (e: React.FormEvent) => void;
  onRevoke: (grantId: string) => void;
  onCopyLink: () => void;
};

export function ConsentManagementSection({
  grants,
  recipientEmail,
  expiresInHours,
  granting,
  revokingId,
  consentError,
  onRecipientEmailChange,
  onExpiresInHoursChange,
  onGrant,
  onRevoke,
  onCopyLink,
}: ConsentManagementSectionProps) {
  return (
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
          onClick={onCopyLink}
          className="rounded border border-[#D4CFC4] bg-[#F7F6F2] px-3 py-1.5 text-xs font-medium text-[#14171A] hover:border-[#1B365D]"
        >
          Copy verification link
        </button>
      </div>

      {consentError && (
        <div
          id="consent-error"
          role="alert"
          className="mt-4 rounded border border-[#9E2A2B]/30 bg-[#9E2A2B]/10 px-3 py-2 text-sm text-[#9E2A2B]"
        >
          {consentError}
        </div>
      )}

      <form onSubmit={onGrant} className="mt-4 flex flex-col gap-3 sm:flex-row">
        <label htmlFor="recipientEmail" className="sr-only">
          Recipient email
        </label>
        <input
          id="recipientEmail"
          type="email"
          required
          aria-invalid={Boolean(consentError)}
          aria-describedby={consentError ? 'consent-error' : undefined}
          value={recipientEmail}
          onChange={(e) => onRecipientEmailChange(e.target.value)}
          placeholder="hr@company.com"
          className="flex-1 rounded border border-[#D4CFC4] px-3.5 py-2 text-sm focus:border-[#1B365D] focus:outline-none"
        />
        <label htmlFor="expiresInHours" className="sr-only">
          Expiry
        </label>
        <select
          id="expiresInHours"
          value={expiresInHours}
          onChange={(e) => onExpiresInHoursChange(e.target.value)}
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
          aria-busy={granting}
          className="rounded bg-[#1B365D] px-4 py-2 text-sm font-medium text-white hover:bg-[#142947] disabled:opacity-50"
        >
          {granting ? 'Granting...' : 'Grant access'}
        </button>
      </form>

      {grants.length > 0 && (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm" aria-label="Consent grants">
            <caption className="sr-only">Active and historical compensation consent grants</caption>
            <thead className="border-b border-[#E5E2D9] text-xs font-medium text-[#4A5056]">
              <tr>
                <th scope="col" className="py-2.5 pr-4">Recipient</th>
                <th scope="col" className="py-2.5 pr-4">Status</th>
                <th scope="col" className="py-2.5 pr-4">Expiry</th>
                <th scope="col" className="py-2.5 text-right">Action</th>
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
                          onClick={() => onRevoke(g.grantId)}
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
  );
}
