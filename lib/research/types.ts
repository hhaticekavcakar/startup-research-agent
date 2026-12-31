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
  /**
   * Deep Analysis only: a short passage copied word for word from this source's
   * search result text, the one the finding rests on ("Where did this come
   * from?"). Picked by the backend, never written by the model. Absent when no
   * matching passage was found.
   */
  quote?: string;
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
  /**
   * Revenue lookup (one shared web search for all competitors):
   *  - object → a figure that a search result states next to this company's
   *    name and a revenue word;
   *  - null → searched, nothing reliable found ("Ciro bulunamadı");
   *  - absent → not searched (lookup off, failed, retry, or an older result).
   */
  revenue?: RevenueInfo | null;
}

/**
 * "reported": the company or the press states the figure.
 * "estimate": a third party estimates or projects it (ZoomInfo, "expected to"...).
 */
export type RevenueKind = "reported" | "estimate";

/**
 * One revenue figure exactly as a source writes it. Never computed or
 * estimated by us or by the model.
 */
export interface RevenueInfo {
  kind: RevenueKind;
  /** As written in the source, e.g. "$4.5 million ARR". */
  value: string;
  /** Year or period the source gives; null → shown as "year not stated". */
  year: string | null;
  /** Host of the source that states it, e.g. "zoominfo.com". */
  sourceHost: string;
  /** At least one; each states the figure next to the company's name. */
  sources: SourceLink[];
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
  /** Grant Research Agent output. Absent when that agent is off or failed (see `agentErrors`). */
  grant?: GrantResearchResult;
  /** Deep Analysis only: similar patents. Absent in Quick, when off or failed (see `agentErrors`). */
  patent?: PatentResearchResult;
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
   * The user's own note on the saved research (history only; never sent to
   * the AI, never translated). PATCH /api/history/:id changes it.
   */
  historyNote?: string;
  /**
   * Set when this result was machine-translated (Gemini, no new web search)
   * from the language it was researched in. Sources and links are unchanged.
   */
  translatedFrom?: Language;
  /** The signed-in user's credits after this research (absent when signed out or not counted). */
  quota?: ResearchQuota;
  /**
   * SWOT and Opportunity & Risk Matrix (Week 5), built from this report's own
   * sourced findings with one model call (no new web search). Absent when it
   * is off, when there were too few sourced findings (then a line is added to
   * `missingData`), or when it failed (see `analysisError`).
   */
  analysis?: SwotAnalysis;
  /** Set when the SWOT step failed; the rest of the report is still valid. */
  analysisError?: AgentFailure;
  /**
   * Deep Analysis only: 5–8 customer interview questions built from the
   * sourced findings (one model call, no web search). Absent in Quick, when the
   * report has too few sourced findings (see `missingData`) or when it failed.
   */
  interviewQuestions?: InterviewQuestion[];
  /** Set when the interview step failed; the rest of the report is still valid. */
  interviewError?: AgentFailure;
  /** Technical details of the interview step (model, tokens, duration). */
  interviewMeta?: ResearchMeta;
  /**
   * Deep Analysis only: feasibility report built from the sourced findings (one
   * model call, no web search). Absent in Quick, when the report has too few
   * sourced findings (see `missingData`) or when it failed.
   */
  feasibility?: FeasibilityReport;
  /** Set when the feasibility step failed; the rest of the report is still valid. */
  feasibilityError?: AgentFailure;
}

/**
 * A customer interview question about past behaviour ("How do you solve this
 * today?"), never a leading or hypothetical one ("Would you use…?").
 */
export interface InterviewQuestion {
  question: string;
  /** The report finding the question comes from, as the report shows it. */
  basedOn: string;
  /** Sources of that finding (at least one). */
  sources: SourceLink[];
}

// --- SWOT and Opportunity & Risk Matrix (Week 5) ----------------------------

/** Score used on both axes of the Opportunity & Risk Matrix. */
export type MatrixLevel = "low" | "medium" | "high";

/**
 * One SWOT item. It always rests on at least one sourced finding of the same
 * report and carries those findings' sources; an item without one is dropped.
 */
export interface SwotItem {
  text: string;
  /** Sources of the report findings this item rests on (at least one). */
  sources: SourceLink[];
}

/**
 * An opportunity or a threat, placed on the Opportunity & Risk Matrix.
 * The scores are an AI assessment of the findings by fixed criteria
 * (see `lib/research/analysis-criteria.ts`), not facts.
 */
export interface MatrixItem extends SwotItem {
  /** How much it would change the idea's success if it happens. */
  impact: MatrixLevel;
  /** How sure the findings make it that it happens (or already happens). */
  likelihood: MatrixLevel;
  /** One sentence: why these scores, based on the findings. May be empty. */
  reason: string;
  /**
   * What to do about it: up to 3 short steps, in order. Advice, not a finding.
   * Absent in older saved results and when the model gave no usable step.
   */
  actions?: string[];
}

/** Report parts a SWOT can be built from. */
export type AnalysisInput = "competitor" | "market" | "grant" | "patent";

export interface SwotAnalysis {
  /** Short overall reading (model-written). */
  summary: string;
  /** Strengths of the idea compared with what the findings show. */
  strengths: SwotItem[];
  /** Weaknesses of the idea compared with what the findings show. */
  weaknesses: SwotItem[];
  /** External opportunities (matrix: green side). */
  opportunities: MatrixItem[];
  /** External threats (matrix: red side). */
  threats: MatrixItem[];
  /** Report parts it was built from; a failed or disabled agent's part is missing. */
  basedOn: AnalysisInput[];
  meta?: ResearchMeta;
}

// --- Feasibility report (Deep Analysis) --------------------------------------

