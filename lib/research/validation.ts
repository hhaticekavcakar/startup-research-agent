import { ANALYSIS_TYPES, TARGET_MARKETS } from "./options";
import type { ResearchApiError, ResearchRequest } from "./types";

export const IDEA_MIN_LENGTH = 20;
export const IDEA_MAX_LENGTH = 2000;

export type FieldErrors = NonNullable<ResearchApiError["fieldErrors"]>;

/**
 * Validates a research request. Used both in the browser (instant feedback)
 * and in the API route (never trust the client).
 */
export function validateResearchRequest(input: unknown): {
  data?: ResearchRequest;
  fieldErrors: FieldErrors;
} {
  const fieldErrors: FieldErrors = {};
  const raw = (typeof input === "object" && input !== null ? input : {}) as Record<
    string,
    unknown
  >;

  const idea = typeof raw.idea === "string" ? raw.idea.trim() : "";
  if (!idea) {
    fieldErrors.idea = "Lütfen girişim fikrinizi yazın.";
  } else if (idea.length < IDEA_MIN_LENGTH) {
    fieldErrors.idea = `Fikir en az ${IDEA_MIN_LENGTH} karakter olmalı.`;
  } else if (idea.length > IDEA_MAX_LENGTH) {
    fieldErrors.idea = `Fikir en fazla ${IDEA_MAX_LENGTH} karakter olabilir.`;
  }

  const market = TARGET_MARKETS.find((m) => m.value === raw.targetMarket);
  if (!market) {
    fieldErrors.targetMarket = "Lütfen bir hedef pazar seçin.";
  }

  const analysis = ANALYSIS_TYPES.find((a) => a.value === raw.analysisType);
  if (!analysis) {
    fieldErrors.analysisType = "Lütfen bir analiz türü seçin.";
  } else if (!analysis.available) {
    fieldErrors.analysisType = `${analysis.label} henüz kullanılamıyor.`;
  }

  if (Object.keys(fieldErrors).length > 0 || !market || !analysis) {
    return { fieldErrors };
  }

  return {
    data: { idea, targetMarket: market.value, analysisType: analysis.value },
    fieldErrors,
  };
}
