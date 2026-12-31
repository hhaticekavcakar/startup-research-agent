import "server-only";

import {
  FinishReason,
  type GenerateContentConfig,
  type GenerateContentResponse,
  type Schema,
} from "@google/genai";

import { ResearchError, withRetrySources } from "../../research/server/errors";
import { formatSearchResultsBlock } from "../search/format";
import type { WebSearchProvider, WebSearchResult } from "../search/types";
import { buildSourceList, interleave } from "../sources";
import type { AiResearchModel, GroundedSource, TokenUsage } from "../types";
import { getGeminiClient, getGeminiModel, thinkingConfigFor } from "./client";
import { MAX_QUOTA_WAIT_MS, mapGeminiError, quotaWaitMs } from "./errors";
import { extractGroundedSources, extractSearchQueries } from "./grounding";

const GROUNDED_TIMEOUT_MS = 45_000;
const STRUCTURED_TIMEOUT_MS = 30_000;
/** Includes thinking tokens, which is why it is a bit above the doc's ~2048. */
const MAX_OUTPUT_TOKENS = 4096;
/**
 * Waits before each retry of a retryable Gemini error (5xx such as 503
 * "high demand", or a network error). Free-tier 503 spikes often last a few
 * seconds, so one 1s retry was not enough in production. Only the Gemini call
 * is repeated: the web search is not, so retries cost no search credits.
 */
export const RETRY_DELAYS_MS = [2_000, 5_000];
/** Two more, longer waits for a 503 spike, only while the report still has time (`waitUntil`). */
export const LONG_RETRY_DELAYS_MS = [10_000, 20_000];

/** Waits of one call for the per-minute limit (the minute can still be full after a short one). */
const MAX_QUOTA_WAITS = 3;

/** Finish reasons that mean the answer was blocked or unusable. */
const BLOCKED_FINISH_REASONS = new Set<string>([
  FinishReason.SAFETY,
  FinishReason.RECITATION,
  FinishReason.BLOCKLIST,
  FinishReason.PROHIBITED_CONTENT,
  FinishReason.SPII,
]);

function toTokenUsage(response: GenerateContentResponse): TokenUsage | undefined {
  const u = response.usageMetadata;
  if (!u) return undefined;
  const thoughts = u.thoughtsTokenCount ?? 0;
  return {
    inputTokens: u.promptTokenCount,
    outputTokens:
      u.candidatesTokenCount !== undefined ? u.candidatesTokenCount + thoughts : undefined,
    totalTokens: u.totalTokenCount,
  };
}

/** Returns the response text, or throws INVALID_AI_RESPONSE if blocked/empty. */
function requireText(response: GenerateContentResponse, step: string): string {
  const blockReason = response.promptFeedback?.blockReason;
  const finishReason = response.candidates?.[0]?.finishReason;
  const text = response.text?.trim() ?? "";

  if (blockReason || (finishReason && BLOCKED_FINISH_REASONS.has(finishReason)) || !text) {
    throw new ResearchError("INVALID_AI_RESPONSE", {
      logNote: `${step}: empty or blocked response (blockReason=${blockReason ?? "-"}, finishReason=${finishReason ?? "-"}).`,
    });
  }
  return text;
}

/**
 * Calls Gemini; on a retryable error (5xx / network) waits and tries again,
 * up to RETRY_DELAYS_MS.length more times (2s, then 5s), then after 10s and 20s
 * if that wait still ends before `waitUntil`. The per-minute limit
 * (429) is waited for too, as long as the wait ends before `waitUntil`. A
 * used-up daily quota, a bad key and timeouts are never retried.
 */
