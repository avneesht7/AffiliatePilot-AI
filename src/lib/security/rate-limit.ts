/**
 * In-memory fixed-window rate limiting.
 *
 * MVP caveat: state lives per server instance, so on serverless platforms it
 * is a soft limit. Swap for Upstash/Vercel KV for hard guarantees.
 */

interface Bucket {
  count: number;
  resetAt: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export class FixedWindowLimiter {
  private buckets = new Map<string, Bucket>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  /** Consume one unit for `key`. */
  hit(key: string, limit = this.limit): RateLimitResult {
    const t = this.now();
    let bucket = this.buckets.get(key);
    if (!bucket || bucket.resetAt <= t) {
      bucket = { count: 0, resetAt: t + this.windowMs };
      this.buckets.set(key, bucket);
    }
    const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - t) / 1000));
    if (bucket.count >= limit) {
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }
    bucket.count += 1;
    if (this.buckets.size > 5000) this.prune(t);
    return { allowed: true, remaining: limit - bucket.count, retryAfterSeconds };
  }

  private prune(t: number) {
    for (const [k, b] of this.buckets) if (b.resetAt <= t) this.buckets.delete(k);
  }
}

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

// Module-level singletons (survive across requests within one instance).
export const limiters = {
  /** Burst protection per IP for research/generation calls. */
  researchPerIp: new FixedWindowLimiter(8, 10 * MINUTE),
  /** Daily budget across the deployment instance; limit passed at call time from env. */
  dailyGeneration: new FixedWindowLimiter(20, DAY),
  /** Paid video renders per day across the instance; limit from env. */
  dailyRender: new FixedWindowLimiter(10, DAY),
  /** Brute-force protection for access-code checks. */
  accessVerifyPerIp: new FixedWindowLimiter(10, 10 * MINUTE),
};
