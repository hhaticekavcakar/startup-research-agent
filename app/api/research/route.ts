import type { GroundedSource } from "@/lib/ai/types";
import { isLanguage, type Language } from "@/lib/i18n";
import {
  isAnalysisEnabled,
  isGrantAgentEnabled,
  isMarketAgentEnabled,
  isPatentAgentEnabled,
  runResearch,
  runStep,
  toFailure,
  toStepFailure,
  withPartQuotes,
} from "@/lib/research/orchestrator";
import { countQuotes } from "@/lib/research/agents/quotes";
import { getResearchProvider, type ResearchProvider } from "@/lib/research/providers";
import { buildCacheKey, getCachedResult, setCachedResult } from "@/lib/research/server/cache";
import { ResearchError, errorBody, isResearchError } from "@/lib/research/server/errors";
import { checkRateLimit, clientKey } from "@/lib/research/server/rate-limit";
import { verifyRetryToken, verifyStepToken } from "@/lib/research/server/retry-token";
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
} from "@/lib/research/types";
import { validateResearchRequest } from "@/lib/research/validation";
import { saveResearch } from "@/lib/history/store";
import { UNLIMITED_QUOTA, consumeResearchCredit, refundResearchCredit } from "@/lib/history/quota";
import { isDeveloperEmail } from "@/lib/auth/developers";
import type { ResearchQuota } from "@/lib/research/types";
import type { AuthUser } from "@/lib/research/types";
import { isAuthEnabled } from "@/lib/supabase/config";
import { createSupabaseServerClient, getSessionUser } from "@/lib/supabase/server";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Real research (AI + search quota) needs a signed-in user when accounts are
 * on (Supabase configured). Demo data never does. Returns the user and their
 * Supabase client, or a 401 AUTH_REQUIRED response.
 */
async function requireUserForRealResearch(
  mode: ResearchMode | undefined,
  language: Language,
): Promise<
  | { ok: true; user: AuthUser | null; supabase: SupabaseClient | null }
  | { ok: false; response: Response }
> {
  const real = mode === "live" || (mode === undefined && (process.env.RESEARCH_PROVIDER ?? "mock") !== "mock");
  if (!real || !isAuthEnabled()) return { ok: true, user: null, supabase: null };

  const supabase = await createSupabaseServerClient();
  const user = await getSessionUser(supabase);
  if (!user) {
    logRequest({ httpStatus: 401, code: "AUTH_REQUIRED" });
    return { ok: false, response: errorResponse("AUTH_REQUIRED", { language }) };
  }
  return { ok: true, user, supabase };
}

/**
 * Saves a complete real result to the user's account history and adds
 * `historyId` (best effort). Privacy: only when the user turned on "save to my
 * account" (`saveToHistory: true` in the body) or is a developer (our test
 * history). Otherwise nothing about the research is stored on our servers.
 */
async function withHistory(
  result: CompetitorResearchResult,
  user: AuthUser | null,
  supabase: SupabaseClient | null,
  save: boolean,
): Promise<CompetitorResearchResult> {
  // Results with a failed agent are not saved (the client merges a later retry).
  if (!save || !user || !supabase || result.dataOrigin === "mock" || result.agentErrors) return result;
  const historyId = await saveResearch(supabase, user, result);
  return historyId ? { ...result, historyId } : result;
}

/** Language for messages: the body's `language`, else the `lang` query parameter, else Turkish. */
function requestLanguage(request: Request, body: unknown): Language {
  const fromBody = (body as { language?: unknown } | null)?.language;
  if (isLanguage(fromBody)) return fromBody;
  const fromQuery = new URL(request.url).searchParams.get("lang");
  return isLanguage(fromQuery) ? fromQuery : "tr";
}

