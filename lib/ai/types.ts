import "server-only";

/**
 * Provider-independent AI interface used by research agents.
 *
 * Agents (prompt, schema, normalization) only depend on this file. Gemini
 * implements it in `lib/ai/gemini/research-model.ts`; OpenAI or Claude can be
 * added later under `lib/ai/<provider>/` without touching the agents.
 */

/** A real web source returned by the provider's search grounding. */
export interface GroundedSource {
  /** Short reference id used in prompts: "S1", "S2", ... */
  id: string;
  title: string;
  url: string;
  domain: string;
  /**
   * Short page excerpt from the search result (Tavily only). Never shown to
   * users; agents use it to cross-check figures against what the model saw.
   */
  snippet?: string;
}

export interface TokenUsage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export interface GroundedResearchResult {
  /** Free-text research notes written by the model. */
  text: string;
  /** Sources that came from the search tool (never from model text). */
  sources: GroundedSource[];
  /** Search queries the model ran (for logs / meta). */
  searchQueries?: string[];
  /** Search suggestions HTML (provider terms may require showing it). */
  searchEntryPointHtml?: string;
  usage?: TokenUsage;
}

export interface StructuredJsonResult {
  /** Parsed JSON. Still untrusted: callers must validate it. */
  json: unknown;
  usage?: TokenUsage;
}

export interface GroundedResearchOptions {
  /**
   * Search queries for providers that search before calling the model
   * (e.g. Tavily). Providers with a built-in search tool may ignore them.
   */
  searchQueries?: string[];
  /** Country hint for the search, e.g. "turkey" or "united states". */
  country?: string;
  /**
   * Search results from an earlier attempt of the same research. When set, the
   * web search is skipped (no search credits are used) and these are read instead.
   */
  presetSources?: GroundedSource[];
  /** Search only these sites (and their subdomains), e.g. patent databases. */
  includeDomains?: string[];
  /** Results per search query (Tavily basic costs 1 credit whatever this is). */
  maxResults?: number;
  /** Sources the model reads, from all queries together (default 10, see lib/ai/sources.ts). */
  maxSources?: number;
}

export interface AiResearchModel {
  /** Provider name, e.g. "gemini" or "gemini+tavily". */
  readonly provider: string;
  /** Model name, e.g. "gemini-3.6-flash". */
  readonly model: string;
  /** Runs a web-search-grounded prompt and returns notes + real sources. */
  groundedResearch(
    prompt: string,
    options?: GroundedResearchOptions,
  ): Promise<GroundedResearchResult>;
  /** Returns JSON that matches `schema` (provider-specific schema object). */
  structuredJson(prompt: string, schema: unknown): Promise<StructuredJsonResult>;
}
