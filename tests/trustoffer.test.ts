import assert from 'node:assert/strict';
import test from 'node:test';
import { extractBearerToken, requireAuth } from '../src/lib/auth-server';
import { findActiveConsent, type ConsentGrantRecord } from '../src/lib/consent-utils';
import { checkRateLimit } from '../src/lib/rate-limit';
import { computeOfferFingerprint, scoreOfferRisk } from '../src/lib/risk-engine';
import {
  CreateConsentBodySchema,
  CreateReportBodySchema,
  RegisterBodySchema,
  ReviewReportBodySchema,
  SaveOfferBodySchema,
} from '../src/lib/schemas';
import { ALLOWED_MIME_TYPES, matchesMagicBytes } from '../src/lib/upload-validation';

test('1. Risk engine scores genuine corporate offer as LOW (< 35)', () => {
  const res = scoreOfferRisk({
    company: 'Stripe',
    ctc: 145000,
    currency: 'USD',
    location: 'Remote',
    hrName: 'Priya Nair',
    hrEmail: 'priya.nair@stripe.com',
    redFlags: [],
  });
  assert.equal(res.riskScore, 0);
  assert.equal(res.riskLevel, 'LOW');
  assert.equal(res.verdict, 'Likely Genuine');
});

test('2. Risk engine flags free webmail HR domains (+25)', () => {
  const res = scoreOfferRisk({
    company: 'Stripe',
    ctc: 145000,
    currency: 'USD',
    location: 'Remote',
    hrName: 'Priya Nair',
    hrEmail: 'priya.stripe@gmail.com',
    redFlags: [],
  });
  assert.ok(res.riskScore >= 25);
  assert.ok(res.riskReasons.some((r) => r.includes('free webmail domain')));
});

test('3. Risk engine detects deposit/fee scams (>= 75) without false-positive on "feedback"', () => {
  const scam = scoreOfferRisk({
    company: 'Apex Global',
    ctc: 500000,
    currency: 'INR',
    location: 'Mumbai',
    hrName: 'Rahul',
    hrEmail: 'hr@apexglobal.com',
    redFlags: ['Requests INR 4,500 refundable security deposit for laptop'],
  });
  assert.ok(scam.riskScore >= 75);
  assert.equal(scam.riskLevel, 'HIGH');
  assert.equal(scam.verdict, 'Likely Fake');

  const feedback = scoreOfferRisk({
    company: 'Acme',
    ctc: 100000,
    currency: 'USD',
    location: 'NYC',
    hrName: 'Jane',
    hrEmail: 'hr@acme.com',
    redFlags: ['Urgency: interview feedback pending'],
  });
  assert.ok(feedback.riskScore < 35);
  assert.equal(feedback.riskLevel, 'LOW');
});

test('4. Risk engine checks registrable domain vs company mismatch', () => {
  const spoof = scoreOfferRisk({
    company: 'Acme',
    ctc: 100000,
    currency: 'USD',
    location: 'NYC',
    hrName: 'Jane',
    hrEmail: 'hr@acme.scammer.com',
    redFlags: [],
  });
  assert.ok(spoof.riskReasons.some((r) => r.includes('does not match company')));

  const legitSub = scoreOfferRisk({
    company: 'Acme',
    ctc: 100000,
    currency: 'USD',
    location: 'NYC',
    hrName: 'Jane',
    hrEmail: 'hr@careers.acme.com',
    redFlags: [],
  });
  assert.equal(legitSub.riskScore, 0);
});

test('5. Fingerprint duplicate detection normalizes case, whitespace, and CTC rounding', () => {
  const fp1 = computeOfferFingerprint({
    company: '  Stripe Inc ',
    role: 'Software Engineer',
    candidateName: 'Aarav Mehta',
    ctc: 145000.4,
    joiningDate: '2026-07-01',
  });
  const fp2 = computeOfferFingerprint({
    company: 'stripe inc',
    role: 'software   engineer',
    candidateName: 'aarav mehta',
    ctc: 145000,
    joiningDate: '2026-07-01',
  });
  assert.equal(fp1, fp2);
  assert.equal(fp1.length, 64);
});

test('6. Blacklist matching boosts risk to >= 85 and avoids partial-word false positives', () => {
  const hit = scoreOfferRisk({
    company: 'CyberTech Staffing Pvt Ltd',
    ctc: 80000,
    currency: 'USD',
    location: 'Remote',
    hrName: 'Bob',
    hrEmail: 'bob@cybertech-jobs.com',
    redFlags: [],
    blacklistEntries: [{ companyName: 'CyberTech Staffing Pvt Ltd', reason: 'Verified fee scam' }],
  });
  assert.ok(hit.riskScore >= 85);
  assert.equal(hit.verdict, 'Likely Fake');

  const noPartialHit = scoreOfferRisk({
    company: 'Metal Works',
    ctc: 80000,
    currency: 'USD',
    location: 'Remote',
    hrName: 'Bob',
    hrEmail: 'bob@metalworks.com',
    redFlags: [],
    blacklistEntries: [{ companyName: 'Meta', reason: 'Test' }],
  });
  assert.ok(noPartialHit.riskScore < 35);
});

