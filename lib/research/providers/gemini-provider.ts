import "server-only";

import { getGeminiSearchMode } from "../../ai/gemini/client";
import { createGeminiResearchModel } from "../../ai/gemini/research-model";
import { createTavilySearch } from "../../ai/search/tavily";
import type { AiResearchModel } from "../../ai/types";
import { runSwotAnalysis } from "../agents/analysis/run";
import { runFeasibilityReport } from "../agents/feasibility/run";
import { runInterviewQuestions } from "../agents/interview/run";
import { runCompetitorResearch } from "../agents/competitor/run";
import { runGrantResearch } from "../agents/grant/run";
import { runMarketResearch } from "../agents/market/run";
import { runPatentResearch } from "../agents/patent/run";
import { addRevenueToCompetitors, isRevenueLookupEnabled } from "../agents/revenue/run";
import { needsEnglishTerms, translateSearchTerms, type SearchTerms } from "../agents/search-terms";
import type { ResearchRequest } from "../types";
import type { ResearchProvider } from "./types";

/**
 * Real research provider backed by Google Gemini.
 * Enabled with RESEARCH_PROVIDER=gemini and GEMINI_API_KEY in .env.local.
 * Web search: Tavily by default (TAVILY_API_KEY), or Gemini's Google Search
 * grounding with GEMINI_SEARCH=google (paid tier).
 */
export function createModel(waitUntil?: number) {
  // Both throw CONFIG_MISSING_API_KEY (503) before any network call.
  const search = getGeminiSearchMode() === "tavily" ? createTavilySearch() : undefined;
  return createGeminiResearchModel({ search, waitUntil });
}

/**
 * All waits of one report for the AI service's per-minute limit end within this
 * time. The route may run for 180 s (maxDuration), and a report without waits
 * takes about 20 s: a missing part is better than losing the whole report.
 */
const REPORT_WAIT_MS = 110_000;
const waitUntilByRequest = new WeakMap<ResearchRequest, number>();

/** Counted from the first call of the report; every step passes the same request object. */
function waitUntilFor(request: ResearchRequest): number {
  let until = waitUntilByRequest.get(request);
  if (until === undefined) {
    until = Date.now() + REPORT_WAIT_MS;
    waitUntilByRequest.set(request, until);
  }
  return until;
}

/**
 * Search result text (url → snippet) that a request's agents read. Deep
 * Analysis picks verbatim quotes from it after the agents finish; nothing is
 * searched again. Keyed by the request object, which the orchestrator (and the
 * retry route) passes unchanged to every agent.
 */
const snippetsByRequest = new WeakMap<ResearchRequest, Map<string, string>>();

/** The agent's model, recording the snippets of every grounded research call. */
function recordingModel(request: ResearchRequest): AiResearchModel {
  const model = createModel(waitUntilFor(request));
  return {
    provider: model.provider,
    model: model.model,
    structuredJson: (prompt, schema) => model.structuredJson(prompt, schema),
    async groundedResearch(prompt, options) {
      const research = await model.groundedResearch(prompt, options);
      let map = snippetsByRequest.get(request);
      if (!map) {
        map = new Map();
        snippetsByRequest.set(request, map);
      }
      for (const source of research.sources) {
        if (source.snippet && !map.has(source.url)) map.set(source.url, source.snippet);
      }
      return research;
    },
  };
}

/**
 * A Turkish idea is turned into English search terms once per request and
 * shared by all agents (the orchestrator passes the same request object to
 * each): one extra Gemini call, the same number of Tavily searches. An idea
 * already in English, and a retry (no new search), make no extra call.
 */
const termsByRequest = new WeakMap<ResearchRequest, Promise<SearchTerms>>();

function englishTermsFor(request: ResearchRequest, model: AiResearchModel): Promise<SearchTerms> {
  if (!needsEnglishTerms(request.idea)) return Promise.resolve({ terms: null, patentTerms: null });
  let terms = termsByRequest.get(request);
  if (!terms) {
    terms = translateSearchTerms(model, request.idea);
    termsByRequest.set(request, terms);
  }
  return terms;
}

export const geminiProvider: ResearchProvider = {
  name: "gemini",

  async runCompetitorResearch(request, presetSources) {
    const model = recordingModel(request);
    const terms = presetSources ? null : (await englishTermsFor(request, model)).terms;
    const result = await runCompetitorResearch(request, model, presetSources, terms);
    // One extra search for all competitors' revenue. Skipped on a retry, which
    // must not search (or spend credits) again.
    if (presetSources || !isRevenueLookupEnabled()) return result;
    return addRevenueToCompetitors(result, model);
  },

  async runMarketResearch(request, presetSources) {
    const model = recordingModel(request);
    const terms = presetSources ? null : (await englishTermsFor(request, model)).terms;
    return runMarketResearch(request, model, presetSources, terms);
  },

  async runGrantResearch(request, presetSources) {
    const model = recordingModel(request);
    const terms = presetSources ? null : (await englishTermsFor(request, model)).terms;
    return runGrantResearch(request, model, presetSources, terms);
  },

  async runPatentResearch(request, presetSources) {
    const model = recordingModel(request);
    const english = presetSources ? null : await englishTermsFor(request, model);
    const terms = english && (english.patentTerms ?? english.terms);
    return runPatentResearch(request, model, presetSources, terms);
  },

  async runAnalysis(result) {
    // Model only: the step reads the agents' results and never searches.
    return runSwotAnalysis(result, createGeminiResearchModel({ waitUntil: waitUntilFor(result.request) }));
  },

  async runInterview(result) {
    // Model only, like the SWOT step: one call, no web search.
    return runInterviewQuestions(result, createGeminiResearchModel({ waitUntil: waitUntilFor(result.request) }));
  },

  async runFeasibility(result) {
    // Model only: one call on the report's own findings, no web search.
    return runFeasibilityReport(result, createGeminiResearchModel({ waitUntil: waitUntilFor(result.request) }));
  },

  snippetsFor(request) {
    return snippetsByRequest.get(request) ?? new Map();
  },
};