function errorResponse(
  code: ResearchErrorCode,
  options: {
    fieldErrors?: ResearchApiError["fieldErrors"];
    retryAfterSeconds?: number;
    language?: Language;
  } = {},
): Response {
  const err = new ResearchError(code);
  const headers = options.retryAfterSeconds
    ? { "Retry-After": String(options.retryAfterSeconds) }
    : undefined;
  return Response.json(errorBody(code, { fieldErrors: options.fieldErrors }, options.language), {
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
  const market = result.market;
  const marketTokens = market?.meta?.tokenUsage?.totalTokens;
  const grantTokens = result.grant?.meta?.tokenUsage?.totalTokens;
  const patentTokens = result.patent?.meta?.tokenUsage?.totalTokens;
  const competitorTokens = result.meta?.tokenUsage?.totalTokens;
  const analysisTokens = result.analysis?.meta?.tokenUsage?.totalTokens;
  const interviewTokens = result.interviewMeta?.tokenUsage?.totalTokens;
  const feasibilityTokens = result.feasibility?.meta?.tokenUsage?.totalTokens;
  return {
    model: result.meta?.model,
    resultStatus: result.status,
    competitors: result.competitors.length,
    sources: sourceUrls.size,
    // Total of all agents and model-only steps (SWOT, interview, feasibility) that ran.
    tokens:
      competitorTokens === undefined &&
      marketTokens === undefined &&
      grantTokens === undefined &&
      patentTokens === undefined &&
      analysisTokens === undefined &&
      interviewTokens === undefined &&
      feasibilityTokens === undefined
        ? undefined
        : (competitorTokens ?? 0) +
          (marketTokens ?? 0) +
          (grantTokens ?? 0) +
          (patentTokens ?? 0) +
          (analysisTokens ?? 0) +
          (interviewTokens ?? 0) +
          (feasibilityTokens ?? 0),
    market: market ? market.status : undefined,
    marketSize: market ? market.marketSize.length : undefined,
    grantPrograms: result.grant ? result.grant.programs.length : undefined,
    patents: result.patent ? result.patent.patents.length : undefined,
    // e.g. "1/3": competitors with a source-backed revenue figure (absent when not searched).
    revenueFound: result.competitors.some((c) => c.revenue !== undefined)
      ? `${result.competitors.filter((c) => c.revenue).length}/${result.competitors.length}`
      : undefined,
    // e.g. "2/1/2/2": strengths/weaknesses/opportunities/threats; "error:CODE" when it failed.
    swot: result.analysis
      ? [result.analysis.strengths, result.analysis.weaknesses, result.analysis.opportunities, result.analysis.threats]
          .map((list) => list.length)
          .join("/")
      : result.analysisError
        ? `error:${result.analysisError.code}`
        : undefined,
    // Deep Analysis: sources with a verbatim quote, and interview questions (or "error:CODE").
    quotes: result.request.analysisType === "deep" ? countQuotes(result) : undefined,
    interview: result.interviewQuestions
      ? result.interviewQuestions.length
      : result.interviewError
        ? `error:${result.interviewError.code}`
        : undefined,
    // Deep Analysis: the verdict (viable/conditional/weak) or "error:CODE".
    feasibility:
      result.feasibility?.verdict ??
      (result.feasibilityError ? `error:${result.feasibilityError.code}` : undefined),
    agentErrors: result.agentErrors
      ? Object.entries(result.agentErrors)
          .map(([agent, failure]) => `${agent}:${failure.code}`)
          .join(",")
      : undefined,
  };
}

const AGENT_NAMES: readonly string[] = ["competitor", "market", "grant", "patent"] satisfies RetryAgent[];
const isAgentName = (value: string | null): value is RetryAgent => value !== null && AGENT_NAMES.includes(value);
const STEP_NAMES: readonly string[] = ["analysis", "interview", "feasibility"] satisfies ResearchStep[];
const isStepName = (value: string | null): value is ResearchStep => value !== null && STEP_NAMES.includes(value);

/** Development only: makes one agent or step fail on purpose so the partial-result UI can be shown. */
function withSimulatedFailure(
  provider: ResearchProvider,
  agent: SimulatedAgentError,
): ResearchProvider {
  const fail = async (): Promise<never> => {
    await new Promise((resolve) => setTimeout(resolve, 800));
    throw new ResearchError("UPSTREAM_ERROR", {
      logNote: `Simulated ${agent} agent failure (development only).`,
      // A pretend search result, so the retry button can be tried in development.
      retrySources: [
        { id: "S1", title: "Örnek kaynak", url: "https://example.com/", domain: "example.com" },
      ],
    });
  };
  return {
    ...provider,
    ...(agent === "market"
      ? { runMarketResearch: fail }
      : agent === "grant"
        ? { runGrantResearch: fail }
        : agent === "patent"
          ? { runPatentResearch: fail }
          : agent === "analysis"
            ? { runAnalysis: fail }
            : agent === "interview"
              ? { runInterview: fail }
              : agent === "feasibility"
                ? { runFeasibility: fail }
                : { runCompetitorResearch: fail }),
  };
}

/** The patent agent is optional in a provider, so a retry has to check for it. */
async function retryPatent(provider: ResearchProvider, request: ResearchRequest, sources: GroundedSource[]) {
  if (!provider.runPatentResearch) throw new ResearchError("INTERNAL_ERROR");
  return withPartQuotes(provider, request, "patent", await provider.runPatentResearch(request, sources));
}

/**
 * POST /api/research?retry=competitor|market|grant|patent  Body: { retryToken }
 * Re-runs ONE agent with the search results of its failed attempt (no new web
 * search, no search credits). The token is signed, so the results cannot be forged.
 */
async function handleRetry(
  request: Request,
  body: unknown,
  agent: RetryAgent,
  mode: ResearchMode | undefined,
  startedAt: number,
): Promise<Response> {
  const auth = await requireUserForRealResearch(mode, requestLanguage(request, body));
  if (!auth.ok) return auth.response;

  // Verify first: a valid token can then be handed back on 429, so the
  // client keeps its "Tekrar dene" button and can retry after the wait.
  const token = (body as { retryToken?: unknown } | null)?.retryToken;
  const verified = verifyRetryToken(token, agent);
  if (!verified) {
    logRequest({ httpStatus: 410, code: "RETRY_EXPIRED", retry: agent });
    return errorResponse("RETRY_EXPIRED", { language: requestLanguage(request, body) });
  }

  if (mode !== "demo") {
    const limit = checkRateLimit(clientKey(request.headers));
    if (!limit.allowed) {
      logRequest({ httpStatus: 429, code: "RATE_LIMITED", retry: agent });
      return Response.json(
        errorBody("RATE_LIMITED", { retryToken: token as string }, verified.request.language),
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } },
      );
    }
  }

  try {
    const provider = getResearchProvider(mode);
    const response: RetryResponse =
      agent === "competitor"
        ? {
            agent,
            competitor: withPartQuotes(
              provider,
              verified.request,
              agent,
              await provider.runCompetitorResearch(verified.request, verified.sources),
            ),
          }
        : agent === "market"
          ? {
              agent,
              market: withPartQuotes(
                provider,
                verified.request,
                agent,
                await provider.runMarketResearch(verified.request, verified.sources),
              ),
            }
          : agent === "grant"
            ? {
                agent,
                grant: withPartQuotes(
                  provider,
                  verified.request,
                  agent,
                  await provider.runGrantResearch(verified.request, verified.sources),
                ),
              }
            : { agent, patent: await retryPatent(provider, verified.request, verified.sources) };
    logRequest({
      provider: provider.name,
      httpStatus: 200,
      retry: agent,
      durationMs: Date.now() - startedAt,
    });
    return Response.json(response);
  } catch (err) {
    const failure = toFailure(agent, err, verified.request);
    logRequest({ httpStatus: 502, code: failure.code, retry: agent, durationMs: Date.now() - startedAt });
    const status = isResearchError(err) ? err.httpStatus : 500;
    return Response.json(errorBody(failure.code, { retryToken: failure.retryToken }, verified.request.language), {
      status,
      headers: failure.retryAfterSeconds
        ? { "Retry-After": String(failure.retryAfterSeconds) }
        : undefined,
    });
  }
}

