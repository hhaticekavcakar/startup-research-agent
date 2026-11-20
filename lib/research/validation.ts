import { isLanguage, pick } from "../i18n";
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

  // Unknown or missing language → Turkish (the default).
  const language = isLanguage(raw.language) ? raw.language : "tr";

  const idea = typeof raw.idea === "string" ? raw.idea.trim() : "";
  if (!idea) {
    fieldErrors.idea = pick(language, "Lütfen girişim fikrinizi yazın.", "Please describe your startup idea.");
  } else if (idea.length < IDEA_MIN_LENGTH) {
    fieldErrors.idea = pick(
      language,
      `Fikir en az ${IDEA_MIN_LENGTH} karakter olmalı.`,
      `The idea must be at least ${IDEA_MIN_LENGTH} characters.`,
    );
  } else if (idea.length > IDEA_MAX_LENGTH) {
    fieldErrors.idea = pick(
      language,
      `Fikir en fazla ${IDEA_MAX_LENGTH} karakter olabilir.`,
      `The idea can be at most ${IDEA_MAX_LENGTH} characters.`,
    );
  }

  const market = TARGET_MARKETS.find((m) => m.value === raw.targetMarket);
  if (!market) {
    fieldErrors.targetMarket = pick(language, "Lütfen bir hedef pazar seçin.", "Please choose a target market.");
  }

  const analysis = ANALYSIS_TYPES.find((a) => a.value === raw.analysisType);
  if (!analysis) {
    fieldErrors.analysisType = pick(language, "Lütfen bir analiz türü seçin.", "Please choose an analysis type.");
  } else if (!analysis.available) {
    fieldErrors.analysisType = pick(
      language,
      `${analysis.label} henüz kullanılamıyor.`,
      `${analysis.label} is not available yet.`,
    );
  }

  if (Object.keys(fieldErrors).length > 0 || !market || !analysis) {
    return { fieldErrors };
  }

  return {
    data: { idea, targetMarket: market.value, analysisType: analysis.value, language },
    fieldErrors,
  };
}
