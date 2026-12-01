/**
 * Shared data contract for research requests and results.
 *
 * Both the UI and the backend (currently a mock provider, later Gemini /
 * OpenAI / Claude) depend on these types. A real provider must return data in
 * exactly this shape so the frontend does not need to change.
 */

import type { Language } from "../i18n";

export type TargetMarket = "turkiye" | "europe" | "usa" | "global";

export type AnalysisType = "quick" | "deep";

export interface ResearchRequest {
  /** Free-text description of the startup idea. */
  idea: string;
  /**
   * Language of the research: the agents search and write in it, and fixed
   * messages follow it. Missing means Turkish.
   */
  language?: Language;
  targetMarket: TargetMarket;
  analysisType: AnalysisType;
}

/**
 * Where the data came from. The UI uses this to show a clear warning when the
 * results are demo data rather than real research.
 */
export type DataOrigin = "mock" | "ai-generated";

/** Overall status of a research run. */
export type ResearchStatus = "completed" | "partial" | "failed";

/** Whether a finding has been checked against its sources. */
export type VerificationStatus = "unverified" | "verified" | "conflicting";

export interface SourceLink {
  title: string;
  url: string;
}

export type PricingModel =
  | "free"
  | "freemium"
  | "subscription"
  | "one-time"
  | "enterprise"
  | "unknown";

export interface PricingInfo {
  model: PricingModel;
  /** Human-readable detail, e.g. "Aylık ₺149". */
  details: string;
}

export interface Competitor {
  id: string;
  name: string;
  description: string;
  mainFeatures: string[];
  /** `null` when no pricing information could be found. */
  pricing: PricingInfo | null;
  sources: SourceLink[];
  verification: VerificationStatus;
  /**
   * True when none of the cited sources names this product (title, address or
   * excerpt), so a cited source may be about another company. Optional.
   */
  sourceMismatch?: boolean;
}

export interface CompetitorResearchResult {
  id: string;
  request: ResearchRequest;
  status: ResearchStatus;
  dataOrigin: DataOrigin;
  summary: string;
  competitors: Competitor[];
  /**
   * Weaknesses of the competitors that the cited sources state themselves
   * (reviews, comparisons, product pages): the gaps an idea could fill. Never
   * the model's own inference. Optional.
   */
  gaps?: MarketFinding[];
  /** Information the research could not find (shown to the user). */
  missingData: string[];
  /** ISO 8601 timestamp. */
  generatedAt: string;
  /** Technical details about how the result was produced (optional, added by the backend). */
  meta?: ResearchMeta;
  /** Market Research Agent output. Absent when that agent is off or failed (see `agentErrors`). */
  market?: MarketResearchResult;
  /**
   * Set when one agent failed but the other one succeeded, so its results are
   * still delivered. When the competitor agent failed, `status` is "failed" and
   * `competitors` is empty.
   */
  agentErrors?: AgentErrors;
  /**
   * Id of the saved history entry (`GET /api/history/:id`). Set when the user
   * is signed in and the result was saved; absent otherwise.
   */
  historyId?: string;
  /**
   * Set when this result was machine-translated (Gemini, no new web search)
   * from the language it was researched in. Sources and links are unchanged.
   */
  translatedFrom?: Language;
  /** The signed-in user's credits after this research (absent when signed out or not counted). */
  quota?: ResearchQuota;
}

/** A claim from the market research with the sources it rests on. */
export interface MarketFinding {
  text: string;
  /** Empty when no search result supported the claim (shown as "kaynak bulunamadı"). */
  sources: SourceLink[];
}

export interface MarketSegment {
  name: string;
  description: string;
  sources: SourceLink[];
}

/**
 * One market-size figure exactly as a source states it. Figures with a
 * different scope or period are separate entries and are never combined.
 */
export interface MarketSizeEstimate {
  /** The figure as written in the source, e.g. "2,1 milyar USD". Never computed by us. */
  value: string;
  /** What it covers (region, product category, segment). */
  scope: string;
  /** Year or period it refers to. */
  period: string;
  /** Growth rate for the same scope, only when the source gives one. */
  growth: string | null;
  /** Always at least one: a figure without a source is dropped. */
  sources: SourceLink[];
}

