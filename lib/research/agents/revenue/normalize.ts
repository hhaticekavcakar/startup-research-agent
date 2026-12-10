import "server-only";

import type { GroundedSource } from "../../../ai/types";
import { pick, type Language } from "../../../i18n";
import { ResearchError } from "../../server/errors";
import type { RevenueInfo, RevenueKind, SourceLink } from "../../types";
import { isUnitless, numberTokens } from "../market/normalize";
import { cleanText, isRecord, resolveSources } from "../shared";

/**
 * Turns the model's revenue JSON into one RevenueInfo (or null) per competitor.
 *
 * The model output is UNTRUSTED. A figure is shown ONLY when one search
 * result's excerpt itself backs it:
 *  1. the excerpt contains every number of the figure;
 *  2. a revenue word (revenue, ARR, sales, ciro, gelir, ...) is close to it,
 *     so a funding round or valuation is not shown as revenue;
 *  3. the company's name is close to it, or the page is about the company
 *     (name in the title or the web address), as a whole word, so "Cirkul"
 *     never passes for "Cirkula".
 * Without excerpts (no Tavily) nothing can be checked, so nothing is shown.
 * The year is kept only when it is in the same excerpt; otherwise it is null
 * and the UI says "year not stated". The figure is labelled an estimate when
 * the model says so, the site is a known estimator, or the excerpt says
 * "estimated / expected / projected". Pure function (no I/O).
 */

const MAX_VALUE_CHARS = 80;
const MAX_YEAR_CHARS = 20;
/** Characters on each side of the figure that count as "close". */
export const WINDOW_CHARS = 220;

/** Sites whose revenue figures are their own estimates, not company reports. */
const ESTIMATOR_HOSTS = [
  "zoominfo.com",
  "prospeo.io",
  "growjo.com",
  "rocketreach.co",
  "owler.com",
  "craft.co",
  "leadiq.com",
  "zippia.com",
  "apollo.io",
  "datanyze.com",
  "cbinsights.com",
  "kona-equity.com",
  "companiesmarketcap.com",
  "getlatka.com",
  "dnb.com",
  "crunchbase.com",
  "pitchbook.com",
  "tracxn.com",
  "dealroom.co",
  "similarweb.com",
  "sensortower.com",
  "appmagic.rocks",
  "appgoblin.info",
  "clay.com",
  "lusha.com",
  "signalhire.com",
  "contactout.com",
  "6sense.com",
];

const REVENUE_WORD =
  /(?<![\p{L}\p{N}])(?:revenues?|arr|turnover|sales|annual recurring|run[- ]rate|ciro\p{L}*|gelir\p{L}*|hasılat\p{L}*|satış\p{L}*|faturamento|faturou|receitas?|umsatz|ingresos|fatturato|chiffre d'affaires)(?![\p{L}\p{N}])/iu;

const ESTIMATE_WORD =
  /(?<![\p{L}\p{N}])(?:estimat\p{L}*|expect\p{L}*|project\p{L}*|forecast\p{L}*|target\p{L}*|aims?|aiming|tahmin\p{L}*|beklen\p{L}*|öngör\p{L}*|hedef\p{L}*|esperad\p{L}*|previs\p{L}*)(?![\p{L}\p{N}])/iu;

const YEAR = /(?<!\d)(?:19|20)\d{2}(?!\d)/g;

export interface NormalizeRevenueInput {
  /** Parsed step 2 JSON (untrusted). */
  raw: unknown;
  /** Competitor names in result order (R1, R2, ...). */
  names: string[];
  /** Sources from the revenue search; the ONLY allowed URLs. */
  sources: GroundedSource[];
  language?: Language;
  now?: Date;
}

export interface NormalizeRevenueOutput {
  /** Same order as `names`. */
  revenues: (RevenueInfo | null)[];
  /** Notes for the user, e.g. a figure that was dropped. */
  missingData: string[];
}

/** Lowercase, no accents, "ı" → "i", every non-letter/digit → one space. */
export function normalizeForMatch(text: string): string {
  return text
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Forms a company name may appear under ("Sai (Simular)" → Sai, Simular). 3+ chars only. */
function nameForms(name: string): string[] {
  const parts = [name, name.replace(/\([^)]*\)/g, " "), ...name.split(/\s+by\s+/i)];
  const paren = name.match(/\(([^)]+)\)/);
  if (paren) parts.push(paren[1]);
  return [...new Set(parts.map(normalizeForMatch).filter((p) => p.replace(/ /g, "").length >= 3))];
}

/** True when `text` contains one of the name forms as whole words. */
export function mentionsName(name: string, text: string): boolean {
  const haystack = ` ${normalizeForMatch(text)} `;
  return nameForms(name).some((form) => haystack.includes(` ${form} `));
}

/** True when the web address is the company's own site ("toogoodtogo.com" for "Too Good To Go"). */
function hostIsCompany(name: string, url: string): boolean {
  let host: string;
  try {
    host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return false;
  }
  const labels = host.split(".");
  const joined = host.replace(/\./g, "");
  return nameForms(name).some((form) => {
    const compact = form.replace(/ /g, "");
    return labels.includes(compact) || joined === compact || labels.slice(0, -1).join("") === compact;
  });
}

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, "");
  } catch {
    return url;
  }
}

