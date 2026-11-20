import "server-only";

import type { CompetitorResearchResult, ResearchRequest } from "../types";

/**
 * In-memory TTL cache for research results, so the same request does not hit
 * the AI provider (and its quota) again within the TTL.
 *
 * Week 1 prototype: lost on restart, not shared between server instances.
 */

const DEFAULT_TTL_SECONDS = 600;
const MAX_ENTRIES = 100;

interface Entry {
  value: CompetitorResearchResult;
  expiresAt: number;
}

// Map keeps insertion order, so the first key is the oldest entry.
const entries = new Map<string, Entry>();

function ttlMs(): number {
  const value = Number(process.env.RESEARCH_CACHE_TTL_SECONDS);
  const seconds = Number.isFinite(value) && value >= 0 ? value : DEFAULT_TTL_SECONDS;
  return seconds * 1000;
}

/** Cache key: provider + analysis type + market + language + normalized idea text. */
export function buildCacheKey(provider: string, request: ResearchRequest): string {
  const idea = request.idea.toLocaleLowerCase("tr-TR").replace(/\s+/g, " ").trim();
  return [provider, request.analysisType, request.targetMarket, request.language ?? "tr", idea].join("|");
}

export function getCachedResult(key: string, now = Date.now()): CompetitorResearchResult | null {
  const entry = entries.get(key);
  if (!entry) return null;
  if (entry.expiresAt <= now) {
    entries.delete(key);
    return null;
  }
  return entry.value;
}

export function setCachedResult(
  key: string,
  value: CompetitorResearchResult,
  now = Date.now(),
): void {
  const ttl = ttlMs();
  if (ttl === 0) return; // TTL 0 disables the cache

  entries.delete(key);
  entries.set(key, { value, expiresAt: now + ttl });

  while (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value;
    if (oldest === undefined) break;
    entries.delete(oldest);
  }
}
