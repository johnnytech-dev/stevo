/**
 * Small in-memory, fixed-window rate limiter.
 *
 * Best effort only: on Vercel each server instance keeps its own counters and they reset
 * on a cold start. That is enough to stop casual abuse of a portfolio chat. For a hard
 * limit, swap this for a shared store (for example Upstash Redis or Vercel KV).
 */
interface Window {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Window>();
const MAX_KEYS = 5000;

export interface Limit {
  /** Requests allowed per window. */
  max: number;
  /** Window length in milliseconds. */
  windowMs: number;
}

/** Returns 0 when allowed, otherwise the seconds until the caller may retry. */
export function rateLimit(key: string, limits: Limit[], now = Date.now()): number {
  if (buckets.size > MAX_KEYS) {
    for (const [k, w] of buckets) if (w.resetAt <= now) buckets.delete(k);
    if (buckets.size > MAX_KEYS) buckets.clear();
  }
  // Check every window first, then count the request in all of them.
  for (const limit of limits) {
    const w = buckets.get(`${key}:${limit.windowMs}`);
    if (w && w.resetAt > now && w.count >= limit.max) return Math.ceil((w.resetAt - now) / 1000);
  }
  for (const limit of limits) {
    const id = `${key}:${limit.windowMs}`;
    const w = buckets.get(id);
    if (!w || w.resetAt <= now) buckets.set(id, { count: 1, resetAt: now + limit.windowMs });
    else w.count += 1;
  }
  return 0;
}
