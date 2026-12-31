import "server-only";

import type { ResearchProvider } from "./providers/types";
import { pick } from "../i18n";
import { addQuotes, quoteCompetitorPart, quoteGrant, quoteMarket, quotePatent } from "./agents/quotes";
import { addMissing, noAnalysisMessage, noFeasibilityMessage, noInterviewMessage } from "./agents/shared";
import { errorMessage, isResearchError } from "./server/errors";
import { issueRetryToken, issueStepToken } from "./server/retry-token";
import { STEP_ERROR_FIELD } from "./types";
import type {
  AgentErrors,
  AgentFailure,
  CompetitorResearchResult,
  GrantResearchResult,
  MarketResearchResult,
  PatentResearchResult,
  ResearchRequest,
  ResearchStep,
  RetryAgent,
  StepOutput,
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

/**
 * The Patent Research Agent runs in Deep Analysis only: one web search (1
 * Tavily credit) and 2 model calls. Set RESEARCH_PATENT_AGENT=off to turn it off.
 */
export function isPatentAgentEnabled(): boolean {
  return process.env.RESEARCH_PATENT_AGENT?.trim().toLowerCase() !== "off";
}

type AgentName = RetryAgent;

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

/** Result shape when the competitor agent failed but another one succeeded: no competitors, status "failed". */
function competitorFailedResult(
  provider: ResearchProvider,
  request: ResearchRequest,
  other: MarketResearchResult | GrantResearchResult | PatentResearchResult,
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
 * Turns the error of a model-only step into the failure info the client may
 * see. The signed `retryToken` lets the client run just this step again on the
 * same report (no web search, no credits).
 */
export function toStepFailure(step: ResearchStep, err: unknown, report: CompetitorResearchResult): AgentFailure {
  const { language } = report.request;
  if (!isResearchError(err)) {
    console.error(`Research step "${step}" failed:`, err);
    return { code: "INTERNAL_ERROR", message: errorMessage("INTERNAL_ERROR", language) };
  }
  const note = err.logNote ? ` note="${err.logNote}"` : "";
  console.warn(`[research] step=${step} failed code=${err.code}${note}`);
  const retryToken = issueStepToken(step, report);
  return {
    code: err.code,
    message: errorMessage(err.code, language),
    retryAfterSeconds: err.retryAfterSeconds,
    ...(retryToken ? { retryToken } : {}),
  };
}

/**
 * Runs one model-only step on a finished report and returns what it adds.
 * Empty when the provider does not have the step (e.g. a test double). Throws
 * when the step fails.
 */
export async function runStep(
  provider: ResearchProvider,
  step: ResearchStep,
  report: CompetitorResearchResult,
): Promise<StepOutput> {
  const language = report.request.language ?? "tr";
  if (step === "analysis") {
    if (typeof provider.runAnalysis !== "function") return {};
    const analysis = await provider.runAnalysis(report);
    return analysis ? { analysis } : { missing: noAnalysisMessage(language) };
  }
  if (step === "feasibility") {
    if (typeof provider.runFeasibility !== "function") return {};
    const feasibility = await provider.runFeasibility(report);
    return feasibility ? { feasibility } : { missing: noFeasibilityMessage(language) };
  }
  if (typeof provider.runInterview !== "function") return {};
  const startedAt = Date.now();
  const outcome = await provider.runInterview(report);
  if (!outcome) return { missing: noInterviewMessage(language) };
  return {
    interviewQuestions: outcome.questions,
    interviewMeta: {
      provider: provider.name,
      tokenUsage: outcome.usage,
      durationMs: Date.now() - startedAt,
      cached: false,
    },
  };
}

/** Like `runStep`, but never throws: a failure is reported in the step's error field. */
async function tryStep(
  provider: ResearchProvider,
  step: ResearchStep,
  report: CompetitorResearchResult,
): Promise<StepOutput & Partial<Pick<CompetitorResearchResult, (typeof STEP_ERROR_FIELD)[ResearchStep]>>> {
  try {
    return await runStep(provider, step, report);
  } catch (err) {
    return { [STEP_ERROR_FIELD[step]]: toStepFailure(step, err, report) };
  }
}

/** Adds the output of finished steps to the report. */
function withSteps(
  report: CompetitorResearchResult,
  outputs: Awaited<ReturnType<typeof tryStep>>[],
): CompetitorResearchResult {
  const missingData = [...report.missingData];
  let next = report;
  for (const { missing, ...fields } of outputs) {
    if (missing) addMissing(missingData, missing);
    next = { ...next, ...fields };
  }
  return { ...next, missingData };
}

/**
 * Adds the SWOT step to a finished result. Never throws: a failure is
 * reported in `analysisError` and the report itself stays as it is.
 */
export async function addAnalysis(
  provider: ResearchProvider,
  result: CompetitorResearchResult,
): Promise<CompetitorResearchResult> {
  return withSteps(result, [await tryStep(provider, "analysis", result)]);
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
export function withPartQuotes<T extends CompetitorResearchResult | MarketResearchResult | GrantResearchResult | PatentResearchResult>(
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
  if (agent === "patent") return quotePatent(part as PatentResearchResult, snippets) as T;
  return quoteCompetitorPart(part as CompetitorResearchResult, snippets) as T;
}

/** Runs an agent so that a synchronous throw also becomes a rejected promise. */
async function attempt<T>(run: () => Promise<T>): Promise<T> {
  return run();
}

/**
 * Runs the competitor, market and grant agents (and, in Deep Analysis, the
 * patent agent) in parallel and combines the results into the API response (the
 * competitor result plus `market`, `grant`, `patent` and `agentErrors`).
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
  options: { includeMarket?: boolean; includeGrant?: boolean; includePatent?: boolean; includeAnalysis?: boolean } = {},
): Promise<CompetitorResearchResult> {
  const includeMarket = options.includeMarket ?? true;
  const includeGrant = options.includeGrant ?? true;
  // Deep only; a provider without the agent (e.g. a test double) has no patent part.
  const includePatent = (options.includePatent ?? true) && isDeep(request);
  const includeAnalysis = options.includeAnalysis ?? true;

  const [competitorOutcome, marketOutcome, grantOutcome, patentOutcome] = await Promise.allSettled([
    attempt(() => provider.runCompetitorResearch(request)),
    includeMarket ? attempt(() => provider.runMarketResearch(request)) : Promise.resolve(undefined),
    includeGrant ? attempt(() => provider.runGrantResearch(request)) : Promise.resolve(undefined),
    includePatent ? attempt(async () => provider.runPatentResearch?.(request)) : Promise.resolve(undefined),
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
  let patent: PatentResearchResult | undefined;
  if (patentOutcome.status === "fulfilled") {
    patent = patentOutcome.value;
  } else {
    agentErrors.patent = toFailure("patent", patentOutcome.reason, request);
  }

  const other = market ?? grant ?? patent;
  let result: CompetitorResearchResult;
  if (competitorOutcome.status === "fulfilled") {
    result = competitorOutcome.value;
  } else if (other) {
    agentErrors.competitor = toFailure("competitor", competitorOutcome.reason, request);
    result = competitorFailedResult(provider, request, other);
  } else {
    // Nothing to show: keep the single-agent behavior (the route maps this error).
    throw competitorOutcome.reason;
  }

  const combined: CompetitorResearchResult = {
    ...result,
    ...(market ? { market } : {}),
    ...(grant ? { grant } : {}),
    ...(patent ? { patent } : {}),
    ...(Object.keys(agentErrors).length > 0 ? { agentErrors } : {}),
  };
  // Deep Analysis: quotes first (no model call), then the SWOT, interview
  // and feasibility steps in parallel. All read the same finished report; none searches.
  const deep = isDeep(request);
  const quoted = deep ? withQuotes(provider, combined) : combined;
  const steps: ResearchStep[] = [
    ...(includeAnalysis ? (["analysis"] as const) : []),
    ...(deep ? (["interview", "feasibility"] as const) : []),
  ];
  return withSteps(quoted, await Promise.all(steps.map((step) => tryStep(provider, step, quoted))));
}
