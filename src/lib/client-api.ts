import type { User } from 'firebase/auth';

/** Performs an authenticated JSON fetch using the Firebase user's ID token and optional AbortSignal. */
export async function authFetchJson<T>(
  user: User,
  url: string,
  options?: {
    method?: 'GET' | 'POST' | 'DELETE' | 'PUT' | 'PATCH';
    body?: unknown;
    signal?: AbortSignal;
    fallbackError?: string;
  },
): Promise<T> {
  const token = await user.getIdToken();
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
  };
  if (options?.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    method: options?.method ?? 'GET',
    headers,
    body: options?.body !== undefined ? JSON.stringify(options.body) : undefined,
    signal: options?.signal,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      typeof data?.error === 'string' && data.error
        ? data.error
        : options?.fallbackError ?? `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data as T;
}
