import "server-only";

import type { ResearchProvider } from "./providers/types";
import { pick } from "../i18n";
import { addQuotes, quoteCompetitorPart, quoteGrant, quoteMarket } from "./agents/quotes";
import { addMissing, noAnalysisMessage, noFeasibilityMessage, noInterviewMessage } from "./agents/shared";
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

/** Deep Analysis adds verbatim source quotes and customer interview questions. */
export function isDeep(request: ResearchRequest): boolean {
  return request.analysisType === "deep";
}

/** Deep only: quotes from the search text this request's agents read (never searches). */
export function withQuotes(
  provider: ResearchProvider,
  result: CompetitorResearchResult,
): CompetitorResearchResult {
  if (!isDeep(result.request) || typeof provider.snippetsFor !== "function") return result;
  return addQuotes(result, provider.snippetsFor(result.request));
}

/** Deep only: quotes for one retried agent's result (retry route). */
export function withPartQuotes<T extends CompetitorResearchResult | MarketResearchResult | GrantResearchResult>(
  provider: ResearchProvider,
  request: ResearchRequest,
  agent: AgentName,
  part: T,
): T {
  if (!isDeep(request) || typeof provider.snippetsFor !== "function") return part;
  const snippets = provider.snippetsFor(request);
  if (snippets.size === 0) return part;
  if (agent === "market") return quoteMarket(part as MarketResearchResult, snippets) as T;
  if (agent === "grant") return quoteGrant(part as GrantResearchResult, snippets) as T;
  return quoteCompetitorPart(part as CompetitorResearchResult, snippets) as T;
}

type InterviewStep = Pick<CompetitorResearchResult, "interviewQuestions" | "interviewError" | "interviewMeta"> & {
  missing?: string;
};

/**
 * Deep only: customer interview questions. Never throws: a failure becomes
 * `interviewError` and the report stays as it is.
 */
export async function runInterviewStep(
  provider: ResearchProvider,
  result: CompetitorResearchResult,
): Promise<InterviewStep> {
  const request = result.request;
  if (typeof provider.runInterview !== "function") return {};
  const startedAt = Date.now();
  try {
    const outcome = await provider.runInterview(result);
    if (!outcome) return { missing: noInterviewMessage(request.language ?? "tr") };
    return {
      interviewQuestions: outcome.questions,
      interviewMeta: {
        provider: provider.name,
        tokenUsage: outcome.usage,
        durationMs: Date.now() - startedAt,
        cached: false,
      },
    };
  } catch (err) {
    if (isResearchError(err)) {
      const note = err.logNote ? ` note="${err.logNote}"` : "";
      console.warn(`[research] step=interview failed code=${err.code}${note}`);
      return {
        interviewError: {
          code: err.code,
          message: errorMessage(err.code, request.language),
          retryAfterSeconds: err.retryAfterSeconds,
        },
      };
    }
    console.error('Research step "interview" failed:', err);
    return {
      interviewError: { code: "INTERNAL_ERROR", message: errorMessage("INTERNAL_ERROR", request.language) },
    };
  }
}

type FeasibilityStep = Pick<CompetitorResearchResult, "feasibility" | "feasibilityError"> & {
  missing?: string;
};

/**
 * Deep only: feasibility report. Never throws: a failure becomes
 * `feasibilityError` and the report stays as it is.
 */
export async function runFeasibilityStep(
  provider: ResearchProvider,
  result: CompetitorResearchResult,
): Promise<FeasibilityStep> {
  const request = result.request;
  if (typeof provider.runFeasibility !== "function") return {};
  try {
    const feasibility = await provider.runFeasibility(result);
    return feasibility ? { feasibility } : { missing: noFeasibilityMessage(request.language ?? "tr") };
  } catch (err) {
    if (isResearchError(err)) {
      const note = err.logNote ? ` note="${err.logNote}"` : "";
      console.warn(`[research] step=feasibility failed code=${err.code}${note}`);
      return {
        feasibilityError: {
          code: err.code,
          message: errorMessage(err.code, request.language),
          retryAfterSeconds: err.retryAfterSeconds,
        },
      };
    }
    console.error('Research step "feasibility" failed:', err);
    return {
      feasibilityError: { code: "INTERNAL_ERROR", message: errorMessage("INTERNAL_ERROR", request.language) },
    };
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
  // Deep Analysis: quotes first (no model call), then the SWOT, interview
  // and feasibility steps in parallel. All read the same finished report; none searches.
  const deep = isDeep(request);
  const quoted = deep ? withQuotes(provider, combined) : combined;
  const [analyzed, interview, feasibility] = await Promise.all([
    includeAnalysis ? addAnalysis(provider, quoted) : Promise.resolve(quoted),
    deep ? runInterviewStep(provider, quoted) : Promise.resolve<InterviewStep>({}),
    deep ? runFeasibilityStep(provider, quoted) : Promise.resolve<FeasibilityStep>({}),
  ]);
  const { missing: noQuestions, ...interviewFields } = interview;
  const { missing: noFeasibility, ...feasibilityFields } = feasibility;
  const missingData = [...analyzed.missingData];
  if (noQuestions) addMissing(missingData, noQuestions);
  if (noFeasibility) addMissing(missingData, noFeasibility);
  return { ...analyzed, ...interviewFields, ...feasibilityFields, missingData };
}
