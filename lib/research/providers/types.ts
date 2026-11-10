import type { CompetitorResearchResult, ResearchRequest } from "../types";

/**
 * A research provider runs competitor research for a validated request.
 *
 * Implementations: `mockProvider` (Week 1). Planned: a Gemini provider, and
 * possibly OpenAI / Claude providers later. Providers run on the server only,
 * so API keys never reach the browser.
 */
export interface ResearchProvider {
  /** Short identifier, e.g. "mock" or "gemini". */
  readonly name: string;
  runCompetitorResearch(request: ResearchRequest): Promise<CompetitorResearchResult>;
}
