import { pick, type Language } from "../i18n";
import type { AnalysisType, ResearchMode, TargetMarket } from "./types";

export const TARGET_MARKETS: { value: TargetMarket; label: string; labelEn: string }[] = [
  { value: "turkiye", label: "Türkiye", labelEn: "Turkey" },
  { value: "europe", label: "Avrupa", labelEn: "Europe" },
  { value: "usa", label: "ABD", labelEn: "USA" },
  { value: "global", label: "Global", labelEn: "Global" },
];

export interface AnalysisTypeOption {
  value: AnalysisType;
  label: string;
  description: string;
  descriptionEn: string;
  /** Disabled options are shown in the UI but cannot be selected. */
  available: boolean;
}

export const ANALYSIS_TYPES: AnalysisTypeOption[] = [
  {
    value: "quick",
    label: "Quick Analysis",
    description: "Hızlı rakip taraması, kısa pazar özeti ve uygun hibe programları. Daha az API kullanımı.",
    descriptionEn: "Fast competitor scan, a short market summary and matching grant programs. Uses fewer API calls.",
    available: true,
  },
  {
    value: "deep",
    label: "Deep Analysis",
    description:
      "Quick'teki her şey, artı her bulgu için kaynaktan kelimesi kelimesine alıntı ve bulgulara dayalı müşteri görüşme soruları.",
    descriptionEn:
      "Everything in Quick, plus a word-for-word quote from the source for each finding and customer interview questions based on the findings.",
    available: true,
  },
];

export const RESEARCH_MODES: {
  value: ResearchMode;
  label: string;
  labelEn: string;
  description: string;
  descriptionEn: string;
}[] = [
  {
    value: "live",
    label: "Gerçek araştırma",
    labelEn: "Real research",
    description: "Yapay zekâ + web araması. 15–40 sn sürer, API anahtarları gerekir.",
    descriptionEn: "AI + web search. Takes 15–40 s and needs API keys.",
  },
  {
    value: "demo",
    label: "Demo verisi",
    labelEn: "Demo data",
    description: "Kurgusal örnek sonuçlar. Anahtar gerekmez, gerçek araştırma değildir.",
    descriptionEn: "Fictional sample results. No keys needed; this is not real research.",
  },
];

export function getMarketLabel(market: TargetMarket, lang: Language = "tr"): string {
  const found = TARGET_MARKETS.find((m) => m.value === market);
  return found ? pick(lang, found.label, found.labelEn) : market;
}
