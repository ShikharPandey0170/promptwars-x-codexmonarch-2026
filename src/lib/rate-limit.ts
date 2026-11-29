const windows = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;

  if (windows.size > 500) {
    for (const [k, timestamps] of windows) {
      if (timestamps.every((ts) => ts <= cutoff)) {
        windows.delete(k);
      }
    }
  }

  const recent = (windows.get(key) ?? []).filter((ts) => ts > cutoff);

  if (recent.length >= maxRequests) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    windows.set(key, recent);
    return { allowed: false, retryAfterSec };
  }

  recent.push(now);
  windows.set(key, recent);
  return { allowed: true, retryAfterSec: 0 };
}
