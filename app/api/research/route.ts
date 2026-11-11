import { getResearchProvider } from "@/lib/research/providers";
import { buildCacheKey, getCachedResult, setCachedResult } from "@/lib/research/server/cache";
import { ResearchError, errorBody, isResearchError } from "@/lib/research/server/errors";
import { checkRateLimit, clientKey } from "@/lib/research/server/rate-limit";
import type {
  CompetitorResearchResult,
  ResearchApiError,
  ResearchErrorCode,
  ResearchMode,
} from "@/lib/research/types";
import { validateResearchRequest } from "@/lib/research/validation";

function errorResponse(
  code: ResearchErrorCode,
  options: { fieldErrors?: ResearchApiError["fieldErrors"]; retryAfterSeconds?: number } = {},
): Response {
  const err = new ResearchError(code);
  const headers = options.retryAfterSeconds
    ? { "Retry-After": String(options.retryAfterSeconds) }
    : undefined;
  return Response.json(errorBody(code, { fieldErrors: options.fieldErrors }), {
    status: err.httpStatus,
    headers,
  });
}

/** One summary line per request. Never logs the API key or the idea text. */
function logRequest(fields: Record<string, string | number | undefined>): void {
  const line = Object.entries(fields)
    .filter(([, value]) => value !== undefined && value !== "")
    .map(([key, value]) => `${key}=${value}`)
    .join(" ");
  console.info(`[research] ${line}`);
}

function resultLogFields(result: CompetitorResearchResult) {
  const sourceUrls = new Set(result.competitors.flatMap((c) => c.sources.map((s) => s.url)));
  return {
    model: result.meta?.model,
    resultStatus: result.status,
    competitors: result.competitors.length,
    sources: sourceUrls.size,
    tokens: result.meta?.tokenUsage?.totalTokens,
  };
}

/**
 * POST /api/research
 * Body: ResearchRequest → 200 CompetitorResearchResult | 4xx/5xx ResearchApiError
 * Error codes and messages: docs/BACKEND_GEMINI_TALIMAT.md, Bölüm 14.
 */
export async function POST(request: Request) {
  const startedAt = Date.now();

  // 1. Parse JSON.
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("INVALID_JSON");
  }

  // 2. Validate (shared with the browser; rejects Deep Analysis in Week 1).
  const { data, fieldErrors } = validateResearchRequest(body);
  if (!data) {
    return errorResponse("INVALID_REQUEST", { fieldErrors });
  }

  // 3. Demo-only switch so the error state can be shown in presentations.
  const url = new URL(request.url);
  if (process.env.NODE_ENV !== "production" && url.searchParams.get("simulateError") === "1") {
    await new Promise((resolve) => setTimeout(resolve, 800));
    return Response.json(
      { error: "Simüle edilmiş hata: araştırma servisine ulaşılamadı." } satisfies ResearchApiError,
      { status: 503 },
    );
  }

  // Mode chosen in the UI (?mode=live|demo). Missing → RESEARCH_PROVIDER as-is.
  const modeParam = url.searchParams.get("mode");
  const mode: ResearchMode | undefined =
    modeParam === "live" || modeParam === "demo" ? modeParam : undefined;

  // 4. Per-IP rate limit (protects the AI quota; demo data uses no quota).
  if (mode !== "demo") {
    const limit = checkRateLimit(clientKey(request.headers));
    if (!limit.allowed) {
      logRequest({ httpStatus: 429, code: "RATE_LIMITED", durationMs: Date.now() - startedAt });
      return errorResponse("RATE_LIMITED", { retryAfterSeconds: limit.retryAfterSeconds });
    }
  }

  let providerName = mode === "demo" ? "mock" : (process.env.RESEARCH_PROVIDER ?? "mock");
  try {
    const provider = getResearchProvider(mode);
    providerName = provider.name;

    // 5. Cache: the same request is not sent to the AI again within the TTL.
    const cacheKey = buildCacheKey(provider.name, data);
    const cached = getCachedResult(cacheKey);
    if (cached) {
      const result: CompetitorResearchResult = {
        ...cached,
        meta: { ...(cached.meta ?? { provider: provider.name }), cached: true },
      };
      logRequest({
        provider: provider.name,
        httpStatus: 200,
        cache: "hit",
        durationMs: Date.now() - startedAt,
        ...resultLogFields(result),
      });
      return Response.json(result);
    }

    // 6. Run the research.
    const result = await provider.runCompetitorResearch(data);

    // 7. Cache real results only (mock stays exactly as before).
    if (result.dataOrigin !== "mock") setCachedResult(cacheKey, result);
    logRequest({
      provider: provider.name,
      httpStatus: 200,
      cache: "miss",
      durationMs: Date.now() - startedAt,
      ...resultLogFields(result),
    });
    return Response.json(result);
  } catch (err) {
    // 8. Known errors keep their code; everything else is INTERNAL_ERROR.
    const known = isResearchError(err) ? err : null;
    const code: ResearchErrorCode = known?.code ?? "INTERNAL_ERROR";
    logRequest({
      provider: providerName,
      httpStatus: known?.httpStatus ?? 500,
      code,
      durationMs: Date.now() - startedAt,
      note: known?.logNote ? `"${known.logNote}"` : undefined,
    });
    // Full details (SDK message, stack) go to the server log only.
    if (!known || code === "INTERNAL_ERROR") console.error("Research provider failed:", err);
    else if (known.cause) console.warn(`[research] ${code} cause:`, known.cause);

    return errorResponse(code, { retryAfterSeconds: known?.retryAfterSeconds });
  }
}
