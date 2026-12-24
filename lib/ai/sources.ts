import "server-only";

import type { GroundedSource } from "./types";

/** Sources an agent reads by default. */
export const MAX_SOURCES = 10;
/** The most an agent may ask for (Deep Analysis looks for more competitors). */
export const MAX_SOURCES_DEEP = 16;

/**
 * Merges the results of several searches by rank: the best of each first, then
 * the second of each… Without this the first search fills the source list and
 * the second one, already paid for, is cut off.
 */
export function interleave<T>(lists: T[][]): T[] {
  const longest = Math.max(0, ...lists.map((list) => list.length));
  return Array.from({ length: longest }, (_, i) => lists.flatMap((list) => list.slice(i, i + 1))).flat();
}

export interface RawSource {
  url?: string;
  title?: string;
  domain?: string;
}

/**
 * Turns raw search results into a numbered source list (S1..Sn).
 * Only valid http(s) URLs are kept, duplicates are removed, at most `max`.
 * These are the ONLY URLs that may appear in the API response.
 */
export function buildSourceList(items: Iterable<RawSource>, max = MAX_SOURCES): GroundedSource[] {
  const sources: GroundedSource[] = [];
  const seen = new Set<string>();

  for (const item of items) {
    const uri = item?.url?.trim();
    if (!uri) continue;

    let parsed: URL;
    try {
      parsed = new URL(uri);
    } catch {
      continue;
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") continue;

    const url = parsed.toString();
    if (seen.has(url)) continue;
    seen.add(url);

    const domain = item.domain?.trim() || parsed.hostname.replace(/^www\./, "");
    const title = item.title?.trim() || domain;
    sources.push({ id: `S${sources.length + 1}`, title, url, domain });

    if (sources.length >= max) break;
  }

  return sources;
}