export interface MarketResearchResult {
  status: Exclude<ResearchStatus, "failed">;
  summary: string;
  /** Target customer segments. */
  segments: MarketSegment[];
  /** Customer needs and unmet problems. */
  needs: MarketFinding[];
  trends: MarketFinding[];
  opportunities: MarketFinding[];
  /** Barriers to entry: competition, regulation, customer acquisition, ... */
  barriers: MarketFinding[];
  /**
   * Why the idea could fail, as far as the sources say so (demand, regulation,
   * cost, competition). A counterweight to AI optimism. Optional.
   */
  risks?: MarketFinding[];
  /** Only figures that have a source; empty when none was found. */
  marketSize: MarketSizeEstimate[];
  /** Information the market research could not find. */
  missingData: string[];
  meta?: ResearchMeta;
}

export interface AgentFailure {
  code: ResearchErrorCode;
  /** User-facing Turkish message (same text the API uses for whole-request errors). */
  message: string;
  retryAfterSeconds?: number;
  /**
   * Present when the web search already succeeded and only the model step failed:
   * lets the client re-run just that agent without searching (and paying) again.
   * Signed by the server; the client must treat it as an opaque string.
   */
  retryToken?: string;
}

export interface AgentErrors {
  competitor?: AgentFailure;
  market?: AgentFailure;
}

/** Which agent a retry token re-runs. */
export type RetryAgent = "competitor" | "market";

/** Response of `POST /api/research?retry=<agent>`: only that agent's fresh result. */
export interface RetryResponse {
  agent: RetryAgent;
  competitor?: CompetitorResearchResult;
  market?: MarketResearchResult;
}

/** Which agent to fail on purpose (development only, `?simulateAgentError=`). */
export type SimulatedAgentError = "competitor" | "market";

/** Machine-readable error codes returned by the research API. */
export type ResearchErrorCode =
  | "INVALID_JSON"
  | "INVALID_REQUEST"
  | "RATE_LIMITED"
  | "QUOTA_EXCEEDED"
  | "CONFIG_MISSING_API_KEY"
  | "UPSTREAM_TIMEOUT"
  | "UPSTREAM_ERROR"
  | "INVALID_AI_RESPONSE"
  | "LIVE_RESEARCH_DISABLED"
  | "RETRY_EXPIRED"
  | "AUTH_REQUIRED"
  | "INVALID_CREDENTIALS"
  | "AUTH_UNAVAILABLE"
  | "NOT_FOUND"
  | "RESEARCH_LIMIT_REACHED"
  | "INTERNAL_ERROR";

// --- Accounts and research history (Week 3) --------------------------------

/** The signed-in user as the API exposes it. */
export interface AuthUser {
  id: string;
  email: string;
}

/** `GET /api/auth/me` */
export interface AuthMeResponse {
  user: AuthUser | null;
  /** False when the server has no Supabase configuration (accounts are off). */
  authEnabled: boolean;
  /** The signed-in user's research credits; null when signed out or unknown. */
  quota?: ResearchQuota | null;
}

/** Per-user research credits (each real research uses one). */
export interface ResearchQuota {
  used: number;
  limit: number;
  remaining: number;
}

/** One row of `GET /api/history` (newest first). */
export interface HistoryListItem {
  id: string;
  idea: string;
  targetMarket: TargetMarket;
  language: "tr" | "en";
  status: ResearchStatus;
  competitorCount: number;
  /** ISO 8601 timestamp. */
  createdAt: string;
}

/**
 * Research mode chosen in the UI and sent as `?mode=` to POST /api/research.
 *  - "live": real research; fails clearly if the server is not configured.
 *  - "demo": always the clearly labeled mock provider (no API key needed).
 * Without `?mode=` the server uses RESEARCH_PROVIDER (backward compatible).
 */
export type ResearchMode = "live" | "demo";

/** Technical details about a research run (optional). */
export interface ResearchMeta {
  /** Provider name, e.g. "gemini". */
  provider: string;
  /** Model name, e.g. "gemini-3.6-flash". */
  model?: string;
  /** Web searches the model ran during grounding. */
  searchQueries?: string[];
  /** Google search suggestions HTML (grounding terms may require showing it). */
  searchEntryPointHtml?: string;
  tokenUsage?: { inputTokens?: number; outputTokens?: number; totalTokens?: number };
  durationMs?: number;
  /** True when the result was served from the in-memory cache. */
  cached?: boolean;
}

/** Error shape returned by the research API. */
export interface ResearchApiError {
  error: string;
  /** Machine-readable error code (optional). */
  code?: ResearchErrorCode;
  /** Set on a failed retry when the same agent can be retried again. */
  retryToken?: string;
  /** Set with RESEARCH_LIMIT_REACHED: the user's credits. */
  quota?: ResearchQuota;
  /** Field-level validation messages, keyed by request field. */
  fieldErrors?: Partial<Record<keyof ResearchRequest, string>>;
}
