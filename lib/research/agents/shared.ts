import "server-only";

import type { GroundedSource, TokenUsage } from "../../ai/types";
import { pick, type Language } from "../../i18n";
import type { MarketFinding, SourceLink, TargetMarket } from "../types";

/**
 * Helpers shared by the research agents (competitor, market).
 * Everything here is pure; the model's output is always treated as untrusted.
 */

/** Fixed disclaimer added by the backend (the model's summary is not trusted for this). */
export const AI_DISCLAIMER =
  "Bu sonuçlar yapay zekâ ve web araması ile üretilmiştir; karar vermeden önce kaynakları kontrol edin.";

export const NO_SOURCES_MESSAGE = "Web araması doğrulanabilir kaynak döndürmedi";

/** Language of a request (missing means Turkish). */
export const langOf = (request: { language?: Language }): Language => request.language ?? "tr";

export const aiDisclaimer = (lang: Language) =>
  pick(
    lang,
    AI_DISCLAIMER,
    "These results were produced with AI and web search; check the sources before making decisions.",
  );

export const noSourcesMessage = (lang: Language) =>
  pick(lang, NO_SOURCES_MESSAGE, "The web search returned no verifiable sources");

/** Shown in "missing information" when a report has too few sourced findings for a SWOT. */
export const noAnalysisMessage = (lang: Language) =>
  pick(
    lang,
    "SWOT analizi için yeterli kaynaklı bulgu bulunamadı",
    "Not enough sourced findings for a SWOT analysis",
  );

/** Shown in "missing information" when Deep Analysis has too few sourced findings for interview questions. */
export const noInterviewMessage = (lang: Language) =>
  pick(
    lang,
    "Müşteri görüşme soruları için yeterli kaynaklı bulgu bulunamadı",
    "Not enough sourced findings for customer interview questions",
  );

/** Shown in "missing information" when Deep Analysis has too few sourced findings for a feasibility report. */
export const noFeasibilityMessage = (lang: Language) =>
  pick(
    lang,
    "Fizibilite raporu için yeterli kaynaklı bulgu bulunamadı",
    "Not enough sourced findings for a feasibility report",
  );

/** The "write in this language" rule of the model prompts. */
export const outputLanguageRule = (lang: Language) =>
  pick(
    lang,
    "Yanıtı Türkçe yaz. Türkçe karakterleri (ç, ğ, ı, ö, ş, ü) mutlaka doğru kullan.",
    "Write the answer in English.",
  );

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

const compact = (text: string) =>
  text.toLocaleLowerCase("en-US").replace(/[^\p{L}\p{N}]+/gu, "");

/**
 * Names a product may appear under in a source: the full name, the part before
 * "(" or " by ", and the text inside parentheses ("Sai (Simular)" → Sai, Simular).
 * Only names of 3+ letters/digits are used (shorter ones match by accident).
 */
export function nameCandidates(name: string): string[] {
  const parts = [name];
  const paren = name.match(/\(([^)]+)\)/);
  if (paren) parts.push(paren[1]);
  parts.push(name.replace(/\([^)]*\)/g, " "));
  parts.push(...name.split(/\s+by\s+/i));
  return [...new Set(parts.map(compact).filter((p) => p.length >= 3))];
}

/**
 * True when one of the sources names the product in its title, address or
 * search excerpt. A presence check, not proof: it catches a source that is
 * about another company, not a source that misdescribes the right one.
 */
export function sourcesMentionName(
  name: string,
  sources: { title: string; url: string; snippet?: string }[],
): boolean {
  const candidates = nameCandidates(name);
  if (candidates.length === 0) return true; // nothing to compare
  const haystacks = sources.map((s) => compact(`${s.title} ${s.url} ${s.snippet ?? ""}`));
  return haystacks.some((h) => candidates.some((c) => h.includes(c)));
}

/**
 * Cleans a model-written list of claims with source ids: keeps text, drops
 * duplicates and junk, maps ids to real sources. Claims without a source stay
 * (shown as "no source found"); they are never given an invented one.
 */
export function normalizeFindingList(
  value: unknown,
  sourcesById: Map<string, GroundedSource>,
  maxItems = 5,
  maxChars = 300,
): MarketFinding[] {
  const findings: MarketFinding[] = [];
  const seen = new Set<string>();
  if (!Array.isArray(value)) return findings;
  for (const item of value) {
    if (findings.length >= maxItems) break;
    if (!isRecord(item)) continue;
    const text = cleanText(item.text, maxChars);
    const key = text.toLocaleLowerCase("tr-TR");
    if (!text || seen.has(key)) continue;
    seen.add(key);
    findings.push({ text, sources: resolveSources(item.sourceIds, sourcesById) });
  }
  return findings;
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
