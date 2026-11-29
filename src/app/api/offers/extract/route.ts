import { createHash } from 'node:crypto';
import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth-server';
import { extractOfferWithGemini, GeminiApiError } from '@/lib/gemini';
import { checkRateLimit } from '@/lib/rate-limit';

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_BODY_BYTES = 5 * 1024 * 1024 + 256 * 1024; // 5MB file + multipart overhead
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
]);

async function readLimitedBody(request: Request, maxBytes: number): Promise<Uint8Array | null> {
  if (!request.body) return new Uint8Array(0);
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }

  return Buffer.concat(chunks, total);
}

function matchesMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 12) return false;
  if (mimeType === 'application/pdf') return buf.subarray(0, 4).toString('ascii') === '%PDF';
  if (mimeType === 'image/png') return buf.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]));
  if (mimeType === 'image/jpeg') return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  if (mimeType === 'image/webp') {
    return buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP';
  }
  return false;
}

export async function POST(request: Request) {
  const authResult = await requireAuth(request, ['CANDIDATE', 'HR']);
  if (!authResult.ok) return authResult.response;

  const limit = checkRateLimit(`extract:${authResult.uid}`, 10, 60_000);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many extraction requests. Please try again shortly.' },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSec) } },
    );
  }

  const bodyBytes = await readLimitedBody(request, MAX_BODY_BYTES);
  if (!bodyBytes) {
    return NextResponse.json({ error: 'Request payload exceeds 5MB limit.' }, { status: 413 });
  }

  let formData: FormData;
  try {
    const bodyClone = Buffer.from(bodyBytes);
    formData = await new Request(request.url, {
      method: request.method,
      headers: request.headers,
      body: bodyClone,
    }).formData();
  } catch {
    return NextResponse.json({ error: 'Expected multipart form data' }, { status: 400 });
  }

  const file = formData.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'File is required' }, { status: 400 });
  }

  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: 'Unsupported file type. Upload PDF, PNG, JPEG, or WEBP.' },
      { status: 400 },
    );
  }

  if (file.size === 0 || file.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: 'File size must be between 1 byte and 5MB.' },
      { status: 400 },
    );
  }

  const buffer = Buffer.from(await file.arrayBuffer());
  if (!matchesMagicBytes(buffer, file.type)) {
    return NextResponse.json(
      { error: 'File contents do not match declared file type.' },
      { status: 400 },
    );
  }

  const fileHash = createHash('sha256').update(buffer).digest('hex');

  try {
    const extracted = await extractOfferWithGemini(buffer, file.type);
    return NextResponse.json({
      extracted,
      fileHash,
      fileName: file.name,
      mimeType: file.type,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI extraction failed';
    const status = err instanceof GeminiApiError ? err.status : 502;
    return NextResponse.json(
      {
        error: `${message}. You can enter the offer details manually below.`,
        fileHash,
        fileName: file.name,
        mimeType: file.type,
      },
      { status },
    );
  }
}
