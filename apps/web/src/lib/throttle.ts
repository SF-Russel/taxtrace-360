/**
 * Login throttling. Kept in memory because the pilot runs a single web
 * container; a multi-instance deployment needs this in Postgres or Redis.
 *
 * Two counters per attempt: one per email (slows a targeted guess) and one per
 * client address (slows a spray across many emails).
 */
const WINDOW_MS = 15 * 60 * 1000;
const EMAIL_LIMIT = 5;
const IP_LIMIT = 20;

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();

function bucket(key: string, now: number): Bucket {
  const existing = buckets.get(key);
  if (!existing || existing.resetAt <= now) {
    const fresh = { count: 0, resetAt: now + WINDOW_MS };
    buckets.set(key, fresh);
    return fresh;
  }
  return existing;
}

export type ThrottleState = {
  allowed: boolean;
  retryAfterSeconds: number;
};

export function checkThrottle(ip: string, email: string, now = Date.now()): ThrottleState {
  const emailBucket = bucket(`email:${email}`, now);
  const ipBucket = bucket(`ip:${ip}`, now);
  const blocked =
    emailBucket.count >= EMAIL_LIMIT || ipBucket.count >= IP_LIMIT;
  if (!blocked) return { allowed: true, retryAfterSeconds: 0 };

  const until = Math.max(
    emailBucket.count >= EMAIL_LIMIT ? emailBucket.resetAt : 0,
    ipBucket.count >= IP_LIMIT ? ipBucket.resetAt : 0,
  );
  return {
    allowed: false,
    retryAfterSeconds: Math.max(1, Math.ceil((until - now) / 1000)),
  };
}

export function recordFailure(ip: string, email: string, now = Date.now()): void {
  bucket(`email:${email}`, now).count += 1;
  bucket(`ip:${ip}`, now).count += 1;
}

export function recordSuccess(email: string): void {
  buckets.delete(`email:${email}`);
}

/** Test hook: drop every counter. */
export function resetThrottle(): void {
  buckets.clear();
}

export function throttleLimits(): { windowMs: number; emailLimit: number; ipLimit: number } {
  return { windowMs: WINDOW_MS, emailLimit: EMAIL_LIMIT, ipLimit: IP_LIMIT };
}
