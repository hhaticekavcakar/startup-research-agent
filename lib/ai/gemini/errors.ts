import "server-only";

import { ApiError } from "@google/genai";

import { ResearchError } from "../../research/server/errors";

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
