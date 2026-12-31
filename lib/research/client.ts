import { pick, type Language } from "@/lib/i18n";
import type {
  CompetitorResearchResult,
  ResearchApiError,
  ResearchErrorCode,
  ResearchMode,
  ResearchRequest,
  ResearchStep,
  RetryAgent,
  RetryResponse,
  SimulatedAgentError,
  StepRetryResponse,
} from "./types";

/**
 * Real research usually takes 15–40 s. When the AI service's per-minute limit
 * is reached the server waits up to a minute; `maxDuration` of the route is the same.
 */
export const RESEARCH_CLIENT_TIMEOUT_MS = 180_000;

/** Server error codes plus failures that only the browser can see. */
export type ClientErrorCode = ResearchErrorCode | "CLIENT_TIMEOUT" | "NETWORK_ERROR";

export class ResearchRequestError extends Error {
  readonly code?: ClientErrorCode;
  readonly status?: number;
  readonly fieldErrors?: ResearchApiError["fieldErrors"];
  readonly retryAfterSeconds?: number;
  /** On a failed retry: a fresh token when the same agent can be retried again. */
  readonly retryToken?: string;

  constructor(
    message: string,
    details: {
      code?: ClientErrorCode;
      status?: number;
      fieldErrors?: ResearchApiError["fieldErrors"];
      retryAfterSeconds?: number;
      retryToken?: string;
    } = {},
  ) {
    super(message);
    this.name = "ResearchRequestError";
    this.code = details.code;
    this.status = details.status;
    this.fieldErrors = details.fieldErrors;
    this.retryAfterSeconds = details.retryAfterSeconds;
    this.retryToken = details.retryToken;
  }
}

/**
 * Browser-side entry point for starting a research run. UI components call
 * this and never talk to a provider directly. Results are only returned after
 * the server has finished; demo data is only returned when `mode` is "demo".
 */
export async function startResearch(
  request: ResearchRequest,
  options: {
    mode: ResearchMode;
    simulateError?: boolean;
    /** Development only: fail one agent on purpose to see the partial-result view. */
    simulateAgentError?: SimulatedAgentError;
    /** Language of the messages created in the browser (defaults to the request's language). */
    language?: Language;
    /** Aborts the request (e.g. user pressed "İptal"). */
    signal?: AbortSignal;
    timeoutMs?: number;
    /**
     * Save the result to the account history (the "save to my account" switch).
     * Off by default: then nothing about the research is stored on our servers.
     */
    saveToHistory?: boolean;
  },
): Promise<CompetitorResearchResult> {
  const lang = options.language ?? request.language ?? "tr";
  const params = new URLSearchParams({ mode: options.mode });
  if (options.simulateError) params.set("simulateError", "1");
  if (options.simulateAgentError) params.set("simulateAgentError", options.simulateAgentError);

  const timeoutSignal = AbortSignal.timeout(options.timeoutMs ?? RESEARCH_CLIENT_TIMEOUT_MS);
  const signal = options.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal;

  let response: Response;
  try {
    response = await fetch(`/api/research?${params}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...request, saveToHistory: options.saveToHistory === true }),
      signal,
    });
  } catch (err) {
    // User cancellation: let the caller ignore it.
    if (options.signal?.aborted) throw err;
    if (timeoutSignal.aborted) {
      throw new ResearchRequestError(
        pick(
          lang,
          "Araştırma 3 dakika içinde tamamlanamadı. Lütfen daha sonra tekrar deneyin.",
          "The research could not be completed within 3 minutes. Please try again later.",
        ),
        { code: "CLIENT_TIMEOUT" },
      );
    }
    throw new ResearchRequestError(
      pick(
        lang,
        "Sunucuya bağlanılamadı. İnternet bağlantınızı ve sunucunun çalıştığını kontrol edin.",
        "Could not reach the server. Check your internet connection and that the server is running.",
      ),
      { code: "NETWORK_ERROR" },
    );
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ResearchApiError | null;
    const retryAfter = Number(response.headers.get("Retry-After"));
    throw new ResearchRequestError(
      body?.error ??
        pick(
          lang,
          `Araştırma başarısız oldu (HTTP ${response.status}).`,
          `Research failed (HTTP ${response.status}).`,
        ),
      {
        code: body?.code,
        status: response.status,
        fieldErrors: body?.fieldErrors,
        retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
        retryToken: body?.retryToken,
      },
    );
  }

  return (await response.json()) as CompetitorResearchResult;
}

/** Translation of a finished result is one or a few model calls; well below this. */
export const TRANSLATE_CLIENT_TIMEOUT_MS = 120_000;

/**
 * Returns `result` in `language` (written text translated by the server with
 * Gemini; no new web search, no search credits; sources unchanged).
 */
export async function translateResearch(
  result: CompetitorResearchResult,
  language: Language,
  options: { signal?: AbortSignal } = {},
): Promise<CompetitorResearchResult> {
  const timeoutSignal = AbortSignal.timeout(TRANSLATE_CLIENT_TIMEOUT_MS);
  const signal = options.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal;

  let response: Response;
  try {
    response = await fetch(`/api/research/translate?lang=${language}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ result, language }),
      signal,
    });
  } catch (err) {
    if (options.signal?.aborted) throw err;
    throw new ResearchRequestError(
      timeoutSignal.aborted
        ? pick(language, "Çeviri zaman aşımına uğradı.", "The translation timed out.")
        : pick(language, "Sunucuya bağlanılamadı.", "Could not reach the server."),
      { code: timeoutSignal.aborted ? "CLIENT_TIMEOUT" : "NETWORK_ERROR" },
    );
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ResearchApiError | null;
    const retryAfter = Number(response.headers.get("Retry-After"));
    throw new ResearchRequestError(
      body?.error ?? pick(language, `Çeviri başarısız oldu (HTTP ${response.status}).`, `The translation failed (HTTP ${response.status}).`),
      {
        code: body?.code,
        status: response.status,
        retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
      },
    );
  }

  return (await response.json()) as CompetitorResearchResult;
}