/** Uygulanabilir / koşullu / zayıf (labels: `lib/research/feasibility.ts`). */
export type FeasibilityVerdict = "viable" | "conditional" | "weak";

export type FeasibilitySectionKey = "market" | "competition" | "revenueModel" | "startupCosts" | "risks";

/**
 * Every item rests on at least one sourced finding of the same report. A
 * section is empty when the findings say nothing about it; it is never filled
 * with unsourced text.
 */
export interface FeasibilityReport extends Record<FeasibilitySectionKey, SwotItem[]> {
  /** An AI assessment of the findings, not a fact. */
  verdict: FeasibilityVerdict;
  /** One sentence: the findings that decide the verdict. */
  verdictReason: SwotItem;
  /** What must hold for the idea to work; at least one when "conditional". */
  conditions: SwotItem[];
  /** Report parts it was built from; a failed or disabled agent's part is missing. */
  basedOn: AnalysisInput[];
  meta?: ResearchMeta;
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

/** Kind of support program, as the source describes it. */
export type GrantKind = "grant" | "accelerator" | "competition" | "loan" | "tax-incentive" | "other";

/**
 * One grant or support program found by the Grant Research Agent. Every
 * program has at least one source that names it; amount and deadline are only
 * shown as the source writes them, never estimated.
 */
export interface GrantProgram {
  /** Program name as the source writes it. */
  name: string;
  /** Who runs it (ministry, agency, foundation, company). */
  provider: string;
  kind: GrantKind;
  /** As written in the source, with currency; null when not found or not supported by the source text. */
  amount: string | null;
  /** As written in the source ("rolling", "31 March 2027"); null when not found. */
  deadline: string | null;
  /** Who can apply, per the source. */
  eligibility: string;
  /** Why it fits this idea, based on the source. */
  fit: string;
  /** True when the stated deadline or call year is before the research date. */
  possiblyClosed: boolean;
  /** Always at least one: a program without a source is dropped. */
  sources: SourceLink[];
}

export interface GrantResearchResult {
  status: Exclude<ResearchStatus, "failed">;
  summary: string;
  programs: GrantProgram[];
  /** Information the grant research could not find. */
  missingData: string[];
  meta?: ResearchMeta;
}

/**
 * Read from the publication number ("A1" application, "B1" granted), not from
 * the model. "ended" only when the source itself says expired, abandoned, etc.
 */
export type PatentStatus = "granted" | "application" | "ended" | "unknown";

export interface PatentItem {
  /** As published, never translated. */
  title: string;
  /** Publication number, e.g. "US8498907B1"; always present in the cited source. */
  number: string;
  /** Owner, applicant or inventor; null when the source does not state it. */
  owner: string | null;
  /** Publication or filing date as the source writes it; null when not found. */
  date: string | null;
  status: PatentStatus;
  /** What it describes, in plain words. */
  about: string;
  /** How it resembles the idea and where it differs. Never a legal opinion. */
  similarity: string;
  /** Always at least one: a patent without a source is dropped. */
  sources: SourceLink[];
}

/** Deep Analysis: patent pre-search. Show PATENT_NOTE (lib/research/patent.ts) next to it. */
export interface PatentResearchResult {
  status: Exclude<ResearchStatus, "failed">;
  /** Empty when no patent was found. */
  summary: string;
  patents: PatentItem[];
  /** Information the patent research could not find. */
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
   * lets the client re-run just that agent or step without searching (and paying) again.
   * Signed by the server; the client must treat it as an opaque string.
   */
  retryToken?: string;
}

export interface AgentErrors {
  competitor?: AgentFailure;
  market?: AgentFailure;
  grant?: AgentFailure;
  patent?: AgentFailure;
}

/** Which agent a retry token re-runs. */
export type RetryAgent = "competitor" | "market" | "grant" | "patent";

/** Response of `POST /api/research?retry=<agent>`: only that agent's fresh result. */
export interface RetryResponse {
  agent: RetryAgent;
  competitor?: CompetitorResearchResult;
  market?: MarketResearchResult;
  grant?: GrantResearchResult;
  patent?: PatentResearchResult;
}

/**
 * The model-only steps that read the finished report: SWOT, interview questions
 * and feasibility. A failed one can be run again on its own (no web search).
 */
export type ResearchStep = "analysis" | "interview" | "feasibility";

/** Where a step's failure is stored in the result. */
export const STEP_ERROR_FIELD = {
  analysis: "analysisError",
  interview: "interviewError",
  feasibility: "feasibilityError",
} as const satisfies Record<ResearchStep, keyof CompetitorResearchResult>;

/** What a step adds to the report; `missing` is a `missingData` line when there were too few findings. */
export type StepOutput = Pick<
  CompetitorResearchResult,
  "analysis" | "interviewQuestions" | "interviewMeta" | "feasibility"
> & { missing?: string };

/** Response of `POST /api/research?retry=<step>`: only that step's fresh output. */
export type StepRetryResponse = StepOutput & { step: ResearchStep };

/** Which agent or step to fail on purpose (development only, `?simulateAgentError=`). */
export type SimulatedAgentError = RetryAgent | ResearchStep;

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
  | "ACCOUNT_PENDING"
  | "EMAIL_TAKEN"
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
  /** True when the signed-in user is a developer (unlimited, research always saved). */
  developer?: boolean;
}

/** Per-user research credits (each real research uses one). */
export interface ResearchQuota {
  used: number;
  limit: number;
  remaining: number;
  /** True for developer accounts: not counted, no limit (used/limit are then 0). */
  unlimited?: boolean;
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
  /** The user's own note on this research ("" when none). */
  note?: string;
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
