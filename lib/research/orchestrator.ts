import "server-only";

import type { ResearchProvider } from "./providers/types";
import { pick } from "../i18n";
import { errorMessage, isResearchError } from "./server/errors";
import { issueRetryToken } from "./server/retry-token";
import type {
  AgentErrors,
  AgentFailure,
  CompetitorResearchResult,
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

type AgentName = "competitor" | "market";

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

/** Result shape when only the market agent succeeded: no competitors, status "failed". */
function competitorFailedResult(
  provider: ResearchProvider,
  request: ResearchRequest,
  market: MarketResearchResult,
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
    meta: market.meta,
  };
}

/** Runs an agent so that a synchronous throw also becomes a rejected promise. */
async function attempt<T>(run: () => Promise<T>): Promise<T> {
  return run();
}

/**
 * Runs the competitor and market agents in parallel and combines the results
 * into the API response (the competitor result plus `market` / `agentErrors`).
 *
 *  - Both succeed → competitor result with `market`.
 *  - One fails → the other one's results are still returned (HTTP 200) and the
 *    failure is reported in `agentErrors`.
 *  - Both fail (or the market agent is off and the competitor agent fails) →
 *    throws the competitor agent's error, exactly as before the market agent.
 */
export async function runResearch(
  provider: ResearchProvider,
  request: ResearchRequest,
  options: { includeMarket?: boolean } = {},
): Promise<CompetitorResearchResult> {
  const includeMarket = options.includeMarket ?? true;

  const [competitorOutcome, marketOutcome] = await Promise.allSettled([
    attempt(() => provider.runCompetitorResearch(request)),
    includeMarket ? attempt(() => provider.runMarketResearch(request)) : Promise.resolve(undefined),
  ]);

  const agentErrors: AgentErrors = {};
  let market: MarketResearchResult | undefined;
  if (marketOutcome.status === "fulfilled") {
    market = marketOutcome.value;
  } else {
    agentErrors.market = toFailure("market", marketOutcome.reason, request);
  }

  let result: CompetitorResearchResult;
  if (competitorOutcome.status === "fulfilled") {
    result = competitorOutcome.value;
  } else if (market) {
    agentErrors.competitor = toFailure("competitor", competitorOutcome.reason, request);
    result = competitorFailedResult(provider, request, market);
  } else {
    // Nothing to show: keep the pre-market behavior (the route maps this error).
    throw competitorOutcome.reason;
  }

  return {
    ...result,
    ...(market ? { market } : {}),
    ...(agentErrors.competitor || agentErrors.market ? { agentErrors } : {}),
  };
}
