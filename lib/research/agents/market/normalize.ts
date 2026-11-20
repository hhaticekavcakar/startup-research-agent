import "server-only";

import type { GroundedSource } from "../../../ai/types";
import { pick, type Language } from "../../../i18n";
import { ResearchError } from "../../server/errors";
import type {
  MarketFinding,
  MarketResearchResult,
  MarketSegment,
  MarketSizeEstimate,
  ResearchMeta,
  ResearchRequest,
  SourceLink,
} from "../../types";
import {
  addMissing,
  cleanText,
  isRecord,
  langOf,
  noSourcesMessage,
  resolveSources,
} from "../shared";

/**
 * Turns the model's step 2 JSON into a MarketResearchResult.
 *
 * Same rules as the competitor agent: the model output is UNTRUSTED, URLs only
 * come from real search results (mapped by id), nothing is ever "verified".
 * On top of that, a market-size figure is only kept when it has a source and,
 * if the search excerpts are available, its numbers appear in the cited
 * excerpts. Pure function (no I/O) so it can be tested without Gemini.
 */

export const MAX_SEGMENTS = 4;
export const MAX_FINDINGS = 5;
export const MAX_MARKET_SIZES = 3;
const MAX_NAME_CHARS = 120;
const MAX_DESCRIPTION_CHARS = 400;
const MAX_FINDING_CHARS = 300;
const MAX_FIELD_CHARS = 160;
const MAX_SUMMARY_CHARS = 1_200;
const MAX_MISSING_ITEMS = 12;
const MAX_MISSING_CHARS = 300;

export interface NormalizeMarketInput {
  /** Parsed step 2 JSON (untrusted). */
  raw: unknown;
  /** Sources from search; the ONLY allowed URLs. `snippet` enables the figure check. */
  sources: GroundedSource[];
  request: ResearchRequest;
  meta?: ResearchMeta;
}