function isEstimatorHost(host: string): boolean {
  return ESTIMATOR_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}

/** Characters on each side of the figure in which the revenue word must appear. */
export const REVENUE_NEAR_CHARS = 60;

/** Words that mean money raised or a company's worth, not revenue. */
const FUNDING_WORD =
  /(?<![\p{L}\p{N}])(?:rais\p{L}*|fund\p{L}*|series|seed|round|valuation|valued|worth|invest\p{L}*|market cap\p{L}*|ipo|yatırım\p{L}*|değerleme\p{L}*|piyasa değer\p{L}*|fon\p{L}*|aportes?|rodada|investimento)(?![\p{L}\p{N}])/giu;

const NUMBER = /\d+(?:[.,]\d+)*/g;

/** Scale words right after a number ("$4.5 billion", "$45M", "45 milyon"). */
const SCALE_AFTER =
  /^\s?(k|thousand|bin|m|mn|mm|mio|million|millions|milyon|millones|milhões|milhoes|b|bn|billion|billions|milyar|mrd|bilhões|bilhoes|t|tn|trillion|trilyon)(?![\p{L}])/iu;

const SCALE_VALUES: Record<string, number> = {
  k: 1e3, thousand: 1e3, bin: 1e3,
  m: 1e6, mn: 1e6, mm: 1e6, mio: 1e6, million: 1e6, millions: 1e6, milyon: 1e6, millones: 1e6, milhões: 1e6, milhoes: 1e6,
  b: 1e9, bn: 1e9, billion: 1e9, billions: 1e9, milyar: 1e9, mrd: 1e9, bilhões: 1e9, bilhoes: 1e9,
  t: 1e12, tn: 1e12, trillion: 1e12, trilyon: 1e12,
};

/**
 * "1,200" / "1.200" → 1200 (a separator before exactly 3 digits groups
 * thousands); "4.5" / "4,5" → 4.5.
 */
function parseNumber(token: string): number {
  const parts = token.split(/[.,]/);
  if (parts.length === 1) return Number(token);
  const last = parts[parts.length - 1];
  if (last.length === 3) return Number(parts.join(""));
  return Number(`${parts.slice(0, -1).join("")}.${last}`);
}

/** The size of the number at `index` in `text`, with the scale word after it. */
function magnitudeAt(text: string, token: string, index: number): number {
  const after = text.slice(index + token.length, index + token.length + 14);
  const scale = after.match(SCALE_AFTER);
  return parseNumber(token) * (scale ? SCALE_VALUES[scale[1].toLowerCase()] ?? 1 : 1);
}

/** Same size within 0.5%: "$4.5 billion" ≠ "$45 million", "$73,600,000" = "$73.6 million". */
function sameMagnitude(a: number, b: number): boolean {
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= Math.max(Math.abs(a), Math.abs(b)) * 0.005;
}

/** Distance from [from, to) to the nearest match of `pattern` in `text`, or Infinity. */
function nearestDistance(pattern: RegExp, text: string, from: number, to: number): number {
  const global = new RegExp(pattern.source, pattern.flags.includes("g") ? pattern.flags : `${pattern.flags}g`);
  let best = Infinity;
  for (const m of text.matchAll(global)) {
    const start = m.index ?? 0;
    const end = start + m[0].length;
    const d = end <= from ? from - end : start >= to ? start - to : 0;
    if (d < best) best = d;
  }
  return best;
}

interface FigureMatch {
  /** WINDOW_CHARS on each side of the figure. */
  window: string;
  /** Where the figure is in the text. */
  index: number;
  length: number;
}

/**
 * Finds places in `text` where the first number of `value` appears with the
 * same size (scale words count: "$4.5 billion" never backs "$45 million") and
 * every other number of `value` is within WINDOW_CHARS.
 */
function findFigures(value: string, text: string): FigureMatch[] {
  const first = value.match(/\d+(?:[.,]\d+)*/); // not global: keeps .index
  if (!first) return [];
  // The first number is matched by size; any others ("$10–20 million") by digits.
  const wanted = numberTokens(value).slice(1);
  const size = magnitudeAt(value, first[0], first.index ?? 0);
  const found: FigureMatch[] = [];
  for (const match of text.matchAll(NUMBER)) {
    const index = match.index ?? 0;
    if (!sameMagnitude(magnitudeAt(text, match[0], index), size)) continue;
    const start = Math.max(0, index - WINDOW_CHARS);
    const end = Math.min(text.length, index + match[0].length + WINDOW_CHARS);
    const window = text.slice(start, end);
    const available = new Set(numberTokens(window));
    if (wanted.every((token) => available.has(token))) found.push({ window, index, length: match[0].length });
  }
  return found;
}

/**
 * Finds a place in `text` that backs the figure `value` (same numbers, same
 * size). Returns the WINDOW_CHARS window around it, or null.
 */
export function findFigureWindow(value: string, text: string): string | null {
  return findFigures(value, text)[0]?.window ?? null;
}

