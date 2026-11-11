import "server-only";

import { geminiProvider } from "./gemini-provider";
import { mockProvider } from "./mock-provider";
import type { ResearchProvider } from "./types";

/**
 * Returns the active research provider, chosen by RESEARCH_PROVIDER:
 *   - "mock" (default): demo data, no API key needed.
 *   - "gemini": real research with Gemini + Google Search grounding.
 *     Needs GEMINI_API_KEY in `.env.local` (`.env*` files are git-ignored).
 *
 * To add another provider (e.g. OpenAI / Claude), implement `ResearchProvider`
 * (or a new `AiResearchModel` under `lib/ai/`) and register it below.
 */
const providers: Record<string, ResearchProvider> = {
  mock: mockProvider,
  gemini: geminiProvider,
};

export function getResearchProvider(): ResearchProvider {
  const name = process.env.RESEARCH_PROVIDER ?? "mock";
  const provider = providers[name];
  if (!provider) {
    throw new Error(`Unknown RESEARCH_PROVIDER "${name}".`);
  }
  return provider;
}

export type { ResearchProvider } from "./types";
