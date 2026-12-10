import "server-only";

import type { ResearchProvider } from "./providers/types";
import { pick } from "../i18n";
import { addMissing, noAnalysisMessage } from "./agents/shared";
import { errorMessage, isResearchError } from "./server/errors";
import { issueRetryToken } from "./server/retry-token";
import type {
  AgentErrors,
  AgentFailure,
  CompetitorResearchResult,
  GrantResearchResult,
  MarketResearchResult,
  ResearchRequest,
} from "./types";

/**
 * The Market Research Agent costs extra web searches and model calls. Set
 * RESEARCH_MARKET_AGENT=off to run the competitor agent only.
 */
export function isMarketAgentEnabled(): boolean {
  return process.env.RESEARCH_MARKET_AGENT?.trim().toLowerCase() !== "off";
}

/**
 * The Grant Research Agent also costs extra web searches and model calls. Set
 * RESEARCH_GRANT_AGENT=off to turn it off.
 */
export function isGrantAgentEnabled(): boolean {
  return process.env.RESEARCH_GRANT_AGENT?.trim().toLowerCase() !== "off";
}

/**
 * The SWOT + Opportunity & Risk Matrix step (one model call, no web search).
 * Set RESEARCH_SWOT=off to skip it.
 */
export function isAnalysisEnabled(): boolean {
  return process.env.RESEARCH_SWOT?.trim().toLowerCase() !== "off";
}

type AgentName = "competitor" | "market" | "grant";

/**
 * Turns an agent error into the failure info the client may see; details stay
 * in the log. When the web search had already worked, a signed `retryToken`
 * lets the client re-run just this agent without searching again.
 */
export function toFailure(agent: AgentName, err: unknown, request: ResearchRequest): AgentFailure {
  if (isResearchError(err)) {
    const note = err.logNote ? ` note="${err.logNote}"` : "";
    console.warn(`[research] agent=${agent} failed code=${err.code}${note}`);
    if (err.cause) console.warn(`[research] agent=${agent} cause:`, err.cause);
    const retryToken = issueRetryToken(agent, request, err.retrySources);
    return {
      code: err.code,
      message: errorMessage(err.code, request.language),
      retryAfterSeconds: err.retryAfterSeconds,
      ...(retryToken ? { retryToken } : {}),
    };
  }
  console.error(`Research agent "${agent}" failed:`, err);
  return { code: "INTERNAL_ERROR", message: errorMessage("INTERNAL_ERROR", request.language) };
}

/** Result shape when only the market and/or grant agent succeeded: no competitors, status "failed". */
function competitorFailedResult(
  provider: ResearchProvider,
  request: ResearchRequest,
  other: MarketResearchResult | GrantResearchResult,
): CompetitorResearchResult {
  return {
    id: crypto.randomUUID(),
    request,
    status: "failed",
    dataOrigin: provider.name === "mock" ? "mock" : "ai-generated",
    summary: pick(
      request.language ?? "tr",
      "Rakip araştırması tamamlanamadı.",
      "Competitor research could not be completed.",
    ),
    competitors: [],
    // The failure itself is reported in `agentErrors.competitor`.
    missingData: [],
    generatedAt: new Date().toISOString(),
    meta: other.meta,
  };
}

/**
 * Adds the SWOT step to a finished result. Never throws: a failure is
 * reported in `analysisError` and the report itself stays as it is.
 */
export async function addAnalysis(
  provider: ResearchProvider,
  result: CompetitorResearchResult,
): Promise<CompetitorResearchResult> {
  const request = result.request;
  // A provider written before Week 5 (e.g. a test double) has no SWOT step.
  if (typeof provider.runAnalysis !== "function") return result;
  try {
    const analysis = await provider.runAnalysis(result);
    if (analysis) return { ...result, analysis };
    const missingData = [...result.missingData];
    addMissing(missingData, noAnalysisMessage(request.language ?? "tr"));
    return { ...result, missingData };
  } catch (err) {
    let failure: AgentFailure;
    if (isResearchError(err)) {
      const note = err.logNote ? ` note="${err.logNote}"` : "";
      console.warn(`[research] step=analysis failed code=${err.code}${note}`);
      failure = {
        code: err.code,
        message: errorMessage(err.code, request.language),
        retryAfterSeconds: err.retryAfterSeconds,
      };
    } else {
      console.error("Research step \"analysis\" failed:", err);
      failure = { code: "INTERNAL_ERROR", message: errorMessage("INTERNAL_ERROR", request.language) };
    }
    return { ...result, analysisError: failure };
  }
}

/** Runs an agent so that a synchronous throw also becomes a rejected promise. */
async function attempt<T>(run: () => Promise<T>): Promise<T> {
  return run();
}

/**
 * Runs the competitor, market and grant agents in parallel and combines the
 * results into the API response (the competitor result plus `market`, `grant`
 * and `agentErrors`).
 *
 *  - All succeed → competitor result with `market` and `grant`.
 *  - Some fail → the others' results are still returned (HTTP 200) and each
 *    failure is reported in `agentErrors`.
 *  - All fail (or the others are off and the competitor agent fails) → throws
 *    the competitor agent's error, exactly as before the extra agents.
 *
 * Then (Week 5) the SWOT step reads whatever the agents delivered and adds
 * `analysis` (or `analysisError`); see `addAnalysis`.
 */
export async function runResearch(
  provider: ResearchProvider,
  request: ResearchRequest,
  options: { includeMarket?: boolean; includeGrant?: boolean; includeAnalysis?: boolean } = {},
): Promise<CompetitorResearchResult> {
  const includeMarket = options.includeMarket ?? true;
  const includeGrant = options.includeGrant ?? true;
  const includeAnalysis = options.includeAnalysis ?? true;

  const [competitorOutcome, marketOutcome, grantOutcome] = await Promise.allSettled([
    attempt(() => provider.runCompetitorResearch(request)),
    includeMarket ? attempt(() => provider.runMarketResearch(request)) : Promise.resolve(undefined),
    includeGrant ? attempt(() => provider.runGrantResearch(request)) : Promise.resolve(undefined),
  ]);

  const agentErrors: AgentErrors = {};
  let market: MarketResearchResult | undefined;
  if (marketOutcome.status === "fulfilled") {
    market = marketOutcome.value;
  } else {
    agentErrors.market = toFailure("market", marketOutcome.reason, request);
  }
  let grant: GrantResearchResult | undefined;
  if (grantOutcome.status === "fulfilled") {
    grant = grantOutcome.value;
  } else {
    agentErrors.grant = toFailure("grant", grantOutcome.reason, request);
  }

  let result: CompetitorResearchResult;
  if (competitorOutcome.status === "fulfilled") {
    result = competitorOutcome.value;
  } else if (market || grant) {
    agentErrors.competitor = toFailure("competitor", competitorOutcome.reason, request);
    result = competitorFailedResult(provider, request, (market ?? grant)!);
  } else {
    // Nothing to show: keep the single-agent behavior (the route maps this error).
    throw competitorOutcome.reason;
  }

  const combined: CompetitorResearchResult = {
    ...result,
    ...(market ? { market } : {}),
    ...(grant ? { grant } : {}),
    ...(agentErrors.competitor || agentErrors.market || agentErrors.grant ? { agentErrors } : {}),
  };
  return includeAnalysis ? addAnalysis(provider, combined) : combined;
}
