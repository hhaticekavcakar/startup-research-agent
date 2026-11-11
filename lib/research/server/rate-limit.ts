import "server-only";

/**
 * In-memory fixed-window rate limiter (per client IP).
 *
 * Week 1 prototype: state is lost on restart and not shared between server
 * instances. A persistent store (e.g. Supabase) can replace it later.
 */

const WINDOW_MS = 60_000;
const DEFAULT_LIMIT_PER_MINUTE = 5;
const MAX_TRACKED_KEYS = 1_000;

interface Window {
  startedAt: number;
  count: number;
}

const windows = new Map<string, Window>();

function limitPerMinute(): number {
  const value = Number(process.env.RESEARCH_RATE_LIMIT_PER_MINUTE);
  return Number.isInteger(value) && value > 0 ? value : DEFAULT_LIMIT_PER_MINUTE;
}

export interface RateLimitResult {
  allowed: boolean;
  /** Seconds until the current window resets (only meaningful when blocked). */
  retryAfterSeconds: number;
}

/** Counts one request for `key` and says whether it is allowed. */
export function checkRateLimit(key: string, now = Date.now()): RateLimitResult {
  if (windows.size > MAX_TRACKED_KEYS) {
    for (const [k, w] of windows) {
      if (now - w.startedAt >= WINDOW_MS) windows.delete(k);
    }
  }

  let window = windows.get(key);
  if (!window || now - window.startedAt >= WINDOW_MS) {
    window = { startedAt: now, count: 0 };
    windows.set(key, window);
  }

  window.count += 1;
  const retryAfterSeconds = Math.max(1, Math.ceil((window.startedAt + WINDOW_MS - now) / 1000));
  return { allowed: window.count <= limitPerMinute(), retryAfterSeconds };
}

/** Client key: first value of x-forwarded-for, or "local" when missing. */
export function clientKey(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || "local";
}
