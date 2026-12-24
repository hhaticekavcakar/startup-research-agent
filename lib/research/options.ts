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
    description: "Rakipler, kısa pazar özeti, uygun hibeler ve SWOT. Saniyeler içinde hazır.",
    descriptionEn: "Competitors, a short market summary, matching grants and a SWOT. Ready within seconds.",
    available: true,
  },
  {
    value: "deep",
    label: "Deep Analysis",
    description:
      "Quick'teki her şey, artı fizibilite sonucu, benzer patentler, bulguların kaynakta yazan cümleleri ve müşterilerine sorabileceğin görüşme soruları.",
    descriptionEn:
      "Everything in Quick, plus a feasibility verdict, similar patents, the source sentences behind the findings and interview questions to ask your customers.",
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
    description: "Yapay zekâ + web araması.",
    descriptionEn: "AI + web search.",
  },
  {
    value: "demo",
    label: "Örnek rapor",
    labelEn: "Sample report",
    description: "Önceden araştırılmış tek bir fikir; senin fikrin araştırılmaz.",
    descriptionEn: "One idea researched earlier; your own idea is not researched.",
  },
];

export function getMarketLabel(market: TargetMarket, lang: Language = "tr"): string {
  const found = TARGET_MARKETS.find((m) => m.value === market);
  return found ? pick(lang, found.label, found.labelEn) : market;
}
