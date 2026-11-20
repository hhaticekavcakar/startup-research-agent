import "server-only";

import { getGeminiSearchMode } from "../../ai/gemini/client";
import { createGeminiResearchModel } from "../../ai/gemini/research-model";
import { createTavilySearch } from "../../ai/search/tavily";
import { runCompetitorResearch } from "../agents/competitor/run";
import { runMarketResearch } from "../agents/market/run";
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

export const geminiProvider: ResearchProvider = {
  name: "gemini",

  async runCompetitorResearch(request, presetSources) {
    return runCompetitorResearch(request, createModel(), presetSources);
  },

  async runMarketResearch(request, presetSources) {
    return runMarketResearch(request, createModel(), presetSources);
  },
};
