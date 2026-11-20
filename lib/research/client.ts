import type {
  CompetitorResearchResult,
  ResearchApiError,
  ResearchErrorCode,
  ResearchMode,
  ResearchRequest,
  RetryAgent,
  RetryResponse,
  SimulatedAgentError,
} from "./types";

/** Real research usually takes 15–40 s; the server's own timeouts are below this. */
export const RESEARCH_CLIENT_TIMEOUT_MS = 120_000;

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
    /** Aborts the request (e.g. user pressed "İptal"). */
    signal?: AbortSignal;
    timeoutMs?: number;
  },
): Promise<CompetitorResearchResult> {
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
      body: JSON.stringify(request),
      signal,
    });
  } catch (err) {
    // User cancellation: let the caller ignore it.
    if (options.signal?.aborted) throw err;
    if (timeoutSignal.aborted) {
      throw new ResearchRequestError(
        "Araştırma 2 dakika içinde tamamlanamadı. Lütfen daha sonra tekrar deneyin.",
        { code: "CLIENT_TIMEOUT" },
      );
    }
    throw new ResearchRequestError(
      "Sunucuya bağlanılamadı. İnternet bağlantınızı ve sunucunun çalıştığını kontrol edin.",
      { code: "NETWORK_ERROR" },
    );
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ResearchApiError | null;
    const retryAfter = Number(response.headers.get("Retry-After"));
    throw new ResearchRequestError(
      body?.error ?? `Araştırma başarısız oldu (HTTP ${response.status}).`,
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

/**
 * Re-runs ONE failed agent with the search results of its failed attempt, using
 * the signed `retryToken` from `agentErrors`. No new web search happens, so no
 * search credits are used. Throws ResearchRequestError (with a fresh `retryToken`
 * when another retry is possible).
 */
export async function retryAgent(
  agent: RetryAgent,
  retryToken: string,
  options: { mode: ResearchMode; signal?: AbortSignal; timeoutMs?: number },
): Promise<RetryResponse> {
  const timeoutSignal = AbortSignal.timeout(options.timeoutMs ?? RESEARCH_CLIENT_TIMEOUT_MS);
  const signal = options.signal ? AbortSignal.any([options.signal, timeoutSignal]) : timeoutSignal;

  let response: Response;
  try {
    response = await fetch(`/api/research?${new URLSearchParams({ mode: options.mode, retry: agent })}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ retryToken }),
      signal,
    });
  } catch (err) {
    if (options.signal?.aborted) throw err;
    throw new ResearchRequestError(
      timeoutSignal.aborted
        ? "Tekrar deneme 2 dakika içinde tamamlanamadı."
        : "Sunucuya bağlanılamadı. İnternet bağlantınızı kontrol edin.",
      { code: timeoutSignal.aborted ? "CLIENT_TIMEOUT" : "NETWORK_ERROR", retryToken },
    );
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ResearchApiError | null;
    const retryAfter = Number(response.headers.get("Retry-After"));
    throw new ResearchRequestError(
      body?.error ?? `Tekrar deneme başarısız oldu (HTTP ${response.status}).`,
      {
        code: body?.code,
        status: response.status,
        retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
        retryToken: body?.retryToken,
      },
    );
  }

  return (await response.json()) as RetryResponse;
}
