import "server-only";

import type { GroundedSource } from "../../ai/types";
import type { ResearchApiError, ResearchErrorCode } from "../types";

/** HTTP status for each error code (docs/BACKEND_GEMINI_TALIMAT.md, Bölüm 14.1). */
export const ERROR_HTTP_STATUS: Record<ResearchErrorCode, number> = {
  INVALID_JSON: 400,
  INVALID_REQUEST: 422,
  RATE_LIMITED: 429,
  QUOTA_EXCEEDED: 429,
  CONFIG_MISSING_API_KEY: 503,
  UPSTREAM_TIMEOUT: 504,
  UPSTREAM_ERROR: 502,
  INVALID_AI_RESPONSE: 502,
  LIVE_RESEARCH_DISABLED: 503,
  RETRY_EXPIRED: 410,
  INTERNAL_ERROR: 500,
};

/** User-facing Turkish messages. The frontend shows these as-is. */
export const ERROR_MESSAGES_TR: Record<ResearchErrorCode, string> = {
  INVALID_JSON: "Geçersiz istek gövdesi.",
  INVALID_REQUEST: "Form bilgileri geçersiz.",
  RATE_LIMITED: "Çok fazla istek gönderdiniz. Lütfen bir dakika sonra tekrar deneyin.",
  QUOTA_EXCEEDED:
    "Yapay zekâ servisinin kullanım kotası doldu. Lütfen biraz sonra tekrar deneyin.",
  CONFIG_MISSING_API_KEY:
    "Araştırma servisi şu anda yapılandırılmamış. Lütfen yöneticiye bildirin.",
  UPSTREAM_TIMEOUT: "Araştırma beklenenden uzun sürdü. Lütfen tekrar deneyin.",
  UPSTREAM_ERROR: "Yapay zekâ servisine şu anda ulaşılamıyor. Lütfen tekrar deneyin.",
  INVALID_AI_RESPONSE:
    "Yapay zekâ geçerli bir sonuç üretemedi. Lütfen fikrinizi farklı ifade ederek tekrar deneyin.",
  LIVE_RESEARCH_DISABLED:
    "Gerçek araştırma bu sunucuda etkin değil. Demo verisini kullanabilir veya yöneticiye bildirebilirsiniz.",
  RETRY_EXPIRED: "Tekrar deneme süresi doldu. Lütfen araştırmayı yeniden başlat.",
  INTERNAL_ERROR: "Araştırma sırasında beklenmeyen bir hata oluştu.",
};

interface ResearchErrorOptions {
  /** Original error, kept for server logs only (never sent to the client). */
  cause?: unknown;
  /** Extra server-side note for logs, e.g. "check API key / model name". */
  logNote?: string;
  /** Seconds the client should wait before retrying (sets Retry-After). */
  retryAfterSeconds?: number;
  /** Whether a single retry makes sense (5xx / network errors). */
  retryable?: boolean;
  /** Search results that were already fetched, so a retry can skip the search. */
  retrySources?: GroundedSource[];
}

/**
 * An expected, already-classified research error. The route turns it into a
 * JSON response with a Turkish message; details stay in the server log.
 */
export class ResearchError extends Error {
  readonly code: ResearchErrorCode;
  readonly httpStatus: number;
  readonly userMessage: string;
  readonly logNote?: string;
  readonly retryAfterSeconds?: number;
  readonly retryable: boolean;
  readonly retrySources?: GroundedSource[];

  constructor(code: ResearchErrorCode, options: ResearchErrorOptions = {}) {
    super(code, { cause: options.cause });
    this.name = "ResearchError";
    this.code = code;
    this.httpStatus = ERROR_HTTP_STATUS[code];
    this.userMessage = ERROR_MESSAGES_TR[code];
    this.logNote = options.logNote;
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.retryable = options.retryable ?? false;
    this.retrySources = options.retrySources;
  }
}

/** Same error plus the search results already fetched (unknown errors become INTERNAL_ERROR). */
export function withRetrySources(err: unknown, retrySources: GroundedSource[]): ResearchError {
  if (err instanceof ResearchError) {
    if (err.retrySources) return err;
    return new ResearchError(err.code, {
      cause: err.cause,
      logNote: err.logNote,
      retryAfterSeconds: err.retryAfterSeconds,
      retryable: err.retryable,
      retrySources,
    });
  }
  return new ResearchError("INTERNAL_ERROR", { cause: err, retrySources });
}

export function isResearchError(err: unknown): err is ResearchError {
  return err instanceof ResearchError;
}

/** JSON body for an error response. */
export function errorBody(
  code: ResearchErrorCode,
  extra: Pick<ResearchApiError, "fieldErrors" | "retryToken"> = {},
): ResearchApiError {
  return { error: ERROR_MESSAGES_TR[code], code, ...extra };
}
