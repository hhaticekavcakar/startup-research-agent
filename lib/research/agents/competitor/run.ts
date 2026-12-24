import "server-only";

import { MAX_SOURCES_DEEP } from "../../../ai/sources";
import type { AiResearchModel, GroundedSource, StructuredJsonResult } from "../../../ai/types";
import { getMarketLabel } from "../../options";
import { isResearchError, withRetrySources } from "../../server/errors";
import type { CompetitorResearchResult, ResearchRequest } from "../../types";
import { SEARCH_COUNTRY, addUsage, langOf } from "../shared";
import { maxCompetitors, normalizeCompetitorResult } from "./normalize";
import {
  buildGroundedResearchPrompt,
  buildSearchQueries,
  buildStructuringPrompt,
} from "./prompts";
import { COMPETITOR_RESPONSE_SCHEMA } from "./schema";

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
  /** Search results of a failed attempt: skips the web search (used by "retry"). */
  presetSources?: GroundedSource[],
  /** English search phrase for a Turkish idea; null/undefined → the idea text. */
  englishTerms?: string | null,
): Promise<CompetitorResearchResult> {
  const startedAt = Date.now();
  const lang = langOf(request);
  const marketLabel = getMarketLabel(request.targetMarket, lang);
  const max = maxCompetitors(request.analysisType);

  const research = await model.groundedResearch(
    buildGroundedResearchPrompt(request.idea, marketLabel, lang, max),
    {
      searchQueries: buildSearchQueries(
        request.idea,
        marketLabel,
        request.targetMarket === "global",
        lang,
        englishTerms,
      ),
      country: SEARCH_COUNTRY[request.targetMarket],
      presetSources,
      // More results per query for more competitors; Tavily basic still costs 1 credit per query.
      maxResults: request.analysisType === "deep" ? 10 : 8,
      maxSources: request.analysisType === "deep" ? MAX_SOURCES_DEEP : undefined,
    },
  );

  const structuringPrompt = buildStructuringPrompt(research.text, research.sources, lang, max);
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
      // The error carries the search results so the client can retry without searching again.
      if (!invalidJson || attempt === 2) throw withRetrySources(err, research.sources);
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
