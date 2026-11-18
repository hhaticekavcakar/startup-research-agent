import { MOCK_COMPETITORS, MOCK_MARKET, MOCK_MISSING_DATA } from "../mock-data";
import { getMarketLabel } from "../options";
import type { ResearchProvider } from "./types";

/** Simulated processing time so the loading state is visible in the demo. */
const MOCK_DELAY_MS = 1500;

export const mockProvider: ResearchProvider = {
  name: "mock",

  async runCompetitorResearch(request) {
    await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));

    return {
      id: crypto.randomUUID(),
      request,
      status: "completed",
      dataOrigin: "mock",
      summary:
        `Bu bir demo özetidir. "${getMarketLabel(request.targetMarket)}" pazarı için ` +
        "girdiğiniz fikir gerçek bir araştırmaya tabi tutulmadı. Aşağıdaki rakipler " +
        "arayüzü göstermek için oluşturulmuş kurgusal örneklerdir. Gerçek analiz için " +
        "\"Veri kaynağı\" bölümünden \"Gerçek araştırma\" seçeneğini kullanın.",
      competitors: MOCK_COMPETITORS,
      missingData: MOCK_MISSING_DATA,
      generatedAt: new Date().toISOString(),
    };
  },

  async runMarketResearch() {
    await new Promise((resolve) => setTimeout(resolve, MOCK_DELAY_MS));
    return MOCK_MARKET;
  },
};
