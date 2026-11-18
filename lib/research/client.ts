import type {
  CompetitorResearchResult,
  ResearchApiError,
  ResearchErrorCode,
  ResearchMode,
  ResearchRequest,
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

  constructor(
    message: string,
    details: {
      code?: ClientErrorCode;
      status?: number;
      fieldErrors?: ResearchApiError["fieldErrors"];
      retryAfterSeconds?: number;
    } = {},
  ) {
    super(message);
    this.name = "ResearchRequestError";
    this.code = details.code;
    this.status = details.status;
    this.fieldErrors = details.fieldErrors;
    this.retryAfterSeconds = details.retryAfterSeconds;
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
      },
    );
  }

  return (await response.json()) as CompetitorResearchResult;
}
