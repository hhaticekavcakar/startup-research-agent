import "server-only";

import type { AiResearchModel, GroundedSource, StructuredJsonResult } from "../../../ai/types";
import { getMarketLabel } from "../../options";
import { isResearchError, withRetrySources } from "../../server/errors";
import type { MarketResearchResult, ResearchRequest } from "../../types";
import { SEARCH_COUNTRY, addUsage, langOf } from "../shared";
import { normalizeMarketResult } from "./normalize";
import {
  buildMarketResearchPrompt,
  buildMarketSearchQueries,
  buildMarketStructuringPrompt,
} from "./prompts";
import { MARKET_RESPONSE_SCHEMA } from "./schema";

/**
 * Market Research Agent.
 *
 * Same pipeline as the competitor agent, reusing its model, search and source
 * handling: grounded research → structuring (sources by id only) → normalize.
 * At most 2 web searches and 2 model calls (+1 retry of step 2 if its JSON is
 * invalid). Depends only on AiResearchModel, so providers stay swappable.
 */
export async function runMarketResearch(
  request: ResearchRequest,
  model: AiResearchModel,
  /** Search results of a failed attempt: skips the web search (used by "retry"). */
  presetSources?: GroundedSource[],
  /** English search phrase for a Turkish idea; null/undefined → the idea text. */
  englishTerms?: string | null,
): Promise<MarketResearchResult> {
  const startedAt = Date.now();
  const lang = langOf(request);

  const research = await model.groundedResearch(
    buildMarketResearchPrompt(request.idea, getMarketLabel(request.targetMarket, lang), lang),
    {
      searchQueries: buildMarketSearchQueries(request.idea, request.targetMarket, lang, englishTerms),
      country: SEARCH_COUNTRY[request.targetMarket],
      presetSources,
    },
  );

  const structuringPrompt = buildMarketStructuringPrompt(research.text, research.sources, lang);
  let usage = research.usage;
  let structured: StructuredJsonResult | undefined;
  let result: MarketResearchResult | undefined;

  for (let attempt = 1; attempt <= 2 && !result; attempt++) {
    try {
      structured = await model.structuredJson(structuringPrompt, MARKET_RESPONSE_SCHEMA);
      usage = addUsage(usage, structured.usage);
      result = normalizeMarketResult({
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
  const final = result as MarketResearchResult;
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
