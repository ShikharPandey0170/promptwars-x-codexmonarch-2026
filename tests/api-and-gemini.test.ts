import assert from 'node:assert/strict';
import test from 'node:test';
import {
  PRIVATE_NO_STORE_HEADERS,
  PUBLIC_CACHE_HEADERS,
  jsonWithCache,
  parseJsonBody,
  sortByIsoDesc,
} from '../src/lib/api-utils';
import { cleanAndParseGeminiJson, sanitizeExtractedText } from '../src/lib/gemini';
import { CreateConsentBodySchema } from '../src/lib/schemas';

test('12. parseJsonBody validates valid JSON and applies schema defaults', async () => {
  const req = new Request('http://localhost/test', {
    method: 'POST',
    body: JSON.stringify({ recipientEmail: 'HR@Acme.com' }),
  });
  const result = await parseJsonBody(req, CreateConsentBodySchema);
  assert.equal(result.ok, true);
  if (result.ok) {
    assert.equal(result.data.recipientEmail, 'hr@acme.com');
    assert.equal(result.data.expiresInHours, 72);
  }
});

test('13. parseJsonBody returns 400 on malformed JSON or empty body', async () => {
  const badReq = new Request('http://localhost/test', { method: 'POST', body: '{bad-json' });
  const badRes = await parseJsonBody(badReq, CreateConsentBodySchema);
  assert.equal(badRes.ok, false);
  if (!badRes.ok) {
    assert.equal(badRes.response.status, 400);
  }

  const emptyReq = new Request('http://localhost/test', { method: 'POST', body: '' });
  const emptyRes = await parseJsonBody(emptyReq, CreateConsentBodySchema);
  assert.equal(emptyRes.ok, false);
  if (!emptyRes.ok) {
    assert.equal(emptyRes.response.status, 400);
  }
});

test('14. parseJsonBody returns 400 with validation issues on invalid schema fields', async () => {
  const req = new Request('http://localhost/test', {
    method: 'POST',
    body: JSON.stringify({ recipientEmail: 'not-an-email', expiresInHours: 0 }),
  });
  const result = await parseJsonBody(req, CreateConsentBodySchema);
  assert.equal(result.ok, false);
  if (!result.ok) {
    assert.equal(result.response.status, 400);
    const json = await result.response.json();
    assert.equal(json.error, 'Validation failed');
    assert.ok(json.issues);
  }
});

test('15. sortByIsoDesc orders records newest-first and handles missing timestamps', () => {
  const items = [
    { id: 'old', createdAt: '2026-01-01T00:00:00.000Z' },
    { id: 'missing' },
    { id: 'new', createdAt: '2026-06-15T12:00:00.000Z' },
  ];
  const sorted = sortByIsoDesc(items);
  assert.deepEqual(
    sorted.map((x) => x.id),
    ['new', 'old', 'missing'],
  );
});

test('16. jsonWithCache sets explicit public and private Cache-Control headers', async () => {
  const pub = jsonWithCache({ ok: true }, { cache: 'public' });
  assert.equal(pub.status, 200);
  assert.equal(pub.headers.get('Cache-Control'), PUBLIC_CACHE_HEADERS['Cache-Control']);

  const priv = jsonWithCache({ secret: 1 }, { status: 201, cache: 'private' });
  assert.equal(priv.status, 201);
  assert.equal(priv.headers.get('Cache-Control'), PRIVATE_NO_STORE_HEADERS['Cache-Control']);
});

test('17. cleanAndParseGeminiJson strips markdown fences and control characters', () => {
  const fenced = [
    '```json',
    JSON.stringify({
      company: 'Acme\u0007 Corp\n',
      role: 'Engineer',
      candidateName: 'Aarav',
      ctc: 120000,
      currency: 'USD',
      joiningDate: '2026-07-01',
      hrName: 'Priya',
      hrEmail: 'hr@acme.com',
      location: 'Remote',
      redFlags: ['Urgent\u0000 fee'],
    }),
    '```',
  ].join('\n');

  const parsed = cleanAndParseGeminiJson(fenced);
  assert.equal(parsed.company, 'Acme Corp');
  assert.deepEqual(parsed.redFlags, ['Urgent fee']);
  assert.equal(sanitizeExtractedText('   \u0000  '), null);
});

test('18. cleanAndParseGeminiJson rejects empty, malformed, or schema-invalid outputs', () => {
  assert.throws(() => cleanAndParseGeminiJson('   '), /empty response/);
  assert.throws(() => cleanAndParseGeminiJson('{not-json'), /invalid JSON/);
  assert.throws(() => cleanAndParseGeminiJson(JSON.stringify({ company: 123 })), /expected offer schema/);
});
