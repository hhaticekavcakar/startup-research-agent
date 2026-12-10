import "server-only";

import type { AiResearchModel, GroundedSource, StructuredJsonResult } from "../../../ai/types";
import { getMarketLabel } from "../../options";
import { isResearchError, withRetrySources } from "../../server/errors";
import type { GrantResearchResult, ResearchRequest } from "../../types";
import { SEARCH_COUNTRY, addUsage, langOf } from "../shared";
import { normalizeGrantResult } from "./normalize";
import { buildGrantResearchPrompt, buildGrantSearchQueries, buildGrantStructuringPrompt } from "./prompts";
import { GRANT_RESPONSE_SCHEMA } from "./schema";

/**
 * Grant Research Agent: grants, support programs, accelerators and startup
 * competitions the idea could apply to.
 *
 * Same pipeline as the market agent: grounded research → structuring (sources
 * by id only) → normalize. At most 2 web searches and 2 model calls (+1 retry
 * of step 2 if its JSON is invalid).
 */
export async function runGrantResearch(
  request: ResearchRequest,
  model: AiResearchModel,
  /** Search results of a failed attempt: skips the web search (used by "retry"). */
  presetSources?: GroundedSource[],
  /** English search phrase for a Turkish idea; null/undefined → the idea text. */
  englishTerms?: string | null,
): Promise<GrantResearchResult> {
  const startedAt = Date.now();
  const lang = langOf(request);

  const research = await model.groundedResearch(
    buildGrantResearchPrompt(request.idea, getMarketLabel(request.targetMarket, lang), lang),
    {
      searchQueries: buildGrantSearchQueries(request.idea, request.targetMarket, lang, englishTerms),
      country: SEARCH_COUNTRY[request.targetMarket],
      presetSources,
    },
  );

  const structuringPrompt = buildGrantStructuringPrompt(research.text, research.sources, lang);
  let usage = research.usage;
  let structured: StructuredJsonResult | undefined;
  let result: GrantResearchResult | undefined;

  for (let attempt = 1; attempt <= 2 && !result; attempt++) {
    try {
      structured = await model.structuredJson(structuringPrompt, GRANT_RESPONSE_SCHEMA);
      usage = addUsage(usage, structured.usage);
      result = normalizeGrantResult({ raw: structured.json, sources: research.sources, request });
    } catch (err) {
      const invalidJson = isResearchError(err) && err.code === "INVALID_AI_RESPONSE";
      // The error carries the search results so the client can retry without searching again.
      if (!invalidJson || attempt === 2) throw withRetrySources(err, research.sources);
    }
  }

  const final = result as GrantResearchResult;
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
