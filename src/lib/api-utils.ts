import { NextResponse } from 'next/server';
import type { z } from 'zod';

/** Cache-Control headers for public, zero-PII read endpoints. */
export const PUBLIC_CACHE_HEADERS = {
  'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=300',
} as const;

/** Cache-Control headers for authenticated or private API endpoints. */
export const PRIVATE_NO_STORE_HEADERS = {
  'Cache-Control': 'private, no-store',
} as const;

/** Parses and Zod-validates a JSON request body, returning a 400 NextResponse on failure. */
export async function parseJsonBody<TSchema extends z.ZodTypeAny>(
  request: Request,
  schema: TSchema,
): Promise<{ ok: true; data: z.infer<TSchema> } | { ok: false; response: NextResponse }> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 }),
    };
  }

  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Validation failed', issues: parsed.error.flatten() },
        { status: 400 },
      ),
    };
  }

  return { ok: true, data: parsed.data };
}

/** Sorts Firestore records descending by an ISO timestamp field (default: `createdAt`). */
export function sortByIsoDesc<T extends Record<string, unknown>>(
  items: T[],
  field: keyof T = 'createdAt' as keyof T,
): T[] {
  return items.sort((a, b) => String(b[field] ?? '').localeCompare(String(a[field] ?? '')));
}

/** Returns a JSON NextResponse with explicit public or private Cache-Control headers. */
export function jsonWithCache<T>(
  data: T,
  options: { status?: number; cache: 'public' | 'private' },
): NextResponse {
  const headers = options.cache === 'public' ? PUBLIC_CACHE_HEADERS : PRIVATE_NO_STORE_HEADERS;
  return NextResponse.json(data, { status: options.status ?? 200, headers });
}
