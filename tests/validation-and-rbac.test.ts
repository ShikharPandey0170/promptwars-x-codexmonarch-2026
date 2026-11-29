import assert from 'node:assert/strict';
import test from 'node:test';
import { requireAuth } from '../src/lib/auth-server';
import {
  CreateConsentBodySchema,
  CreateReportBodySchema,
  ExtractedOfferSchema,
  ReviewReportBodySchema,
  SaveOfferBodySchema,
} from '../src/lib/schemas';

test('24. SaveOfferBodySchema validates SHA-256 hash, non-negative CTC, and optional HR email', () => {
  const valid = SaveOfferBodySchema.safeParse({
    company: '  Stripe Inc.  ',
    role: 'Software Engineer',
    candidateName: 'Aarav Mehta',
    ctc: 145000,
    currency: 'USD',
    hrEmail: '',
    fileHash: 'a'.repeat(64),
  });
  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.company, 'Stripe Inc.');
    assert.equal(valid.data.hrEmail, null);
    assert.deepEqual(valid.data.redFlags, []);
  }

  const badHash = SaveOfferBodySchema.safeParse({
    company: 'Stripe',
    role: 'Engineer',
    candidateName: 'Aarav',
    ctc: 1000,
    currency: 'USD',
    fileHash: 'not-a-sha256',
  });
  assert.equal(badHash.success, false);

  const negativeCtc = SaveOfferBodySchema.safeParse({
    company: 'Stripe',
    role: 'Engineer',
    candidateName: 'Aarav',
    ctc: -1,
    currency: 'USD',
  });
  assert.equal(negativeCtc.success, false);
});

test('25. CreateConsentBodySchema enforces 1-720 hour bounds and normalizes recipient email', () => {
  const minBound = CreateConsentBodySchema.safeParse({
    recipientEmail: 'HR.Verifier@Company.COM',
    expiresInHours: 1,
  });
  assert.equal(minBound.success, true);
  if (minBound.success) {
    assert.equal(minBound.data.recipientEmail, 'hr.verifier@company.com');
  }

  const maxBound = CreateConsentBodySchema.safeParse({
    recipientEmail: 'hr@company.com',
    expiresInHours: 720,
  });
  assert.equal(maxBound.success, true);

  assert.equal(
    CreateConsentBodySchema.safeParse({ recipientEmail: 'hr@company.com', expiresInHours: 0 }).success,
    false,
  );
  assert.equal(
    CreateConsentBodySchema.safeParse({ recipientEmail: 'hr@company.com', expiresInHours: 721 }).success,
    false,
  );
});

test('26. CreateReportBodySchema enforces valid category and minimum evidence lengths', () => {
  const valid = CreateReportBodySchema.safeParse({
    companyName: 'Apex Solutions',
    hrEmail: 'scam@gmail.com',
    reasonCategory: 'SECURITY_DEPOSIT_FEE',
    description: 'Requested INR 4500 refundable laptop deposit via UPI.',
    evidenceSummary: 'Screenshot of email demanding UPI payment.',
  });
  assert.equal(valid.success, true);

  const invalidCategory = CreateReportBodySchema.safeParse({
    companyName: 'Apex Solutions',
    reasonCategory: 'UNKNOWN_CATEGORY',
    description: 'Requested INR 4500 refundable laptop deposit via UPI.',
    evidenceSummary: 'Screenshot of email.',
  });
  assert.equal(invalidCategory.success, false);

  const shortDesc = CreateReportBodySchema.safeParse({
    companyName: 'Apex',
    reasonCategory: 'OTHER',
    description: 'Too short',
    evidenceSummary: 'Valid evidence summary',
  });
  assert.equal(shortDesc.success, false);
});

test('27. ReviewReportBodySchema restricts decisions to APPROVED/REJECTED with non-trivial notes', () => {
  assert.equal(
    ReviewReportBodySchema.safeParse({ decision: 'APPROVED', adminNotes: 'Verified fake domain' }).success,
    true,
  );
  assert.equal(
    ReviewReportBodySchema.safeParse({ decision: 'REJECTED', adminNotes: 'Legitimate employer' }).success,
    true,
  );
  assert.equal(
    ReviewReportBodySchema.safeParse({ decision: 'PENDING', adminNotes: 'Cannot revert' }).success,
    false,
  );
  assert.equal(
    ReviewReportBodySchema.safeParse({ decision: 'APPROVED', adminNotes: 'no' }).success,
    false,
  );
});

test('28. requireAuth rejects unauthenticated requests with 401 JSON error before RBAC check', async () => {
  const req = new Request('http://localhost/api/offers');
  const res = await requireAuth(req, ['ADMIN']);
  assert.equal(res.ok, false);
  if (!res.ok) {
    assert.equal(res.response.status, 401);
    const body = await res.response.json();
    assert.equal(typeof body.error, 'string');
  }
});

test('29. ExtractedOfferSchema accepts nullable fields and defaults redFlags to empty array', () => {
  const parsed = ExtractedOfferSchema.safeParse({
    company: null,
    role: null,
    candidateName: null,
    ctc: null,
    currency: null,
    joiningDate: null,
    hrName: null,
    hrEmail: null,
    location: null,
  });
  assert.equal(parsed.success, true);
  if (parsed.success) {
    assert.deepEqual(parsed.data.redFlags, []);
  }
});
