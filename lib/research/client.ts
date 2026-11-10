import type {
  CompetitorResearchResult,
  ResearchApiError,
  ResearchRequest,
} from "./types";

export class ResearchRequestError extends Error {
  constructor(
    message: string,
    readonly fieldErrors?: ResearchApiError["fieldErrors"],
  ) {
    super(message);
    this.name = "ResearchRequestError";
  }
}

/**
 * Browser-side entry point for starting a research run. UI components call
 * this and never talk to a provider directly.
 */
export async function startResearch(
  request: ResearchRequest,
  options: { simulateError?: boolean; signal?: AbortSignal } = {},
): Promise<CompetitorResearchResult> {
  const endpoint = options.simulateError ? "/api/research?simulateError=1" : "/api/research";

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal: options.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") throw err;
    throw new ResearchRequestError("Sunucuya bağlanılamadı. İnternet bağlantınızı kontrol edin.");
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ResearchApiError | null;
    throw new ResearchRequestError(
      body?.error ?? `Araştırma başarısız oldu (HTTP ${response.status}).`,
      body?.fieldErrors,
    );
  }

  return (await response.json()) as CompetitorResearchResult;
}
