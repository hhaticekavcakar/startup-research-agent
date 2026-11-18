import "server-only";

import { ResearchError } from "../server/errors";
import type { ResearchMode } from "../types";
import { geminiProvider } from "./gemini-provider";
import { mockProvider } from "./mock-provider";
import type { ResearchProvider } from "./types";

/**
 * Returns the active research provider (it runs both the competitor and the
 * market agent), chosen by RESEARCH_PROVIDER:
 *   - "mock" (default): demo data, no API key needed.
 *   - "gemini": real research with Gemini + web search (Tavily by default).
 *     Needs GEMINI_API_KEY (and TAVILY_API_KEY) in `.env.local`
 *     (`.env*` files are git-ignored).
 *
 * The UI can also ask for a mode explicitly (`?mode=` on the request):
 *   - "demo": always the mock provider.
 *   - "live": the configured provider; if that is only the mock provider,
 *     throws LIVE_RESEARCH_DISABLED so demo data is never shown as real.
 *   - undefined: RESEARCH_PROVIDER as-is (backward compatible).
 *
 * To add another provider (e.g. OpenAI / Claude), implement `ResearchProvider`
 * (or a new `AiResearchModel` under `lib/ai/`) and register it below.
 */
const providers: Record<string, ResearchProvider> = {
  mock: mockProvider,
  gemini: geminiProvider,
};

export function getResearchProvider(mode?: ResearchMode): ResearchProvider {
  if (mode === "demo") return mockProvider;

  const name = process.env.RESEARCH_PROVIDER ?? "mock";
  const provider = providers[name];
  if (!provider) {
    throw new Error(`Unknown RESEARCH_PROVIDER "${name}".`);
  }
  if (mode === "live" && provider === mockProvider) {
    throw new ResearchError("LIVE_RESEARCH_DISABLED", {
      logNote: `RESEARCH_PROVIDER is "${name}". Set RESEARCH_PROVIDER=gemini in .env.local for real research.`,
    });
  }
  return provider;
}

export type { ResearchProvider } from "./types";
