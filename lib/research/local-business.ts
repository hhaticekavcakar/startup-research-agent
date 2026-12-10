/**
 * Local business research (Week 5): "I want to open a shop here; who are my
 * neighbours, what do they charge, what do I need and who can support me?"
 *
 * Shared contract between the UI and `POST /api/local-business`. Every
 * finding points to the numbered `sources` list with `refs` (1-based), the
 * same way the Bostanlı demo does. Client-safe: no server imports.
 */
import type { Language } from "../i18n";
import type { DataOrigin, ResearchMeta, SourceLink, MatrixLevel } from "./types";

export interface LocalBusinessRequest {
  /** What the shop is, e.g. "dondurmacı", "kahve dükkânı", "berber". */
  businessType: string;
  /** Country, e.g. "Türkiye". */
  country: string;
  city: string;
  district: string;
  /** Neighbourhood or street; optional. */
  neighborhood?: string;
  /** Anything else about the plan, e.g. "kahve de satacağım"; optional. */
  notes?: string;
  /** Language the agent writes in. Missing means Turkish. */
  language?: Language;
}

/** 1-based positions in `LocalBusinessResult.sources`. Never empty for a finding. */
export type Refs = number[];

export interface LocalRival {
  name: string;
  /** Address or area as the source gives it. */
  place: string;
  /** What the source says the place is known for. */
  knownFor: string[];
  /** Only when a source states it; never estimated. */
  price: string | null;
  refs: Refs;
}

export interface LocalStep {
  /** Permit or registration, e.g. "İşyeri açma ve çalışma ruhsatı". */
  title: string;
  /** Where and how, as the source says. */
  text: string;
  refs: Refs;
}

export interface LocalSupport {
  name: string;
  provider: string;
  /** e.g. "Sıfır faizli kredi", "Eğitim". */
  kind: string;
  amount: string | null;
  deadline: string | null;
  /** True when the deadline in the source has passed. */
  possiblyClosed?: boolean;
  /** Who can apply. */
  who: string;
  /** Why it fits this business, with any condition. */
  fit: string;
  refs: Refs;
}

export interface LocalFinding {
  text: string;
  refs: Refs;
}

export interface LocalBusinessResult {
  id: string;
  request: LocalBusinessRequest;
  dataOrigin: DataOrigin;
  /** 2–3 sentences. */
  summary: string;
  rivals: LocalRival[];
  /** What is needed to open (permits, registrations, certificates). */
  steps: LocalStep[];
  supports: LocalSupport[];
  /** Local market notes (population, competition, seasonality…). */
  market: LocalFinding[];
  risks: LocalFinding[];
  /** What could not be found; shown as is, never guessed. */
  missingData: string[];
  /** Absent in the demo and when too few sourced items were left. */
  swot?: LocalSwot;
  /** Numbered source list; `refs` point here (1-based). */
  sources: SourceLink[];
  generatedAt: string;
  meta?: ResearchMeta;
}

/** An opportunity or threat of the local SWOT, scored like the main matrix. */
export interface LocalMatrixFinding extends LocalFinding {
  impact: MatrixLevel;
  likelihood: MatrixLevel;
  reason: string;
}

/** SWOT of opening this shop in this place, built from the sourced findings (no extra search). */
export interface LocalSwot {
  summary: string;
  strengths: LocalFinding[];
  weaknesses: LocalFinding[];
  opportunities: LocalMatrixFinding[];
  threats: LocalMatrixFinding[];
}

/** Response of a failed `POST /api/local-business` (same shape as /api/research). */
export interface LocalBusinessApiError {
  error: string;
  code?: string;
  fieldErrors?: Partial<Record<keyof LocalBusinessRequest, string>>;
}

export const LOCAL_LIMITS = { businessType: 60, place: 80, notes: 300 } as const;

const MIN = 2;

/** Shared by the form and the API: trims, checks lengths, fills the defaults. */
export function validateLocalRequest(
  body: unknown,
): { data?: LocalBusinessRequest; fieldErrors?: LocalBusinessApiError["fieldErrors"] } {
  const b = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");
  const lang: Language = b.language === "en" ? "en" : "tr";
  const tooShort = lang === "en" ? "Too short." : "Çok kısa.";
  const tooLong = lang === "en" ? "Too long." : "Çok uzun.";
  const fieldErrors: NonNullable<LocalBusinessApiError["fieldErrors"]> = {};
  const required = (key: "businessType" | "city" | "district", max: number) => {
    const v = str(b[key]);
    if (v.length < MIN) fieldErrors[key] = tooShort;
    else if (v.length > max) fieldErrors[key] = tooLong;
    return v;
  };
  const businessType = required("businessType", LOCAL_LIMITS.businessType);
  const city = required("city", LOCAL_LIMITS.place);
  const district = required("district", LOCAL_LIMITS.place);
  const neighborhood = str(b.neighborhood).slice(0, LOCAL_LIMITS.place);
  const notes = str(b.notes);
  if (notes.length > LOCAL_LIMITS.notes) fieldErrors.notes = tooLong;
  if (Object.keys(fieldErrors).length > 0) return { fieldErrors };
  return {
    data: {
      businessType,
      country: str(b.country) || "Türkiye",
      city,
      district,
      ...(neighborhood ? { neighborhood } : {}),
      ...(notes ? { notes } : {}),
      language: lang,
    },
  };
}
