import "server-only";

import type { AiResearchModel, GroundedSource, StructuredJsonResult } from "../../../ai/types";
import { isResearchError, withRetrySources } from "../../server/errors";
import type { PatentResearchResult, ResearchRequest } from "../../types";
import { addUsage, langOf } from "../shared";
import { normalizePatentResult } from "./normalize";
import {
  PATENT_DOMAINS,
  buildPatentResearchPrompt,
  buildPatentSearchQueries,
  buildPatentStructuringPrompt,
} from "./prompts";
import { PATENT_RESPONSE_SCHEMA } from "./schema";

/** One search only, so ask it for more results (same credit cost). */
const MAX_RESULTS = 8;

/**
 * Patent Research Agent (Deep Analysis): patents and applications similar to
 * the idea. A pre-search, never a legal opinion.
 *
 * Same pipeline as the grant agent: grounded research → structuring (sources
 * by id only) → normalize. ONE web search (1 Tavily credit) and 2 model calls
 * (+1 retry of step 2 if its JSON is invalid).
 */
export async function runPatentResearch(
  request: ResearchRequest,
  model: AiResearchModel,
  /** Search results of a failed attempt: skips the web search (used by "retry"). */
  presetSources?: GroundedSource[],
  /** English search phrase for a Turkish idea; null/undefined → the idea text. */
  englishTerms?: string | null,
): Promise<PatentResearchResult> {
  const startedAt = Date.now();
  const lang = langOf(request);

  const research = await model.groundedResearch(buildPatentResearchPrompt(request.idea, lang), {
    searchQueries: buildPatentSearchQueries(request.idea, englishTerms),
    includeDomains: PATENT_DOMAINS,
    maxResults: MAX_RESULTS,
    presetSources,
  });

  const structuringPrompt = buildPatentStructuringPrompt(research.text, research.sources, lang);
  let usage = research.usage;
  let structured: StructuredJsonResult | undefined;
  let result: PatentResearchResult | undefined;

  for (let attempt = 1; attempt <= 2 && !result; attempt++) {
    try {
      structured = await model.structuredJson(structuringPrompt, PATENT_RESPONSE_SCHEMA);
      usage = addUsage(usage, structured.usage);
      result = normalizePatentResult({ raw: structured.json, sources: research.sources, request });
    } catch (err) {
      const invalidJson = isResearchError(err) && err.code === "INVALID_AI_RESPONSE";
      // The error carries the search results so the client can retry without searching again.
      if (!invalidJson || attempt === 2) throw withRetrySources(err, research.sources);
    }
  }

  const final = result as PatentResearchResult;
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