interface RetryOptions {
  mode: ResearchMode;
  language?: Language;
  signal?: AbortSignal;
  timeoutMs?: number;
}

/**
 * Re-runs ONE failed agent with the search results of its failed attempt, using
 * the signed `retryToken` from `agentErrors`. No new web search happens, so no
 * search credits are used. Throws ResearchRequestError (with a fresh `retryToken`
 * when another retry is possible).
 */
export function retryAgent(agent: RetryAgent, retryToken: string, options: RetryOptions): Promise<RetryResponse> {
  return postRetry<RetryResponse>(agent, retryToken, options);
}

/** Like `retryAgent`, for a failed SWOT, interview or feasibility step (token from that step's error). */
export function retryStep(step: ResearchStep, retryToken: string, options: RetryOptions): Promise<StepRetryResponse> {
  return postRetry<StepRetryResponse>(step, retryToken, options);
}

async function postRetry<T>(target: RetryAgent | ResearchStep, retryToken: string, options: RetryOptions): Promise<T> {
  const lang = options.language ?? "tr";
  const timeoutSignal = AbortSignal.timeout(options.timeoutMs ?? RESEARCH_CLIENT_TIMEOUT_MS);
  const signal = options.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal;

  let response: Response;
  try {
    const params = new URLSearchParams({ mode: options.mode, retry: target, lang });
    response = await fetch(`/api/research?${params}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ retryToken }),
      signal,
    });
  } catch (err) {
    if (options.signal?.aborted) throw err;
    throw new ResearchRequestError(
      timeoutSignal.aborted
        ? pick(lang, "Tekrar deneme 2 dakika içinde tamamlanamadı.", "The retry did not finish within 2 minutes.")
        : pick(lang, "Sunucuya bağlanılamadı. İnternet bağlantınızı kontrol edin.", "Could not reach the server. Check your internet connection."),
      { code: timeoutSignal.aborted ? "CLIENT_TIMEOUT" : "NETWORK_ERROR", retryToken },
    );
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ResearchApiError | null;
    const retryAfter = Number(response.headers.get("Retry-After"));
    throw new ResearchRequestError(
      body?.error ??
        pick(
          lang,
          `Tekrar deneme başarısız oldu (HTTP ${response.status}).`,
          `The retry failed (HTTP ${response.status}).`,
        ),
      {
        code: body?.code,
        status: response.status,
        retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
        retryToken: body?.retryToken,
      },
    );
  }

  return (await response.json()) as T;
}