/** Digit-only form of every number in `text`: "2,1" → "21", "1.200" → "1200". */
export function numberTokens(text: string): string[] {
  return (text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((token) => token.replace(/[.,]/g, ""));
}

/**
 * True when every number in `figure` also appears in the evidence text. A
 * presence check, not a proof: it catches figures the model made up, not
 * figures it misread. `figure` without any digit is not a figure → false.
 */
export function figureSupported(figure: string, evidence: string[]): boolean {
  const wanted = numberTokens(figure);
  if (wanted.length === 0) return false;
  const available = new Set(evidence.flatMap(numberTokens));
  return wanted.every((token) => available.has(token));
}

const SCALE_WORDS = new Set([
  "bin", "milyon", "milyar", "trilyon", "thousand", "million", "billion", "trillion",
  "k", "m", "b", "bn", "mn", "mio", "mrd", "yaklaşık", "civarında", "approximately", "about",
]);

/** True when `value` is only a number (+ scale words): no currency, no unit. "410 milyon" → true. */
export function isUnitless(value: string): boolean {
  const rest = value
    .toLocaleLowerCase("tr-TR")
    .replace(/\d+(?:[.,]\d+)*/g, " ")
    .replace(/[~≈\-–—+()]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
  return rest.every((word) => SCALE_WORDS.has(word.replace(/[.,]/g, "")));
}

function normalizeFindings(value: unknown, sourcesById: Map<string, GroundedSource>) {
  const findings: MarketFinding[] = [];
  const seen = new Set<string>();
  if (!Array.isArray(value)) return findings;
  for (const item of value) {
    if (findings.length >= MAX_FINDINGS) break;
    if (!isRecord(item)) continue;
    const text = cleanText(item.text, MAX_FINDING_CHARS);
    const key = text.toLocaleLowerCase("tr-TR");
    if (!text || seen.has(key)) continue;
    seen.add(key);
    findings.push({ text, sources: resolveSources(item.sourceIds, sourcesById) });
  }
  return findings;
}

function normalizeSegments(
  value: unknown,
  sourcesById: Map<string, GroundedSource>,
  lang: Language,
) {
  const segments: MarketSegment[] = [];
  const seen = new Set<string>();
  if (!Array.isArray(value)) return segments;
  for (const item of value) {
    if (segments.length >= MAX_SEGMENTS) break;
    if (!isRecord(item)) continue;
    const name = cleanText(item.name, MAX_NAME_CHARS);
    const key = name.toLocaleLowerCase("tr-TR");
    if (!name || seen.has(key)) continue;
    seen.add(key);
    segments.push({
      name,
      description:
        cleanText(item.description, MAX_DESCRIPTION_CHARS) ||
        pick(lang, "Açıklama bulunamadı.", "No description found."),
      sources: resolveSources(item.sourceIds, sourcesById),
    });
  }
  return segments;
}

export function normalizeMarketResult(input: NormalizeMarketInput): MarketResearchResult {
  const { raw } = input;
  const lang = langOf(input.request);

  // Required top-level fields must exist with the right types.
  if (
    !isRecord(raw) ||
    typeof raw.summary !== "string" ||
    !Array.isArray(raw.segments) ||
    !Array.isArray(raw.needs) ||
    !Array.isArray(raw.trends) ||
    !Array.isArray(raw.opportunities) ||
    !Array.isArray(raw.barriers) ||
    !Array.isArray(raw.marketSize) ||
    !Array.isArray(raw.missingData)
  ) {
    throw new ResearchError("INVALID_AI_RESPONSE", {
      logNote: "normalize(market): model JSON is missing required fields.",
    });
  }

  const sourcesById = new Map(input.sources.map((s) => [s.id.toUpperCase(), s]));
  const snippetByUrl = new Map(
    input.sources.filter((s) => s.snippet).map((s) => [s.url, s.snippet as string]),
  );
  /** Excerpts of the cited sources. Empty when the provider gives none (Google grounding). */
  const evidenceFor = (links: SourceLink[]) =>
    links.map((l) => snippetByUrl.get(l.url)).filter((s): s is string => Boolean(s));

  const missingData: string[] = [];
  for (const item of raw.missingData) {
    const text = cleanText(item, MAX_MISSING_CHARS);
    if (text) addMissing(missingData, text);
  }

  const segments = normalizeSegments(raw.segments, sourcesById, lang);
  const needs = normalizeFindings(raw.needs, sourcesById);
  const trends = normalizeFindings(raw.trends, sourcesById);
  const opportunities = normalizeFindings(raw.opportunities, sourcesById);
  const barriers = normalizeFindings(raw.barriers, sourcesById);

  // Market size: sourced figures only, each kept separately (scope + period).
  const marketSize: MarketSizeEstimate[] = [];
  const seenSizes = new Set<string>();
  let droppedUnsourced = 0;
  let droppedMismatch = 0;
  for (const item of raw.marketSize) {
    if (marketSize.length >= MAX_MARKET_SIZES) break;
    if (!isRecord(item)) continue;
    let value = cleanText(item.value, MAX_FIELD_CHARS);
    if (!value || numberTokens(value).length === 0) continue;
    if (isUnitless(value)) {
      // Keep the sourced figure but make the gap visible; never guess the currency.
      addMissing(
        missingData,
        pick(
          lang,
          `Pazar büyüklüğü rakamında para birimi/birim belirtilmemiş (${value}); kaynağı kontrol edin`,
          `The market size figure has no currency or unit (${value}); check the source`,
        ),
      );
      value = `${value} ${pick(lang, "(birim belirtilmemiş)", "(unit not stated)")}`;
    }

    const sources = resolveSources(item.sourceIds, sourcesById);
    if (sources.length === 0) {
      droppedUnsourced++;
      continue;
    }
    const evidence = evidenceFor(sources);
    if (evidence.length > 0 && !figureSupported(value, evidence)) {
      droppedMismatch++;
      continue;
    }

    let growth = cleanText(item.growth, MAX_FIELD_CHARS) || null;
    if (growth && (numberTokens(growth).length === 0 || (evidence.length > 0 && !figureSupported(growth, evidence)))) {
      growth = null;
      addMissing(
        missingData,
        pick(
          lang,
          "Büyüme oranı kaynak metniyle eşleşmediği için gösterilmedi",
          "The growth rate was not shown because it does not match the source text",
        ),
      );
    }

    const scope =
      cleanText(item.scope, MAX_FIELD_CHARS) || pick(lang, "Kapsam belirtilmemiş", "Scope not stated");
    const period =
      cleanText(item.period, MAX_FIELD_CHARS) || pick(lang, "Dönem belirtilmemiş", "Period not stated");
    const key = `${value}|${scope}|${period}`.toLocaleLowerCase("tr-TR");
    if (seenSizes.has(key)) continue;
    seenSizes.add(key);
    marketSize.push({ value, scope, period, growth, sources });
  }

  if (droppedUnsourced > 0) {
    addMissing(
      missingData,
      pick(lang, "Kaynağı olmayan pazar büyüklüğü rakamı gösterilmedi", "A market size figure without a source was not shown"),
    );
  }
  if (droppedMismatch > 0) {
    addMissing(
      missingData,
      pick(
        lang,
        "Kaynak metniyle eşleşmeyen pazar büyüklüğü rakamı gösterilmedi",
        "A market size figure that does not match its source text was not shown",
      ),
    );
  }
  if (marketSize.length === 0) {
    addMissing(
      missingData,
      pick(lang, "Kaynaklı pazar büyüklüğü bulunamadı; rakam tahmin edilmedi", "No sourced market size found; no figure was estimated"),
    );
  }

  const sections: [string, number][] = [
    [pick(lang, "Hedef müşteri segmentleri bulunamadı", "No target customer segments found"), segments.length],
    [pick(lang, "Kaynaklı müşteri ihtiyacı bulunamadı", "No sourced customer need found"), needs.length],
    [pick(lang, "Kaynaklı pazar trendi bulunamadı", "No sourced market trend found"), trends.length],
    [pick(lang, "Kaynaklı pazar fırsatı bulunamadı", "No sourced market opportunity found"), opportunities.length],
    [pick(lang, "Kaynaklı giriş engeli bulunamadı", "No sourced barrier to entry found"), barriers.length],
  ];
  for (const [message, count] of sections) if (count === 0) addMissing(missingData, message);

  const unsourced = [...segments, ...needs, ...trends, ...opportunities, ...barriers].filter(
    (entry) => entry.sources.length === 0,
  ).length;
  if (unsourced > 0) {
    addMissing(
      missingData,
      pick(lang, `${unsourced} bulgu için web kaynağı bulunamadı`, `No web source found for ${unsourced} finding(s)`),
    );
  }
  if (input.sources.length === 0) addMissing(missingData, noSourcesMessage(lang));

  const everySectionFilled = sections.every(([, count]) => count > 0);
  const status =
    everySectionFilled && unsourced === 0 && input.sources.length > 0 ? "completed" : "partial";

  const anyContent = !sections.every(([, count]) => count === 0) || marketSize.length > 0;
  const summary =
    cleanText(raw.summary, MAX_SUMMARY_CHARS) ||
    (anyContent
      ? pick(lang, "Pazar araştırması tamamlandı.", "Market research completed.")
      : pick(
          lang,
          "Bu fikir için web aramasında kaynaklı pazar bilgisi bulunamadı.",
          "No sourced market information was found for this idea in the web search.",
        ));

  return {
    status,
    summary,
    segments,
    needs,
    trends,
    opportunities,
    barriers,
    marketSize,
    missingData: missingData.slice(0, MAX_MISSING_ITEMS),
    ...(input.meta ? { meta: input.meta } : {}),
  };
}
