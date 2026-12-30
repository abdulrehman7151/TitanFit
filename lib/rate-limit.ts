/**
 * Minimal in-memory rate limiter (per server instance).
 * Serverless instances each keep their own counters, so this is a
 * speed bump against credential stuffing / email bombing, not a hard
 * global limit. For a hard limit, move counters to the database or a
 * shared store (e.g. Upstash) later.
 */

type Bucket = { timestamps: number[] };

const buckets = new Map<string, Bucket>();
const MAX_BUCKETS = 10_000;

function prune(key: string, windowMs: number, now: number): Bucket {
  let bucket = buckets.get(key);
  if (!bucket) {
    if (buckets.size >= MAX_BUCKETS) {
      // Drop the oldest-inserted bucket to bound memory.
      const oldest = buckets.keys().next().value;
      if (oldest) buckets.delete(oldest);
    }
    bucket = { timestamps: [] };
    buckets.set(key, bucket);
  }
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < windowMs);
  return bucket;
}

/** True when `key` has already hit `limit` recorded events in the window. */
export function isRateLimited(key: string, limit: number, windowMs: number) {
  return prune(key, windowMs, Date.now()).timestamps.length >= limit;
}

/** Record one event (e.g. a failed login) against `key`. */
export function recordRateLimitEvent(key: string, windowMs: number) {
  prune(key, windowMs, Date.now()).timestamps.push(Date.now());
}

/** Forget recorded events for `key` (e.g. after a successful login). */
export function clearRateLimit(key: string) {
  buckets.delete(key);
}

/** Best-effort client IP from proxy headers (Vercel sets x-forwarded-for). */
export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "unknown";
}
