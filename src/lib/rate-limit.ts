const PRUNE_THRESHOLD = 500;
const MAX_WINDOWS = 1000;
const windows = new Map<string, number[]>();

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number,
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const cutoff = now - windowMs;

  if (windows.size > PRUNE_THRESHOLD) {
    for (const [k, timestamps] of windows) {
      if (timestamps.every((ts) => ts <= cutoff)) {
        windows.delete(k);
      }
    }
  }

  const existing = windows.get(key);
  if (!existing && windows.size >= MAX_WINDOWS) {
    // Fail closed when all MAX_WINDOWS slots hold live in-window history so active keys are never evicted.
    return { allowed: false, retryAfterSec: 1 };
  }

  const recent = (existing ?? []).filter((ts) => ts > cutoff);

  if (recent.length >= maxRequests) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((oldest + windowMs - now) / 1000));
    windows.delete(key);
    windows.set(key, recent);
    return { allowed: false, retryAfterSec };
  }

  recent.push(now);
  windows.delete(key);
  windows.set(key, recent);
  return { allowed: true, retryAfterSec: 0 };
}
