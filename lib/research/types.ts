/**
 * Shared data contract for research requests and results.
 *
 * Both the UI and the backend (currently a mock provider, later Gemini /
 * OpenAI / Claude) depend on these types. A real provider must return data in
 * exactly this shape so the frontend does not need to change.
 */

export type TargetMarket = "turkiye" | "europe" | "usa" | "global";

export type AnalysisType = "quick" | "deep";

export interface ResearchRequest {
  /** Free-text description of the startup idea. */
  idea: string;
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
}

export interface CompetitorResearchResult {
  id: string;
  request: ResearchRequest;
  status: ResearchStatus;
  dataOrigin: DataOrigin;
  summary: string;
  competitors: Competitor[];
  /** Information the research could not find (shown to the user). */
  missingData: string[];
  /** ISO 8601 timestamp. */
  generatedAt: string;
}

/** Error shape returned by the research API. */
export interface ResearchApiError {
  error: string;
  /** Field-level validation messages, keyed by request field. */
  fieldErrors?: Partial<Record<keyof ResearchRequest, string>>;
}