async function generateWithRetry(
  contents: string,
  config: GenerateContentConfig,
  timeoutMs: number,
  waitUntil = Date.now() + MAX_QUOTA_WAIT_MS,
): Promise<GenerateContentResponse> {
  const ai = getGeminiClient();
  const model = getGeminiModel();

  let quotaWaits = 0;
  for (let attempt = 0; ; attempt++) {
    try {
      return await ai.models.generateContent({
        model,
        contents,
        config: { ...config, abortSignal: AbortSignal.timeout(timeoutMs) },
      });
    } catch (err) {
      const quotaWait = quotaWaitMs(err);
      if (quotaWait !== null && quotaWaits < MAX_QUOTA_WAITS && Date.now() + quotaWait <= waitUntil) {
        quotaWaits++;
        attempt--; // not one of the 5xx retries
        console.warn(`[research] Gemini per-minute limit reached; waiting ${Math.round(quotaWait / 1000)}s`);
        await new Promise((resolve) => setTimeout(resolve, quotaWait));
        continue;
      }
      const mapped = mapGeminiError(err);
      const longDelay = LONG_RETRY_DELAYS_MS[attempt - RETRY_DELAYS_MS.length];
      const delay =
        RETRY_DELAYS_MS[attempt] ??
        (longDelay !== undefined && Date.now() + longDelay <= waitUntil ? longDelay : undefined);
      if (!mapped.retryable || delay === undefined) throw mapped;
      console.warn(
        `[research] Gemini ${mapped.logNote ?? mapped.code}; retry ${attempt + 1}/${RETRY_DELAYS_MS.length + LONG_RETRY_DELAYS_MS.length} in ${delay}ms`,
      );
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}

const MAX_SEARCH_QUERIES = 2;

export interface GeminiResearchModelOptions {
  /**
   * External web search (e.g. Tavily). When set, step 1 searches first and
   * passes the results to Gemini WITHOUT the Google Search tool (works on the
   * free tier). When omitted, Gemini's Google Search grounding is used
   * (needs a paid tier for new accounts as of Nov 2026).
   */
  search?: WebSearchProvider;
  /**
   * Time (ms) after which no call starts a wait for the per-minute limit or a long retry, so
   * that all calls of one report together stay within the server's time limit.
   * Without it, each call may wait MAX_QUOTA_WAIT_MS.
   */
  waitUntil?: number;
}

/** Gemini implementation of the provider-independent AiResearchModel. */
export function createGeminiResearchModel(
  options: GeminiResearchModelOptions = {},
): AiResearchModel {
  // Fail fast with CONFIG_MISSING_API_KEY before doing any work.
  getGeminiClient();
  const model = getGeminiModel();
  const { search, waitUntil } = options;

  return {
    provider: search ? `gemini+${search.name}` : "gemini",
    model,

    async groundedResearch(prompt, researchOptions = {}) {
      if (search) {
        let sources: GroundedSource[];
        const snippets = new Map<string, string>();
        let queries: string[] = [];

        const preset = researchOptions.presetSources;
        if (preset && preset.length > 0) {
          // Retry: reuse the search results of the failed attempt (no search credits).
          sources = preset;
          for (const s of preset) if (s.snippet) snippets.set(s.url, s.snippet);
        } else {
          // 1) Search the web (max 2 queries, 1 credit each on Tavily basic).
          queries = (researchOptions.searchQueries ?? [])
            .map((q) => q.trim())
            .filter(Boolean)
            .slice(0, MAX_SEARCH_QUERIES);
          const perQuery: WebSearchResult[][] = [];
          for (const query of queries) {
            perQuery.push(
              await search.search(query, {
                country: researchOptions.country,
                maxResults: researchOptions.maxResults,
                includeDomains: researchOptions.includeDomains,
              }),
            );
          }
          const results = interleave(perQuery);

          // 2) Number the real results S1..Sn; only these URLs can reach the user.
          sources = buildSourceList(results, researchOptions.maxSources).map((s) => ({ ...s }));
          for (const r of results) {
            try {
              const url = new URL(r.url).toString();
              if (!snippets.has(url)) snippets.set(url, r.content);
            } catch {
              // invalid URLs were already dropped by buildSourceList
            }
          }
          // Same sources; the excerpt lets agents cross-check figures.
          sources = sources.map((s) => ({ ...s, snippet: snippets.get(s.url) }));
        }

        // 3) Gemini reads the results (no search tool → free tier is enough).
        //    If it fails, the error carries the results so a retry can skip the search.
        let response: GenerateContentResponse;
        try {
          response = await generateWithRetry(
            `${prompt}\n\n${formatSearchResultsBlock(sources, snippets)}`,
            {
              temperature: 0.2,
              maxOutputTokens: MAX_OUTPUT_TOKENS,
              thinkingConfig: thinkingConfigFor(model, "low"),
            },
            GROUNDED_TIMEOUT_MS,
            waitUntil,
          );
          return {
            text: requireText(response, "search-augmented research"),
            sources,
            searchQueries: queries,
            usage: toTokenUsage(response),
          };
        } catch (err) {
          throw withRetrySources(err, sources);
        }
      }

      const response = await generateWithRetry(
        prompt,
        {
          tools: [{ googleSearch: {} }],
          temperature: 0.2,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          thinkingConfig: thinkingConfigFor(model, "low"),
        },
        GROUNDED_TIMEOUT_MS,
        waitUntil,
      );

      const text = requireText(response, "grounded research");
      const metadata = response.candidates?.[0]?.groundingMetadata;
      return {
        text,
        sources: extractGroundedSources(metadata),
        searchQueries: extractSearchQueries(metadata),
        searchEntryPointHtml: metadata?.searchEntryPoint?.renderedContent || undefined,
        usage: toTokenUsage(response),
      };
    },

    async structuredJson(prompt, schema) {
      const response = await generateWithRetry(
        prompt,
        {
          responseMimeType: "application/json",
          responseSchema: schema as Schema,
          temperature: 0,
          maxOutputTokens: MAX_OUTPUT_TOKENS,
          thinkingConfig: thinkingConfigFor(model, "minimal"),
        },
        STRUCTURED_TIMEOUT_MS,
        waitUntil,
      );

      const text = requireText(response, "structured json");
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch (err) {
        throw new ResearchError("INVALID_AI_RESPONSE", {
          cause: err,
          logNote: "structured json: response is not valid JSON.",
        });
      }
      return { json, usage: toTokenUsage(response) };
    },
  };
}
