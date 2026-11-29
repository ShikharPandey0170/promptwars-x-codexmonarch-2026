import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { performance } from 'node:perf_hooks';
import test from 'node:test';
import { checkRateLimit } from '../src/lib/rate-limit';
import { computeOfferFingerprint, scoreOfferRisk } from '../src/lib/risk-engine';

const ROOT = resolve(process.cwd());

test('Perf 1. 1,000 risk-scoring and fingerprint iterations complete in under 200ms deterministically', () => {
  const start = performance.now();
  let lastScore = -1;
  let lastFp = '';

  for (let i = 0; i < 1000; i++) {
    const risk = scoreOfferRisk({
      company: 'Stripe Inc.',
      ctc: 145000,
      currency: 'USD',
      location: 'Remote',
      hrName: 'Priya Nair',
      hrEmail: 'priya.nair@stripe.com',
      redFlags: [],
      blacklistEntries: [],
    });
    const fp = computeOfferFingerprint({
      company: 'Stripe Inc.',
      role: 'Software Engineer',
      candidateName: 'Aarav Mehta',
      ctc: 145000,
      joiningDate: '2026-07-01',
    });
    lastScore = risk.riskScore;
    lastFp = fp;
  }

  const elapsedMs = performance.now() - start;
  assert.equal(lastScore, 0);
  assert.equal(lastFp.length, 64);
  assert.ok(elapsedMs < 200, `Expected < 200ms for 1,000 iterations, got ${elapsedMs.toFixed(2)}ms`);
});

test('Perf 2. checkRateLimit enforces bounded MAX_WINDOWS cap under high-cardinality key bursts', () => {
  const burstPrefix = `perf-burst-${Date.now()}`;
  const trackedKey = `${burstPrefix}-tracked`;

  assert.equal(checkRateLimit(trackedKey, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit(trackedKey, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit(trackedKey, 2, 60_000).allowed, false);

  for (let i = 0; i < 1200; i++) {
    checkRateLimit(`${burstPrefix}-k-${i}`, 1, 60_000);
  }

  assert.equal(checkRateLimit(trackedKey, 2, 60_000).allowed, false);
});

test('Perf 3. firestore.indexes.json and next.config.ts declare composite indexes and HTTP compression', () => {
  const indexesRaw = readFileSync(resolve(ROOT, 'firestore.indexes.json'), 'utf8');
  const indexes = JSON.parse(indexesRaw) as {
    indexes?: Array<{ collectionGroup: string; fields: Array<{ fieldPath: string }> }>;
  };

  assert.ok(Array.isArray(indexes.indexes) && indexes.indexes.length >= 6);
  const groups = new Set(indexes.indexes.map((idx) => idx.collectionGroup));
  for (const required of ['offers', 'auditLogs', 'consentGrants', 'fraudReports']) {
    assert.ok(groups.has(required), `Missing composite index group: ${required}`);
  }

  const nextConfig = readFileSync(resolve(ROOT, 'next.config.ts'), 'utf8');
  assert.match(nextConfig, /compress:\s*true/);
  assert.match(nextConfig, /poweredByHeader:\s*false/);
});
