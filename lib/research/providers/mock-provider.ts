import { pick } from "../../i18n";
import {
  MOCK_ANALYSIS,
  MOCK_COMPETITORS,
  MOCK_INTERVIEW,
  MOCK_SNIPPETS,
  MOCK_GAPS,
  MOCK_GRANT,
  MOCK_MARKET,
  MOCK_MISSING_DATA,
} from "../mock-data";
import {
  MOCK_ANALYSIS_EN,
  MOCK_COMPETITORS_EN,
  MOCK_INTERVIEW_EN,
  MOCK_SNIPPETS_EN,
  MOCK_GAPS_EN,
  MOCK_GRANT_EN,
  MOCK_MARKET_EN,
  MOCK_MISSING_DATA_EN,
} from "../mock-data-en";
import { getMarketLabel } from "../options";
import type { Competitor } from "../types";
import type { ResearchProvider } from "./types";

/** Extra fictional competitors so the Deep demo shows its wider search. */
function deepExtras(lang: "tr" | "en"): Competitor[] {
  const rows = [
    ["d", "Demo Rakip D", "Demo Competitor D", "Bahçe sahiplerine yönelik bakım takvimi uygulaması.", "A care-calendar app for garden owners.", "free"],
    ["e", "Demo Rakip E", "Demo Competitor E", "Ziraat mühendisleriyle görüntülü görüşme sunan platform.", "A platform for video calls with agronomists.", "subscription"],
    ["f", "Demo Rakip F", "Demo Competitor F", "Seralar için sensör ve uyarı sistemi satan şirket.", "A company selling sensors and alerts for greenhouses.", "one-time"],
    ["g", "Demo Rakip G", "Demo Competitor G", "Tarım ilaçları için fiyat karşılaştırma sitesi.", "A price-comparison site for crop products.", "free"],
    ["h", "Demo Rakip H", "Demo Competitor H", "Kooperatiflere yönelik verim tahmin yazılımı.", "Yield-forecast software for cooperatives.", "enterprise"],
  ] as const;
  return rows.map(([key, tr, en, descTr, descEn, model]) => ({
    id: `demo-competitor-${key}`,
    name: lang === "en" ? en : tr,
    description: (lang === "en" ? "Fictional example: " : "Kurgusal örnek: ") + (lang === "en" ? descEn : descTr),
    mainFeatures: [],
    pricing: { model, details: lang === "en" ? "Price not found (example)" : "Fiyat bulunamadı (örnek)" },
    sources: [{ title: lang === "en" ? "Example source" : "Örnek kaynak", url: `https://example.com/demo-rakip-${key}` }],
    verification: "unverified",
  }));
}

/** Simulated processing time so the loading state is visible in the demo. */
const MOCK_DELAY_MS = 1500;
const MOCK_ANALYSIS_DELAY_MS = 500;

export const mockProvider: ResearchProvider = {
  name: "mock",

  async runCompetitorResearch(request) {
    await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
    const lang = request.language ?? "tr";

    return {
      id: crypto.randomUUID(),
      request,
      status: "completed",
      dataOrigin: "mock",
      summary: pick(
        lang,
        `Bu bir demo özetidir. "${getMarketLabel(request.targetMarket)}" pazarı için ` +
          "girdiğiniz fikir gerçek bir araştırmaya tabi tutulmadı. Aşağıdaki rakipler " +
          "arayüzü göstermek için oluşturulmuş kurgusal örneklerdir. Gerçek analiz için " +
          "\"Veri kaynağı\" bölümünden \"Gerçek araştırma\" seçeneğini kullanın.",
        `This is a demo summary. The idea you entered was not actually researched for the "${getMarketLabel(request.targetMarket, "en")}" market. ` +
          "The competitors below are fictional examples made to show the interface. " +
          "For a real analysis, choose \"Real research\" under \"Data source\".",
      ),
      competitors: [
        ...pick(lang, MOCK_COMPETITORS, MOCK_COMPETITORS_EN),
        ...(request.analysisType === "deep" ? deepExtras(lang) : []),
      ],
      gaps: pick(lang, MOCK_GAPS, MOCK_GAPS_EN),
      missingData: pick(lang, MOCK_MISSING_DATA, MOCK_MISSING_DATA_EN),
      generatedAt: new Date().toISOString(),
    };
  },

  async runMarketResearch(request) {
    await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
    return pick(request.language ?? "tr", MOCK_MARKET, MOCK_MARKET_EN);
  },

  async runGrantResearch(request) {
    await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
    return pick(request.language ?? "tr", MOCK_GRANT, MOCK_GRANT_EN);
  },

  async runAnalysis(result) {
    // Short pause: in the real flow this step runs after the agents.
    await new Promise((resolve) => setTimeout(resolve, MOCK_ANALYSIS_DELAY_MS));
    return structuredClone(pick(result.request.language ?? "tr", MOCK_ANALYSIS, MOCK_ANALYSIS_EN));
  },

  async runInterview(result) {
    await new Promise((resolve) => setTimeout(resolve, MOCK_ANALYSIS_DELAY_MS));
    return {
      questions: structuredClone(pick(result.request.language ?? "tr", MOCK_INTERVIEW, MOCK_INTERVIEW_EN)),
    };
  },

  snippetsFor(request) {
    return new Map(Object.entries(pick(request.language ?? "tr", MOCK_SNIPPETS, MOCK_SNIPPETS_EN)));
  },
};