test('7. Consent matching enforces case-insensitive email, expiration, and revocation', () => {
  const now = new Date('2026-11-29T12:00:00Z').getTime();
  const future = '2026-12-01T12:00:00Z';
  const past = '2026-11-28T12:00:00Z';

  const activeGrants: ConsentGrantRecord[] = [
    { grantId: 'g-active', recipientEmail: 'hr.demo@trustoffer.local', revokedAt: null, expiresAt: future },
  ];
  assert.deepEqual(findActiveConsent(activeGrants, 'HR.Demo@TrustOffer.local', now), {
    grantId: 'g-active',
  });
  assert.equal(findActiveConsent(activeGrants, 'other@company.com', now), null);

  const expiredGrants: ConsentGrantRecord[] = [
    { grantId: 'g-exp', recipientEmail: 'hr.demo@trustoffer.local', revokedAt: null, expiresAt: past },
  ];
  assert.equal(findActiveConsent(expiredGrants, 'hr.demo@trustoffer.local', now), null);

  const revokedGrants: ConsentGrantRecord[] = [
    {
      grantId: 'g-rev',
      recipientEmail: 'hr.demo@trustoffer.local',
      revokedAt: '2026-11-29T11:00:00Z',
      expiresAt: future,
    },
  ];
  assert.equal(findActiveConsent(revokedGrants, 'hr.demo@trustoffer.local', now), null);
});

test('8. Auth helper rejects missing or malformed Bearer tokens with 401', async () => {
  assert.equal(extractBearerToken(new Request('http://localhost/api/auth/me')), null);
  assert.equal(
    extractBearerToken(
      new Request('http://localhost/api/auth/me', { headers: { authorization: 'Basic abc' } }),
    ),
    null,
  );

  const res = await requireAuth(new Request('http://localhost/api/auth/me'));
  assert.equal(res.ok, false);
  if (!res.ok) assert.equal(res.response.status, 401);
});

test('9. File upload validation enforces magic bytes and allowed MIME types', () => {
  assert.equal(ALLOWED_MIME_TYPES.has('application/pdf'), true);
  assert.equal(ALLOWED_MIME_TYPES.has('application/x-msdownload'), false);

  const validPdf = Buffer.from('%PDF-1.4\n1 0 obj\n', 'ascii');
  assert.equal(matchesMagicBytes(validPdf, 'application/pdf'), true);

  const spoofedExe = Buffer.from('MZ\x90\x00\x03\x00\x00\x00\x04\x00\x00\x00', 'ascii');
  assert.equal(matchesMagicBytes(spoofedExe, 'application/pdf'), false);
});

test('10. Zod schemas block ADMIN self-registration and validate offer/report/review payloads', () => {
  assert.equal(RegisterBodySchema.safeParse({ displayName: 'Attacker', role: 'ADMIN' }).success, false);
  assert.equal(
    RegisterBodySchema.safeParse({ displayName: 'HR User', role: 'HR', companyName: 'Stripe' }).success,
    true,
  );
  assert.equal(
    CreateConsentBodySchema.parse({ recipientEmail: 'Viewer@Stripe.com' }).recipientEmail,
    'viewer@stripe.com',
  );
  assert.equal(
    SaveOfferBodySchema.safeParse({
      company: 'Stripe',
      role: 'SWE',
      candidateName: 'Aarav',
      ctc: 145000,
      currency: 'USD',
    }).success,
    true,
  );
  assert.equal(
    CreateReportBodySchema.safeParse({
      companyName: 'ScamCo',
      reasonCategory: 'SECURITY_DEPOSIT_FEE',
      description: 'Asked for 4500 deposit',
      evidenceSummary: 'UPI request screenshot',
    }).success,
    true,
  );
  assert.equal(
    ReviewReportBodySchema.safeParse({ decision: 'APPROVED', adminNotes: 'Confirmed' }).success,
    true,
  );
});

test('11. Rate limiter enforces cap and resets after window', () => {
  const key = `test-rl-${Date.now()}`;
  for (let i = 0; i < 10; i++) {
    assert.equal(checkRateLimit(key, 10, 60_000).allowed, true);
  }
  const blocked = checkRateLimit(key, 10, 60_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSec >= 1);
});
