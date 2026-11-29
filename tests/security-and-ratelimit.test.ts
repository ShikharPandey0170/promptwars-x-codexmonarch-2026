import assert from 'node:assert/strict';
import test from 'node:test';
import { findActiveConsent } from '../src/lib/consent-utils';
import { checkRateLimit } from '../src/lib/rate-limit';
import { computeOfferFingerprint, scoreOfferRisk } from '../src/lib/risk-engine';
import { RegisterBodySchema } from '../src/lib/schemas';

test('19. Risk engine clamps scores between 0 and 100 under multi-flag combinations', () => {
  const multiFlag = scoreOfferRisk({
    company: 'Unknown Corp',
    ctc: 0,
    currency: 'USD',
    location: null,
    hrName: null,
    hrEmail: 'recruiter@gmail.com',
    redFlags: [
      'Pay refundable security deposit',
      'Urgent wire transfer required',
      'No interview process',
    ],
    blacklistEntries: [
      {
        companyName: 'Unknown Corp',
        domain: null,
      },
    ],
  });
  assert.equal(multiFlag.riskScore, 100);
  assert.equal(multiFlag.riskLevel, 'HIGH');
  assert.equal(multiFlag.verdict, 'Likely Fake');
});

test('20. Fingerprint ignores case, extra spaces, and minor CTC rounding', () => {
  const fpA = computeOfferFingerprint({
    company: '  Stripe  Inc. ',
    role: 'Software   Engineer',
    candidateName: 'Aarav Mehta',
    ctc: 145000.4,
    joiningDate: '2026-07-01',
  });
  const fpB = computeOfferFingerprint({
    company: 'stripe inc.',
    role: 'software engineer',
    candidateName: 'aarav mehta',
    ctc: 145000.2,
    joiningDate: '2026-07-01',
  });
  assert.equal(fpA, fpB);
});

test('21. Consent matching rejects expired, revoked, and mismatched-email grants', () => {
  const future = new Date(Date.now() + 60_000).toISOString();
  const past = new Date(Date.now() - 60_000).toISOString();

  const expired = findActiveConsent(
    [{ grantId: 'g1', recipientEmail: 'hr@corp.com', expiresAt: past, revokedAt: null }],
    'HR@corp.com',
  );
  assert.equal(expired, null);

  const revoked = findActiveConsent(
    [{ grantId: 'g2', recipientEmail: 'hr@corp.com', expiresAt: future, revokedAt: past }],
    'hr@corp.com',
  );
  assert.equal(revoked, null);

  const active = findActiveConsent(
    [{ grantId: 'g3', recipientEmail: 'HR@Corp.com', expiresAt: future, revokedAt: null }],
    'hr@corp.com',
  );
  assert.equal(active?.grantId, 'g3');
});

test('22. Rate limiter preserves live keys and fails closed at MAX_WINDOWS capacity', () => {
  const prefix = `cap-${Date.now()}`;
  const hotKey = `${prefix}-hot`;
  assert.equal(checkRateLimit(hotKey, 1, 60_000).allowed, true);
  assert.equal(checkRateLimit(hotKey, 1, 60_000).allowed, false);

  // Fill remaining capacity with distinct keys; hotKey must remain rate-limited.
  for (let i = 0; i < 1005; i++) {
    checkRateLimit(`${prefix}-${i}`, 1, 60_000);
  }
  const recheck = checkRateLimit(hotKey, 1, 60_000);
  assert.equal(recheck.allowed, false);
});

test('23. RegisterBodySchema rejects ADMIN self-registration and accepts CANDIDATE/HR', () => {
  const adminAttempt = RegisterBodySchema.safeParse({
    displayName: 'Mallory',
    role: 'ADMIN',
  });
  assert.equal(adminAttempt.success, false);

  const hrMissingCompany = RegisterBodySchema.safeParse({
    displayName: 'Priya Nair',
    role: 'HR',
  });
  assert.equal(hrMissingCompany.success, false);

  const hrAttempt = RegisterBodySchema.safeParse({
    displayName: 'Priya Nair',
    role: 'HR',
    companyName: 'Stripe Inc.',
  });
  assert.equal(hrAttempt.success, true);
});
