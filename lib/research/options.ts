import type { AnalysisType, TargetMarket } from "./types";

export const TARGET_MARKETS: { value: TargetMarket; label: string }[] = [
  { value: "turkiye", label: "Türkiye" },
  { value: "europe", label: "Avrupa" },
  { value: "usa", label: "ABD" },
  { value: "global", label: "Global" },
];

export interface AnalysisTypeOption {
  value: AnalysisType;
  label: string;
  description: string;
  /** Disabled options are shown in the UI but cannot be selected. */
  available: boolean;
}

export const ANALYSIS_TYPES: AnalysisTypeOption[] = [
  {
    value: "quick",
    label: "Quick Analysis",
    description: "Hızlı rakip taraması ve kısa pazar özeti. Daha az API kullanımı.",
    available: true,
  },
  {
    value: "deep",
    label: "Deep Analysis",
    description:
      "Dört araştırma ajanı ile pazar, rakip, patent ve hibe araştırması, PDF rapor.",
    available: false,
  },
];

export function getMarketLabel(market: TargetMarket): string {
  return TARGET_MARKETS.find((m) => m.value === market)?.label ?? market;
}