/**
 * POST /api/research?retry=analysis|interview|feasibility  Body: { retryToken }
 * Runs ONE model-only step again on the report inside the signed token (no web
 * search, no credits). The report cannot be changed by the browser.
 */
async function handleStepRetry(
  request: Request,
  body: unknown,
  step: ResearchStep,
  mode: ResearchMode | undefined,
  startedAt: number,
): Promise<Response> {
  const auth = await requireUserForRealResearch(mode, requestLanguage(request, body));
  if (!auth.ok) return auth.response;

  const token = (body as { retryToken?: unknown } | null)?.retryToken;
  const report = verifyStepToken(token, step);
  if (!report) {
    logRequest({ httpStatus: 410, code: "RETRY_EXPIRED", retry: step });
    return errorResponse("RETRY_EXPIRED", { language: requestLanguage(request, body) });
  }
  const { language } = report.request;

  if (mode !== "demo") {
    const limit = checkRateLimit(clientKey(request.headers));
    if (!limit.allowed) {
      logRequest({ httpStatus: 429, code: "RATE_LIMITED", retry: step });
      return Response.json(errorBody("RATE_LIMITED", { retryToken: token as string }, language), {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      });
    }
  }

  try {
    const provider = getResearchProvider(mode);
    const response: StepRetryResponse = { step, ...(await runStep(provider, step, report)) };
    logRequest({ provider: provider.name, httpStatus: 200, retry: step, durationMs: Date.now() - startedAt });
    return Response.json(response);
  } catch (err) {
    const failure = toStepFailure(step, err, report);
    logRequest({ httpStatus: 502, code: failure.code, retry: step, durationMs: Date.now() - startedAt });
    return Response.json(errorBody(failure.code, { retryToken: failure.retryToken }, language), {
      status: isResearchError(err) ? err.httpStatus : 500,
      headers: failure.retryAfterSeconds ? { "Retry-After": String(failure.retryAfterSeconds) } : undefined,
    });
  }
}