/**
 * True when the figure at this place is called revenue: a revenue word is
 * within REVENUE_NEAR_CHARS, and no funding word ("raised", "Series B",
 * "valuation", "yatırım"...) is as close or closer.
 */
function isRevenueFigure(text: string, figure: FigureMatch): boolean {
  const from = figure.index;
  const to = figure.index + figure.length;
  const revenue = nearestDistance(REVENUE_WORD, text, from, to);
  if (revenue > REVENUE_NEAR_CHARS) return false;
  const funding = nearestDistance(FUNDING_WORD, text, from, to);
  return revenue < funding;
}

interface Backing {
  source: GroundedSource;
  window: string;
}

/** The source excerpt that backs `value` for `name`, or null (rules 1–3 above). */
export function findBacking(name: string, value: string, source: GroundedSource): Backing | null {
  if (!source.snippet) return null;
  const text = source.snippet;
  const pageAboutCompany = mentionsName(name, source.title) || hostIsCompany(name, source.url);
  for (const figure of findFigures(value, text)) {
    if (!isRevenueFigure(text, figure)) continue;
    if (!pageAboutCompany && !mentionsName(name, figure.window)) continue;
    return { source, window: figure.window };
  }
  return null;
}

/** A source that states the figure itself: not an estimator site, no "estimated/expected". */
function isPlainReport(backing: Backing): boolean {
  return !isEstimatorHost(hostOf(backing.source.url)) && !ESTIMATE_WORD.test(backing.window);
}

/** Keeps the year only when its 4-digit year(s) are in the backing excerpt or title. */
export function supportedYear(year: unknown, backing: Backing, now: Date): string | null {
  const text = cleanText(year, MAX_YEAR_CHARS);
  if (!text) return null;
  const years = text.match(YEAR) ?? [];
  if (years.length === 0) return null;
  const maxYear = now.getFullYear() + 1; // projections may name next year
  if (years.some((y) => Number(y) > maxYear)) return null;
  const evidence = `${backing.window} ${backing.source.title}`;
  const available = new Set(evidence.match(YEAR) ?? []);
  return years.every((y) => available.has(y)) ? text : null;
}

export function toRevenueKind(modelKind: unknown, backing: Backing): RevenueKind {
  if (typeof modelKind === "string" && modelKind.trim().toLowerCase() === "estimate") return "estimate";
  if (isEstimatorHost(hostOf(backing.source.url))) return "estimate";
  if (ESTIMATE_WORD.test(backing.window)) return "estimate";
  return "reported";
}

export function normalizeRevenue(input: NormalizeRevenueInput): NormalizeRevenueOutput {
  const { raw, names } = input;
  const lang = input.language ?? "tr";
  const now = input.now ?? new Date();

  if (!isRecord(raw) || !Array.isArray(raw.revenues)) {
    throw new ResearchError("INVALID_AI_RESPONSE", {
      logNote: "normalize(revenue): model JSON has no revenues array.",
    });
  }

  const sourcesById = new Map(input.sources.map((s) => [s.id.toUpperCase(), s]));
  const sourceByUrl = new Map(input.sources.map((s) => [s.url, s]));
  const itemsById = new Map<string, Record<string, unknown>>();
  for (const item of raw.revenues) {
    if (!isRecord(item) || typeof item.companyId !== "string") continue;
    const id = item.companyId.trim().toUpperCase();
    if (!itemsById.has(id)) itemsById.set(id, item); // first entry per company wins
  }

  const missingData: string[] = [];
  const revenues = names.map((name, i): RevenueInfo | null => {
    const item = itemsById.get(`R${i + 1}`);
    if (!item || item.found !== true) return null;

    const value = cleanText(item.value, MAX_VALUE_CHARS);
    // A bare number ("79 million") says nothing without a currency or unit.
    if (!value || numberTokens(value).length === 0 || isUnitless(value)) return null;

    const cited = resolveSources(item.sourceIds, sourcesById)
      .map((link) => sourceByUrl.get(link.url))
      .filter((s): s is GroundedSource => Boolean(s));
    const backings = cited
      .map((source) => findBacking(name, value, source))
      .filter((b): b is Backing => b !== null);

    if (backings.length === 0) {
      missingData.push(
        pick(
          lang,
          `${name} için bulunan ciro rakamı kaynak metninde şirket adı ve ciro ifadesiyle birlikte geçmediği için gösterilmedi`,
          `The revenue figure for ${name} was not shown because the source text does not state it next to the company name and a revenue term`,
        ),
      );
      return null;
    }

    // Prefer the company's own or a news report over an estimator site.
    backings.sort((a, b) => Number(isPlainReport(b)) - Number(isPlainReport(a)));
    const first = backings[0];
    const sources: SourceLink[] = backings.map((b) => ({ title: b.source.title, url: b.source.url }));
    return {
      kind: toRevenueKind(item.kind, first),
      value,
      year: supportedYear(item.year, first, now),
      sourceHost: hostOf(first.source.url),
      sources,
    };
  });

  return { revenues, missingData };
}
