import "server-only";

import type { GroundedSource } from "../../ai/types";
import type { Language } from "../../i18n";
import type { ResearchApiError, ResearchErrorCode } from "../types";

/** HTTP status for each error code (docs/archive/BACKEND_GEMINI_TALIMAT.md, Bölüm 14.1). */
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
  AUTH_REQUIRED: 401,
  INVALID_CREDENTIALS: 401,
  AUTH_UNAVAILABLE: 503,
  NOT_FOUND: 404,
  RESEARCH_LIMIT_REACHED: 403,
  ACCOUNT_PENDING: 403,
  EMAIL_TAKEN: 409,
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
    "Gerçek araştırma bu sunucuda etkin değil. Örnek rapora bakabilir veya yöneticiye bildirebilirsiniz.",
  RETRY_EXPIRED: "Tekrar deneme süresi doldu. Lütfen araştırmayı yeniden başlat.",
  AUTH_REQUIRED: "Gerçek araştırma için giriş yapmalısın. Giriş yapmadan Demo modunu kullanabilirsin.",
  INVALID_CREDENTIALS: "E-posta veya şifre hatalı.",
  AUTH_UNAVAILABLE: "Hesap sistemi şu anda kullanılamıyor. Lütfen yöneticiye bildir.",
  NOT_FOUND: "Kayıt bulunamadı.",
  RESEARCH_LIMIT_REACHED:
    "Beta sürümünde 2 gerçek araştırma hakkın vardı ve kullandın. Demo modunu kullanmaya devam edebilirsin.",
  ACCOUNT_PENDING:
    "Hesabın onay bekliyor. Ekibimiz onaylayınca gerçek araştırma yapabilirsin; bu sırada örnek raporlara bakabilirsin.",
  EMAIL_TAKEN: "Bu e-posta ile zaten bir hesap var. Giriş yapmayı dene.",
  INTERNAL_ERROR: "Araştırma sırasında beklenmeyen bir hata oluştu.",
};

/** User-facing English messages (used when the request language is English). */
export const ERROR_MESSAGES_EN: Record<ResearchErrorCode, string> = {
  INVALID_JSON: "Invalid request body.",
  INVALID_REQUEST: "The form information is invalid.",
  RATE_LIMITED: "Too many requests. Please try again in a minute.",
  QUOTA_EXCEEDED: "The AI service quota has been used up. Please try again shortly.",
  CONFIG_MISSING_API_KEY: "The research service is not configured right now. Please tell the administrator.",
  UPSTREAM_TIMEOUT: "The research took longer than expected. Please try again.",
  UPSTREAM_ERROR: "The AI service is not reachable right now. Please try again.",
  INVALID_AI_RESPONSE: "The AI could not produce a valid result. Please try rephrasing your idea.",
  LIVE_RESEARCH_DISABLED:
    "Real research is not enabled on this server. You can view the sample report or tell the administrator.",
  RETRY_EXPIRED: "The retry window has expired. Please start the research again.",
  AUTH_REQUIRED: "Please sign in to run real research. You can use Demo mode without signing in.",
  INVALID_CREDENTIALS: "Wrong email or password.",
  AUTH_UNAVAILABLE: "The account system is not available right now. Please tell the administrator.",
  NOT_FOUND: "Not found.",
  RESEARCH_LIMIT_REACHED:
    "In the beta you had 2 real researches and you have used them. You can keep using Demo mode.",
  ACCOUNT_PENDING:
    "Your account is waiting for approval. Once our team approves it you can run real research; meanwhile you can look at sample reports.",
  EMAIL_TAKEN: "An account with this email already exists. Try signing in.",
  INTERNAL_ERROR: "An unexpected error occurred during the research.",
};

/** The message for `code` in the request language (missing means Turkish). */
export function errorMessage(code: ResearchErrorCode, language?: Language): string {
  return (language === "en" ? ERROR_MESSAGES_EN : ERROR_MESSAGES_TR)[code];
}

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
  extra: Pick<ResearchApiError, "fieldErrors" | "retryToken" | "quota"> = {},
  language?: Language,
): ResearchApiError {
  return { error: errorMessage(code, language), code, ...extra };
}
