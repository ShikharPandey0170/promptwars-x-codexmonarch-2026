export type ConsentGrantRecord = {
  grantId?: string;
  recipientEmail?: string | null;
  revokedAt?: string | null;
  expiresAt?: string | null;
};

export function findActiveConsent(
  grants: ConsentGrantRecord[],
  requesterEmail: string,
  nowMs: number = Date.now(),
): { grantId: string } | null {
  const normalizedRequester = requesterEmail.trim().toLowerCase();
  if (!normalizedRequester) return null;

  for (const g of grants) {
    const emailMatch = String(g.recipientEmail ?? '').trim().toLowerCase() === normalizedRequester;
    const notRevoked = g.revokedAt === null || g.revokedAt === undefined;
    const notExpired = typeof g.expiresAt === 'string' && new Date(g.expiresAt).getTime() > nowMs;
    if (emailMatch && notRevoked && notExpired && g.grantId) {
      return { grantId: g.grantId };
    }
  }

  return null;
}
