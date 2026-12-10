/**
 * Fixed criteria of the Opportunity & Risk Matrix (Week 5).
 *
 * The same text goes into the model prompt (so the scores follow it) and can
 * be shown in the UI legend and the PDF (so the user sees how scores are
 * given). Client-safe: no server imports.
 */
import type { Language } from "../i18n";
import type { MatrixItem, MatrixLevel } from "./types";

export const MATRIX_LEVELS: readonly MatrixLevel[] = ["low", "medium", "high"] as const;

type Text = { tr: string; en: string };

export const LEVEL_LABELS: Record<MatrixLevel, Text> = {
  low: { tr: "Düşük", en: "Low" },
  medium: { tr: "Orta", en: "Medium" },
  high: { tr: "Yüksek", en: "High" },
};

/** Impact: how much the idea's success would change if it happens. */
export const IMPACT_CRITERIA: Record<MatrixLevel, Text> = {
  high: {
    tr: "Talebi, gelir modelini veya pazara girişi doğrudan belirler; tek başına fikri başarılı kılabilir ya da durdurabilir.",
    en: "Directly decides demand, the revenue model or market entry; on its own it can make or stop the idea.",
  },
  medium: {
    tr: "Büyüme hızını, maliyeti veya müşteri kazanımını belirgin şekilde etkiler, ama fikri tek başına belirlemez.",
    en: "Clearly affects growth, cost or customer acquisition, but does not decide the idea on its own.",
  },
  low: {
    tr: "Sınırlı veya dolaylı etki; bir ayrıntıyı ya da küçük bir kitleyi etkiler.",
    en: "Limited or indirect effect; touches a detail or a small group of customers.",
  },
};

/** Likelihood: how sure the findings make it that it happens. */
export const LIKELIHOOD_CRITERIA: Record<MatrixLevel, Text> = {
  high: {
    tr: "Kaynaklar bunun şu an yaşandığını ya da zaten var olduğunu söylüyor.",
    en: "The sources say it is happening now or already exists.",
  },
  medium: {
    tr: "Kaynaklar bir eğilim, plan veya beklenti olarak anlatıyor.",
    en: "The sources describe it as a trend, a plan or an expectation.",
  },
  low: {
    tr: "Kaynaklar yalnızca bir olasılık olarak anıyor ya da dolaylı işaret veriyor.",
    en: "The sources only mention it as a possibility or give an indirect sign.",
  },
};

/** Shown next to the matrix: the scores are an assessment, not data. */
export const MATRIX_NOTE: Text = {
  tr: "Puanlar, yukarıdaki kaynaklı bulgulara dayanan bir yapay zekâ değerlendirmesidir; ölçülmüş veri değildir.",
  en: "The scores are an AI assessment based on the sourced findings above; they are not measured data.",
};

export const levelLabel = (level: MatrixLevel, lang: Language) => LEVEL_LABELS[level][lang];

const RANK: Record<MatrixLevel, number> = { low: 1, medium: 2, high: 3 };

/**
 * Priority of a matrix item (1–9: impact × likelihood). Lets the UI sort
 * items and pick the "act first" corner (high × high).
 */
export function matrixPriority(item: Pick<MatrixItem, "impact" | "likelihood">): number {
  return RANK[item.impact] * RANK[item.likelihood];
}

/** The criteria as prompt text (one language, fixed order high → low). */
export function criteriaForPrompt(lang: Language): string {
  const lines = (title: string, criteria: Record<MatrixLevel, Text>) =>
    `${title}\n${(["high", "medium", "low"] as const)
      .map((level) => `  - "${level}": ${criteria[level][lang]}`)
      .join("\n")}`;
  return `${lines(lang === "en" ? "impact:" : "impact (etki):", IMPACT_CRITERIA)}\n${lines(
    lang === "en" ? "likelihood:" : "likelihood (olasılık):",
    LIKELIHOOD_CRITERIA,
  )}`;
}
