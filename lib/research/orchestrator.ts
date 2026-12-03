import "server-only";

import type { ResearchProvider } from "./providers/types";
import { pick } from "../i18n";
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
 */
export async function runResearch(
  provider: ResearchProvider,
  request: ResearchRequest,
  options: { includeMarket?: boolean; includeGrant?: boolean } = {},
): Promise<CompetitorResearchResult> {
  const includeMarket = options.includeMarket ?? true;
  const includeGrant = options.includeGrant ?? true;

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

  return {
    ...result,
    ...(market ? { market } : {}),
    ...(grant ? { grant } : {}),
    ...(agentErrors.competitor || agentErrors.market || agentErrors.grant ? { agentErrors } : {}),
  };
}
