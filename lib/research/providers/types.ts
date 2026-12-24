import type { GroundedSource, TokenUsage } from "../../ai/types";
import type {
  CompetitorResearchResult,
  FeasibilityReport,
  GrantResearchResult,
  MarketResearchResult,
  PatentResearchResult,
  InterviewQuestion,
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
  /** Deep Analysis: similar patents (one web search). Optional: a provider without it gives none. */
  runPatentResearch?(
    request: ResearchRequest,
    presetSources?: GroundedSource[],
  ): Promise<PatentResearchResult>;
  /**
   * SWOT + Opportunity & Risk Matrix from the finished agents' results (no web
   * search). Null when there are too few sourced findings for one.
   */
  runAnalysis(result: CompetitorResearchResult): Promise<SwotAnalysis | null>;
  /**
   * Deep Analysis: customer interview questions from the finished report (no
   * web search). Null when there are too few sourced findings. Optional: a
   * provider without it gives no questions.
   */
  runInterview?(
    result: CompetitorResearchResult,
  ): Promise<{ questions: InterviewQuestion[]; usage?: TokenUsage } | null>;
  /**
   * Deep Analysis: feasibility report from the finished report (no web search).
   * Null when there are too few sourced findings. Optional, like runInterview.
   */
  runFeasibility?(result: CompetitorResearchResult): Promise<FeasibilityReport | null>;
  /**
   * Deep Analysis: search result text per source URL that this request's agents
   * read (url → text), used to pick verbatim quotes. Empty when unknown.
   */
  snippetsFor?(request: ResearchRequest): ReadonlyMap<string, string>;
}