/** Seconds. Leaves room for one wait on the AI service's per-minute limit. */
export const maxDuration = 180;

/**
 * POST /api/research
 * Body: ResearchRequest → 200 CompetitorResearchResult | 4xx/5xx ResearchApiError
 * Error codes and messages: docs/archive/BACKEND_GEMINI_TALIMAT.md, Bölüm 14.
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

  // Retry of one failed agent or step (see handleRetry and handleStepRetry).
  const retryParam = new URL(request.url).searchParams.get("retry");
  if (isAgentName(retryParam) || isStepName(retryParam)) {
    const modeValue = new URL(request.url).searchParams.get("mode");
    const retryMode = modeValue === "live" || modeValue === "demo" ? modeValue : undefined;
    return isStepName(retryParam)
      ? handleStepRetry(request, body, retryParam, retryMode, startedAt)
      : handleRetry(request, body, retryParam, retryMode, startedAt);
  }

  // 2. Validate (shared with the browser). Deep Analysis adds quotes and interview questions.
  const { data, fieldErrors } = validateResearchRequest(body);
  if (!data) {
    return errorResponse("INVALID_REQUEST", { fieldErrors, language: requestLanguage(request, body) });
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

  // Demo-only: fail exactly one agent or step (?simulateAgentError=market|competitor|grant|patent|analysis|interview|feasibility).
  const agentParam = url.searchParams.get("simulateAgentError");
  const simulatedAgent: SimulatedAgentError | undefined =
    process.env.NODE_ENV !== "production" && (isAgentName(agentParam) || isStepName(agentParam)) ? agentParam : undefined;

  // Mode chosen in the UI (?mode=live|demo). Missing → RESEARCH_PROVIDER as-is.
  const modeParam = url.searchParams.get("mode");
  const mode: ResearchMode | undefined =
    modeParam === "live" || modeParam === "demo" ? modeParam : undefined;

  // Sign-in check before the rate limit, so signed-out visitors use no quota.
  const auth = await requireUserForRealResearch(mode, data.language ?? "tr");
  if (!auth.ok) return auth.response;

  // 4. Per-IP rate limit (protects the AI quota; demo data uses no quota).
  if (mode !== "demo") {
    const limit = checkRateLimit(clientKey(request.headers));
    if (!limit.allowed) {
      logRequest({ httpStatus: 429, code: "RATE_LIMITED", durationMs: Date.now() - startedAt });
      return errorResponse("RATE_LIMITED", {
        retryAfterSeconds: limit.retryAfterSeconds,
        language: data.language,
      });
    }
  }

  // Developers: unlimited and always saved. Others: saved to the account only
  // when they turned on "save to my account" (off by default, privacy).
  const developer = isDeveloperEmail(auth.user?.email);
  const save = developer || (body as { saveToHistory?: unknown } | null)?.saveToHistory === true;
  // Set when a credit was used, so it can be refunded if the research fails completely.
  let usageId: number | null = null;

  let providerName = mode === "demo" ? "mock" : (process.env.RESEARCH_PROVIDER ?? "mock");
  try {
    const provider = getResearchProvider(mode);
    providerName = provider.name;

    // 5. Cache: the same request is not sent to the AI again within the TTL.
    //    Simulated failures always run, so a cached result cannot hide them.
    const cacheKey = buildCacheKey(provider.name, data);
    const cached = simulatedAgent ? null : getCachedResult(cacheKey);
    if (cached) {
      const result: CompetitorResearchResult = await withHistory(
        { ...cached, meta: { ...(cached.meta ?? { provider: provider.name }), cached: true } },
        auth.user,
        auth.supabase,
        save,
      );
      logRequest({
        provider: provider.name,
        httpStatus: 200,
        cache: "hit",
        durationMs: Date.now() - startedAt,
        ...resultLogFields(result),
      });
      return Response.json(result);
    }

    // 5b. Per-user credits: a real research by a signed-in user uses one
    //     (atomic in the database). Cache hits above and retries use none.
    //     If the check itself fails, refuse instead of running unlimited.
    let quota: ResearchQuota | undefined;
    if (developer && provider.name !== "mock") {
      quota = UNLIMITED_QUOTA;
    } else if (auth.user && auth.supabase && provider.name !== "mock") {
      let credit;
      try {
        credit = await consumeResearchCredit(auth.supabase);
      } catch (err) {
        console.error("[quota]", err instanceof Error ? err.message : err);
        logRequest({ httpStatus: 503, code: "AUTH_UNAVAILABLE", note: '"quota check failed (migration 002?)"' });
        return errorResponse("AUTH_UNAVAILABLE", { language: data.language });
      }
      if (!credit.allowed) {
        // A limit of 0 means a new sign-up the team has not approved yet (migration 004).
        const code = credit.quota.limit === 0 ? "ACCOUNT_PENDING" : "RESEARCH_LIMIT_REACHED";
        logRequest({ httpStatus: 403, code, used: credit.quota.used, limit: credit.quota.limit });
        return Response.json(
          errorBody(code, { quota: credit.quota }, data.language),
          { status: 403, headers: { "Cache-Control": "no-store" } },
        );
      }
      quota = credit.quota;
      usageId = credit.usageId;
    }

    // 6. Run the research: competitor, market, grant (and in Deep, patent) agents in parallel. If one
    //    fails, the other's results are still returned (see orchestrator).
    const result = await runResearch(
      simulatedAgent ? withSimulatedFailure(provider, simulatedAgent) : provider,
      data,
      {
        includeMarket: isMarketAgentEnabled(),
        includeGrant: isGrantAgentEnabled(),
        includePatent: isPatentAgentEnabled(),
        includeAnalysis: isAnalysisEnabled(),
      },
    );

    // 7. Cache real, complete results only: a result with a failed agent (or a
    //    failed SWOT, interview or feasibility step) must not be served again for the TTL.
    if (
      result.dataOrigin !== "mock" &&
      !result.agentErrors &&
      !result.analysisError &&
      !result.interviewError &&
      !result.feasibilityError
    ) {
      setCachedResult(cacheKey, result);
    }

    // 8. Signed-in users: save to their history (adds `historyId`).
    const saved = await withHistory(result, auth.user, auth.supabase, save);
    logRequest({
      provider: provider.name,
      httpStatus: 200,
      cache: "miss",
      durationMs: Date.now() - startedAt,
      saved: saved.historyId ? "yes" : undefined,
      credits: quota ? (quota.unlimited ? "developer" : `${quota.used}/${quota.limit}`) : undefined,
      ...resultLogFields(result),
    });
    // `quota` is per-request (not saved, not cached): credits left after this research.
    return Response.json(quota ? { ...saved, quota } : saved);
  } catch (err) {
    // 8. Known errors keep their code; everything else is INTERNAL_ERROR.
    const known = isResearchError(err) ? err : null;
    const code: ResearchErrorCode = known?.code ?? "INTERNAL_ERROR";
    // The whole request failed with no result: give the credit back.
    const refunded = usageId ? await refundResearchCredit(usageId) : false;
    logRequest({
      provider: providerName,
      httpStatus: known?.httpStatus ?? 500,
      code,
      durationMs: Date.now() - startedAt,
      refunded: usageId ? (refunded ? "yes" : "no") : undefined,
      note: known?.logNote ? `"${known.logNote}"` : undefined,
    });
    // Full details (SDK message, stack) go to the server log only.
    if (!known || code === "INTERNAL_ERROR") console.error("Research provider failed:", err);
    else if (known.cause) console.warn(`[research] ${code} cause:`, known.cause);

    return errorResponse(code, {
      retryAfterSeconds: known?.retryAfterSeconds,
      language: data.language,
    });
  }
}
