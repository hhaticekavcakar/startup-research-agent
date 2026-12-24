import "server-only";

import { ApiError } from "@google/genai";

import { ResearchError } from "../../research/server/errors";

/** Longest wait of one call for the per-minute limit, all its waits together. */
const MAX_QUOTA_WAIT_MS = 65_000;

/**
 * How long to wait before calling Gemini again after a 429, or null when
 * waiting does not help. The free tier allows 15 requests per minute and one
 * Deep Analysis makes about 14, so two researches in the same minute pass the
 * limit; Google then says when the minute is over (RetryInfo). A used-up daily
 * limit, or a 429 that does not say which limit it is, is never waited for.
 * `alreadyWaitedMs`: the minute can still be full after a short wait, so a call
 * may wait again until MAX_QUOTA_WAIT_MS is used up.
 */
export function quotaWaitMs(err: unknown, alreadyWaitedMs = 0): number | null {
  if (!(err instanceof ApiError) || err.status !== 429) return null;
  if (/PerDay/i.test(err.message) || !/PerMinute/i.test(err.message)) return null;
  const delay = err.message.match(/"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/);
  // One second more, so the call does not land on the edge of the old minute.
  const ms = (delay ? Number(delay[1]) * 1_000 : 60_000) + 1_000;
  return alreadyWaitedMs + ms <= MAX_QUOTA_WAIT_MS ? ms : null;
}

/**
 * Maps any error thrown while calling Gemini to a ResearchError
 * (docs/BACKEND_GEMINI_TALIMAT.md, Bölüm 14.2). Raw SDK messages stay in the
 * server log (via `cause`); the client only sees the Turkish message.
 */
export function mapGeminiError(err: unknown): ResearchError {
  if (err instanceof ResearchError) return err;

  const name = err instanceof Error ? err.name : "";
  if (name === "AbortError" || name === "TimeoutError") {
    return new ResearchError("UPSTREAM_TIMEOUT", { cause: err });
  }

  if (err instanceof ApiError) {
    const status = err.status;
    if (status === 429 || /RESOURCE_EXHAUSTED/i.test(err.message)) {
      return new ResearchError("QUOTA_EXCEEDED", { cause: err, retryAfterSeconds: 60 });
    }
    if (status === 400 || status === 401 || status === 403 || status === 404) {
      return new ResearchError("UPSTREAM_ERROR", {
        cause: err,
        logNote: `Gemini returned HTTP ${status}. Check GEMINI_API_KEY and GEMINI_MODEL.`,
      });
    }
    if (status >= 500) {
      return new ResearchError("UPSTREAM_ERROR", {
        cause: err,
        logNote: `Gemini returned HTTP ${status}.`,
        retryable: true,
      });
    }
  }

  // fetch() network failures surface as TypeError("fetch failed").
  if (err instanceof TypeError && /fetch failed|network/i.test(err.message)) {
    return new ResearchError("UPSTREAM_ERROR", {
      cause: err,
      logNote: "Network error while calling Gemini.",
      retryable: true,
    });
  }

  return new ResearchError("INTERNAL_ERROR", { cause: err });
}
