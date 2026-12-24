import "server-only";

/** One web search hit. `content` is a short snippet from the page. */
export interface WebSearchResult {
  title: string;
  url: string;
  content: string;
}

export interface WebSearchOptions {
  /** Country hint, e.g. "turkey" or "united states". */
  country?: string;
  maxResults?: number;
  /** Search only these sites. */
  includeDomains?: string[];
}

/**
 * A web search service used when the AI model cannot search by itself
 * (e.g. Gemini free tier has no Google Search grounding). Implementations:
 * `lib/ai/search/tavily.ts`.
 */
export interface WebSearchProvider {
  readonly name: string;
  search(query: string, options?: WebSearchOptions): Promise<WebSearchResult[]>;
}
