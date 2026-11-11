import "server-only";

import type { AiResearchModel, StructuredJsonResult, TokenUsage } from "../../../ai/types";
import { getMarketLabel } from "../../options";
import { isResearchError } from "../../server/errors";
import type { CompetitorResearchResult, ResearchRequest, TargetMarket } from "../../types";
import { normalizeCompetitorResult } from "./normalize";
import {
  buildGroundedResearchPrompt,
  buildSearchQueries,
  buildStructuringPrompt,
} from "./prompts";
import { COMPETITOR_RESPONSE_SCHEMA } from "./schema";

/** Country hint for web search (Tavily format). Europe/global: no hint. */
const SEARCH_COUNTRY: Record<TargetMarket, string | undefined> = {
  turkiye: "turkey",
  usa: "united states",
  europe: undefined,
  global: undefined,
};

function addUsage(a?: TokenUsage, b?: TokenUsage): TokenUsage | undefined {
  if (!a) return b;
  if (!b) return a;
  const sum = (x?: number, y?: number) =>
    x === undefined && y === undefined ? undefined : (x ?? 0) + (y ?? 0);
  return {
    inputTokens: sum(a.inputTokens, b.inputTokens),
    outputTokens: sum(a.outputTokens, b.outputTokens),
    totalTokens: sum(a.totalTokens, b.totalTokens),
  };
}

/**
 * Competitor Research Agent (Week 1).
 *
 * Step 1: grounded research → free-text notes + real sources (S1..Sn).
 * Step 2: structuring → JSON that references sources only by id.
 * Then normalize → CompetitorResearchResult with URLs mapped by the backend.
 *
 * Depends only on AiResearchModel, so another provider can be plugged in.
 * At most 2 model calls (+1 retry of step 2 if its JSON is invalid).
 */
export async function runCompetitorResearch(
  request: ResearchRequest,
  model: AiResearchModel,
): Promise<CompetitorResearchResult> {
  const startedAt = Date.now();
  const marketLabel = getMarketLabel(request.targetMarket);

  const research = await model.groundedResearch(
    buildGroundedResearchPrompt(request.idea, marketLabel),
    {
      searchQueries: buildSearchQueries(
        request.idea,
        marketLabel,
        request.targetMarket === "global",
      ),
      country: SEARCH_COUNTRY[request.targetMarket],
    },
  );

  const structuringPrompt = buildStructuringPrompt(research.text, research.sources);
  let usage = research.usage;
  let structured: StructuredJsonResult | undefined;
  let result: CompetitorResearchResult | undefined;

  for (let attempt = 1; attempt <= 2 && !result; attempt++) {
    try {
      structured = await model.structuredJson(structuringPrompt, COMPETITOR_RESPONSE_SCHEMA);
      usage = addUsage(usage, structured.usage);
      result = normalizeCompetitorResult({
        raw: structured.json,
        sources: research.sources,
        request,
      });
    } catch (err) {
      const invalidJson = isResearchError(err) && err.code === "INVALID_AI_RESPONSE";
      if (!invalidJson || attempt === 2) throw err;
    }
  }

  // The loop either set `result` or threw.
  const final = result as CompetitorResearchResult;
  return {
    ...final,
    meta: {
      provider: model.provider,
      model: model.model,
      searchQueries: research.searchQueries,
      searchEntryPointHtml: research.searchEntryPointHtml,
      tokenUsage: usage,
      durationMs: Date.now() - startedAt,
      cached: false,
    },
  };
}
