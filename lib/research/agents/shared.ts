import "server-only";

import type { GroundedSource, TokenUsage } from "../../ai/types";
import type { SourceLink, TargetMarket } from "../types";

/**
 * Helpers shared by the research agents (competitor, market).
 * Everything here is pure; the model's output is always treated as untrusted.
 */

/** Fixed disclaimer added by the backend (the model's summary is not trusted for this). */
export const AI_DISCLAIMER =
  "Bu sonuçlar yapay zekâ ve web araması ile üretilmiştir; karar vermeden önce kaynakları kontrol edin.";

export const NO_SOURCES_MESSAGE = "Web araması doğrulanabilir kaynak döndürmedi";

/** Country hint for web search (Tavily format). Europe/global: no hint. */
export const SEARCH_COUNTRY: Record<TargetMarket, string | undefined> = {
  turkiye: "turkey",
  usa: "united states",
  europe: undefined,
  global: undefined,
};

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Trims, collapses whitespace and cuts long text with "…". */
export function cleanText(value: unknown, maxChars: number): string {
  if (typeof value !== "string") return "";
  const text = value.replace(/\s+/g, " ").trim();
  return text.length > maxChars ? `${text.slice(0, maxChars - 1).trimEnd()}…` : text;
}

/**
 * User text goes inside <fikir> tags and is treated as data. We strip the tag
 * names from the text so the user cannot "close" the tag and add instructions.
 */
export function sanitizeIdea(idea: string): string {
  return idea.replace(/<\/?\s*fikir\s*>/gi, " ").trim();
}

/** Maps "S1"-style ids to real grounding sources. Unknown ids are dropped. */
export function resolveSources(
  value: unknown,
  sourcesById: Map<string, GroundedSource>,
): SourceLink[] {
  if (!Array.isArray(value)) return [];
  const links: SourceLink[] = [];
  const seenUrls = new Set<string>();
  for (const rawId of value) {
    if (typeof rawId !== "string") continue;
    const source = sourcesById.get(rawId.trim().toUpperCase());
    if (!source || seenUrls.has(source.url)) continue;
    seenUrls.add(source.url);
    links.push({ title: source.title, url: source.url });
  }
  return links;
}

/** Adds `item` unless an entry with the same text (case-insensitive) exists. */
export function addMissing(list: string[], item: string): void {
  const key = item.toLocaleLowerCase("tr-TR");
  if (!list.some((existing) => existing.toLocaleLowerCase("tr-TR") === key)) list.push(item);
}

export function addUsage(a?: TokenUsage, b?: TokenUsage): TokenUsage | undefined {
  if (!a) return b;
  if (!b) return a;
  const sum = (x?: number, y?: number) =>
    x === undefined && y === undefined ? undefined : (x ?? 0) + (y ?? 0);
  return {
    inputTokens: sum(a.inputTokens, b.inputTokens),
    outputTokens: sum(a.outputTokens, b.outputTokens),
    totalTokens: sum(a.totalTokens, b.totalTokens),
  };
}
