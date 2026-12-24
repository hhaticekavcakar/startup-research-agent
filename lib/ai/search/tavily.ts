import "server-only";

import { ResearchError } from "../../research/server/errors";
import type { WebSearchOptions, WebSearchProvider, WebSearchResult } from "./types";

/**
 * Tavily web search (https://docs.tavily.com). Free plan: 1,000 credits per
 * month, no credit card; a "basic" search costs 1 credit. When credits run
 * out, Tavily returns HTTP 432 and nothing is charged.
 */

const TAVILY_URL = "https://api.tavily.com/search";
const TIMEOUT_MS = 20_000;
const MAX_QUERY_CHARS = 380;
const DEFAULT_MAX_RESULTS = 6;
const RETRY_DELAY_MS = 1_000;

/** Reads `results[]` from a Tavily response. Untrusted input → defensive. Pure. */
export function parseTavilyResults(json: unknown): WebSearchResult[] {
  if (typeof json !== "object" || json === null) return [];
  const results = (json as { results?: unknown }).results;
  if (!Array.isArray(results)) return [];

  const parsed: WebSearchResult[] = [];
  for (const item of results) {
    if (typeof item !== "object" || item === null) continue;
    const { title, url, content } = item as Record<string, unknown>;
    if (typeof url !== "string" || url.trim() === "") continue;
    parsed.push({
      url: url.trim(),
      title: typeof title === "string" ? title.trim() : "",
      content: typeof content === "string" ? content.trim() : "",
    });
  }
  return parsed;
}

/** Maps a Tavily HTTP status to a ResearchError (Bölüm 14 codes). */
function errorForStatus(status: number, retryAfter: string | null): ResearchError {
  if (status === 429 || status === 432 || status === 433) {
    const seconds = Number(retryAfter);
    return new ResearchError("QUOTA_EXCEEDED", {
      logNote: `Tavily returned HTTP ${status} (rate or plan limit).`,
      retryAfterSeconds: Number.isFinite(seconds) && seconds > 0 ? seconds : 60,
    });
  }
  if (status >= 500) {
    return new ResearchError("UPSTREAM_ERROR", {
      logNote: `Tavily returned HTTP ${status}.`,
      retryable: true,
    });
  }
  return new ResearchError("UPSTREAM_ERROR", {
    logNote: `Tavily returned HTTP ${status}. Check TAVILY_API_KEY.`,
  });
}

export function createTavilySearch(): WebSearchProvider {
  const apiKey = process.env.TAVILY_API_KEY?.trim();
  if (!apiKey) {
    throw new ResearchError("CONFIG_MISSING_API_KEY", {
      logNote: "TAVILY_API_KEY is empty. Add it to .env.local and restart the server.",
    });
  }

  async function searchOnce(query: string, { country, maxResults, includeDomains }: WebSearchOptions) {
    let response: Response;
    try {
      response = await fetch(TAVILY_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({
          query: query.slice(0, MAX_QUERY_CHARS),
          search_depth: "basic", // 1 credit
          topic: "general",
          max_results: maxResults ?? DEFAULT_MAX_RESULTS,
          include_answer: false,
          ...(country ? { country } : {}),
          ...(includeDomains?.length ? { include_domains: includeDomains } : {}),
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (err) {
      const name = err instanceof Error ? err.name : "";
      if (name === "AbortError" || name === "TimeoutError") {
        throw new ResearchError("UPSTREAM_TIMEOUT", { cause: err, logNote: "Tavily timed out." });
      }
      throw new ResearchError("UPSTREAM_ERROR", {
        cause: err,
        logNote: "Network error while calling Tavily (is api.tavily.com reachable?).",
        retryable: true,
      });
    }

    if (!response.ok) throw errorForStatus(response.status, response.headers.get("retry-after"));

    const json: unknown = await response.json().catch(() => null);
    return parseTavilyResults(json);
  }

  return {
    name: "tavily",
    async search(query, options = {}) {
      for (let attempt = 1; ; attempt++) {
        try {
          return await searchOnce(query, options);
        } catch (err) {
          const retryable = err instanceof ResearchError && err.retryable;
          if (attempt >= 2 || !retryable) throw err;
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
        }
      }
    },
  };
}
