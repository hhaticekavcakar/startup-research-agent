/**
 * Labels of the feasibility report (Deep Analysis), shared by the PDF and the
 * report page. Client-safe: no server imports.
 */
import type { FeasibilitySectionKey, FeasibilityVerdict } from "./types";

type Text = { tr: string; en: string };

/** Sections in the order they are shown. */
export const FEASIBILITY_SECTIONS: readonly { key: FeasibilitySectionKey; label: Text }[] = [
  { key: "market", label: { tr: "Pazar", en: "Market" } },
  { key: "competition", label: { tr: "Rekabet", en: "Competition" } },
  { key: "revenueModel", label: { tr: "Gelir modeli", en: "Revenue model" } },
  { key: "startupCosts", label: { tr: "Başlangıç maliyetleri", en: "Startup costs" } },
  { key: "risks", label: { tr: "Riskler", en: "Risks" } },
];

export const FEASIBILITY_VERDICTS: Record<FeasibilityVerdict, Text> = {
  viable: { tr: "Uygulanabilir", en: "Viable" },
  conditional: { tr: "Koşullu", en: "Conditional" },
  weak: { tr: "Zayıf", en: "Weak" },
};

/** Shown for a section without items: a gap is stated, never filled in. */
export const FEASIBILITY_EMPTY: Text = {
  tr: "Bu konuda kaynaklı bilgi bulunamadı.",
  en: "No sourced information was found on this.",
};

/** Must be shown next to the verdict. */
export const FEASIBILITY_NOTE: Text = {
  tr: "Sonuç, bu rapordaki kaynaklı bulgulara dayanan bir yapay zekâ değerlendirmesidir; yatırım tavsiyesi ya da garanti değildir.",
  en: "The verdict is an AI assessment of the sourced findings in this report; it is not investment advice or a guarantee.",
};
