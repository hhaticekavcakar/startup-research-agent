import "server-only";

import { createGeminiResearchModel } from "../../ai/gemini/research-model";
import { runCompetitorResearch } from "../agents/competitor/run";
import type { ResearchProvider } from "./types";

/**
 * Real research provider backed by Google Gemini + Google Search grounding.
 * Enabled with RESEARCH_PROVIDER=gemini and GEMINI_API_KEY in .env.local.
 */
export const geminiProvider: ResearchProvider = {
  name: "gemini",

  async runCompetitorResearch(request) {
    // Throws CONFIG_MISSING_API_KEY (503) when the key is not set.
    const model = createGeminiResearchModel();
    return runCompetitorResearch(request, model);
  },
};
