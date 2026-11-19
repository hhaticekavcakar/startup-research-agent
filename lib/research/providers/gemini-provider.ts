import "server-only";

import { getGeminiSearchMode } from "../../ai/gemini/client";
import { createGeminiResearchModel } from "../../ai/gemini/research-model";
import { createTavilySearch } from "../../ai/search/tavily";
import { runCompetitorResearch } from "../agents/competitor/run";
import { runMarketResearch } from "../agents/market/run";
import { translateSearchTerms } from "../agents/search-terms";
import type { AiResearchModel } from "../../ai/types";
import type { ResearchRequest } from "../types";
import type { ResearchProvider } from "./types";

/**
 * Real research provider backed by Google Gemini.
 * Enabled with RESEARCH_PROVIDER=gemini and GEMINI_API_KEY in .env.local.
 * Web search: Tavily by default (TAVILY_API_KEY), or Gemini's Google Search
 * grounding with GEMINI_SEARCH=google (paid tier).
 */
function createModel() {
  // Both throw CONFIG_MISSING_API_KEY (503) before any network call.
  const search = getGeminiSearchMode() === "tavily" ? createTavilySearch() : undefined;
  return createGeminiResearchModel({ search });
}

/**
 * English search terms are translated once per request and shared by both
 * agents (the orchestrator passes the same request object to each), so a
 * research costs one extra model call, not two.
 */
const termsByRequest = new WeakMap<ResearchRequest, Promise<string | null>>();

function englishTermsFor(request: ResearchRequest, model: AiResearchModel): Promise<string | null> {
  let terms = termsByRequest.get(request);
  if (!terms) {
    terms = translateSearchTerms(model, request.idea);
    termsByRequest.set(request, terms);
  }
  return terms;
}

export const geminiProvider: ResearchProvider = {
  name: "gemini",

  async runCompetitorResearch(request) {
    const model = createModel();
    return runCompetitorResearch(request, model, await englishTermsFor(request, model));
  },

  async runMarketResearch(request) {
    const model = createModel();
    return runMarketResearch(request, model, await englishTermsFor(request, model));
  },
};
