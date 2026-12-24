import { pick } from "../../i18n";
import {
  MOCK_ANALYSIS,
  MOCK_COMPETITORS,
  MOCK_FEASIBILITY,
  MOCK_INTERVIEW,
  MOCK_SNIPPETS,
  MOCK_GAPS,
  MOCK_GRANT,
  MOCK_MARKET,
  MOCK_MISSING_DATA,
  MOCK_PATENT,
  SAMPLE_DATE,
  SAMPLE_IDEA,
  SAMPLE_SUMMARY,
} from "../mock-data";
import {
  MOCK_ANALYSIS_EN,
  MOCK_COMPETITORS_EN,
  MOCK_FEASIBILITY_EN,
  MOCK_INTERVIEW_EN,
  MOCK_SNIPPETS_EN,
  MOCK_GAPS_EN,
  MOCK_GRANT_EN,
  MOCK_MARKET_EN,
  MOCK_MISSING_DATA_EN,
  MOCK_PATENT_EN,
  SAMPLE_IDEA_EN,
  SAMPLE_SUMMARY_EN,
} from "../mock-data-en";
import type { ResearchProvider } from "./types";

/** Quick shows the first five competitors, Deep all of them (the real limits are 5 and 8). */
const QUICK_COMPETITORS = 5;

/** Simulated processing time so the loading state is visible in the demo. */
const MOCK_DELAY_MS = 1500;
const MOCK_ANALYSIS_DELAY_MS = 500;

/**
 * The sample report: one real idea, researched by hand (lib/research/mock-data.ts).
 * Its own idea, market and date replace the visitor's, so the sample never looks
 * like an answer to what they typed.
 */
export const mockProvider: ResearchProvider = {
  name: "mock",

  async runCompetitorResearch(request) {
    await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
    const lang = request.language ?? "tr";

    return {
      id: crypto.randomUUID(),
      request: { ...request, idea: pick(lang, SAMPLE_IDEA, SAMPLE_IDEA_EN), targetMarket: "turkiye" },
      status: "completed",
      dataOrigin: "mock",
      summary: pick(lang, SAMPLE_SUMMARY, SAMPLE_SUMMARY_EN),
      competitors: pick(lang, MOCK_COMPETITORS, MOCK_COMPETITORS_EN).slice(
        0,
        request.analysisType === "deep" ? undefined : QUICK_COMPETITORS,
      ),
      gaps: pick(lang, MOCK_GAPS, MOCK_GAPS_EN),
      missingData: pick(lang, MOCK_MISSING_DATA, MOCK_MISSING_DATA_EN),
      generatedAt: SAMPLE_DATE,
    };
  },

  async runMarketResearch(request) {
    await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
    return pick(request.language ?? "tr", MOCK_MARKET, MOCK_MARKET_EN);
  },

  async runGrantResearch(request) {
    await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
    return pick(request.language ?? "tr", MOCK_GRANT, MOCK_GRANT_EN);
  },

  async runPatentResearch(request) {
    await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
    return pick(request.language ?? "tr", MOCK_PATENT, MOCK_PATENT_EN);
  },

  async runAnalysis(result) {
    // Short pause: in the real flow this step runs after the agents.
    await new Promise((resolve) => setTimeout(resolve, MOCK_ANALYSIS_DELAY_MS));
    return structuredClone(pick(result.request.language ?? "tr", MOCK_ANALYSIS, MOCK_ANALYSIS_EN));
  },

  async runInterview(result) {
    await new Promise((resolve) => setTimeout(resolve, MOCK_ANALYSIS_DELAY_MS));
    return {
      questions: structuredClone(pick(result.request.language ?? "tr", MOCK_INTERVIEW, MOCK_INTERVIEW_EN)),
    };
  },

  async runFeasibility(result) {
    await new Promise((resolve) => setTimeout(resolve, MOCK_ANALYSIS_DELAY_MS));
    return structuredClone(pick(result.request.language ?? "tr", MOCK_FEASIBILITY, MOCK_FEASIBILITY_EN));
  },

  snippetsFor(request) {
    return new Map(Object.entries(pick(request.language ?? "tr", MOCK_SNIPPETS, MOCK_SNIPPETS_EN)));
  },
};
