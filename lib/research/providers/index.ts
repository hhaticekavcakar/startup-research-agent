import "server-only";

import { mockProvider } from "./mock-provider";
import type { ResearchProvider } from "./types";

/**
 * Returns the active research provider.
 *
 * To add a real provider (e.g. Gemini):
 *   1. Create `gemini-provider.ts` implementing `ResearchProvider`.
 *   2. Register it below.
 *   3. Set `RESEARCH_PROVIDER=gemini` and the API key in `.env.local`
 *      (`.env*` files are git-ignored — never commit keys).
 */
const providers: Record<string, ResearchProvider> = {
  mock: mockProvider,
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
