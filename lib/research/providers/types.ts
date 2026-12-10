import type { GroundedSource } from "../../ai/types";
import type {
  CompetitorResearchResult,
  GrantResearchResult,
  MarketResearchResult,
  ResearchRequest,
  SwotAnalysis,
} from "../types";

/**
 * A research provider runs the research agents for a validated request.
 *
 * Implementations: `mockProvider` (demo data) and `geminiProvider` (Gemini +
 * web search). The agents run independently so one can fail without losing the
 * other (see `lib/research/orchestrator.ts`). Providers run on the server only,
 * so API keys never reach the browser.
 */
export interface ResearchProvider {
  /** Short identifier, e.g. "mock" or "gemini". */
  readonly name: string;
  /** `presetSources`: search results of an earlier failed attempt; skips the web search. */
  runCompetitorResearch(
    request: ResearchRequest,
    presetSources?: GroundedSource[],
  ): Promise<CompetitorResearchResult>;
  runMarketResearch(
    request: ResearchRequest,
    presetSources?: GroundedSource[],
  ): Promise<MarketResearchResult>;
  runGrantResearch(
    request: ResearchRequest,
    presetSources?: GroundedSource[],
  ): Promise<GrantResearchResult>;
  /**
   * SWOT + Opportunity & Risk Matrix from the finished agents' results (no web
   * search). Null when there are too few sourced findings for one.
   */
  runAnalysis(result: CompetitorResearchResult): Promise<SwotAnalysis | null>;
}
