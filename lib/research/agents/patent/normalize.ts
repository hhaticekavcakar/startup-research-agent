import "server-only";

import type { GroundedSource } from "../../../ai/types";
import { pick } from "../../../i18n";
import { ResearchError } from "../../server/errors";
import type { PatentItem, PatentResearchResult, PatentStatus, ResearchRequest } from "../../types";
import { figureSupported } from "../market/normalize";
import { needsEnglishTerms } from "../search-terms";
import {
  addMissing,
  cleanText,
  isRecord,
  langOf,
  noSourcesMessage,
  resolveSources,
  sourcesMentionName,
} from "../shared";

/**
 * Turns the model's step 2 JSON into a PatentResearchResult.
 *
 * The model output is UNTRUSTED. On top of the rules of the other agents (URLs
 * only from real search results):
 *  - a patent without a source or a readable publication number is dropped;
 *  - the number must be in the cited page itself (address, title or excerpt),
 *    so a made-up patent can never borrow a real link;
 *  - application/granted is read from the number, not from the model;
 *  - "no longer in force" needs a word in the excerpt that says so;
 *  - an owner or date that is not in the cited page is removed, never guessed.
 * Pure function (no I/O).
 */

export const MAX_PATENTS = 5;
const MAX_TITLE_CHARS = 200;
const MAX_FIELD_CHARS = 120;
const MAX_TEXT_CHARS = 400;
const MAX_SUMMARY_CHARS = 1_200;
const MAX_MISSING_ITEMS = 12;
const MAX_MISSING_CHARS = 300;

export interface NormalizePatentInput {
  /** Parsed step 2 JSON (untrusted). */
  raw: unknown;
  /** Sources from search; the ONLY allowed URLs. `snippet` enables the checks. */
  sources: GroundedSource[];
  request: ResearchRequest;
}

export interface PatentNumber {
  /** Two-letter office code ("US", "EP", "WO"); "" when the source gives none. */
  office: string;
  digits: string;
  /** Kind code ("A1", "B2"); "" when missing. */
  kind: string;
}

/** Reads "US 2007/0033112 A1", "EP 1 234 567 B1" or "U.S. Patent No. 8,498,907"; null when unreadable. */
export function parsePatentNumber(value: unknown): PatentNumber | null {
  if (typeof value !== "string") return null;
  const compact = value
    .toUpperCase()
    .replace(/\b(?:PATENT|APPLICATION|PUBLICATION|PUB|NUMBER|NO)\b/g, " ")
    .replace(/[^A-Z0-9]+/g, "");
  const m = compact.match(/^([A-Z]{2})?(\d{6,13})([A-Z]\d?)?$/);
  return m ? { office: m[1] ?? "", digits: m[2], kind: m[3] ?? "" } : null;
}

/** The patent a patent page is about, from its address; null for any other page. */
export function patentNumberFromUrl(url: string): PatentNumber | null {
  const m = url.match(/(?:patents\.google\.com|patents\.justia\.com)\/patent\/([A-Za-z0-9]+)/i);
  const number = m ? parsePatentNumber(m[1]) : null;
  // Justia lists US patents only and leaves the office code out of the address.
  return number && !number.office && /justia/i.test(url) ? { ...number, office: "US" } : number;
}

/**
 * Application or granted, from the publication number alone. Kind codes: "A"
 * is a published application and "B"/"C" a granted patent in most offices. A
 * US number without a code is an application when it starts with the year (11
 * digits). Anything else stays "unknown".
 */
export function statusFromNumber({ office, digits, kind }: PatentNumber): PatentStatus {
  if (office === "WO") return "application";
  if (/^[BC]/.test(kind)) return "granted";
  // US "A" without a digit is a patent granted before 2001.
  if (office === "US" && (kind === "A" || kind === "")) return digits.length === 11 ? "application" : "granted";
  if (/^A/.test(kind)) return "application";
  return "unknown";
}

const ENDED_WORDS =
  /\b(?:expired|abandoned|lapsed|withdrawn|ceased|terminated|revoked)\b|süresi dol|geçersiz|hükümsüz|geri çekil/i;

const compactUpper = (text: string) => text.toUpperCase().replace(/[^A-Z0-9]+/g, "");
const pageText = (s: GroundedSource) => `${s.title} ${s.url} ${s.snippet ?? ""}`;

/** True when this page is about the patent: its address names it, or (no patent address) its text does. */
function pageShowsNumber(source: GroundedSource, number: PatentNumber): boolean {
  const own = patentNumberFromUrl(source.url);
  if (own) return own.digits === number.digits && (!own.office || !number.office || own.office === number.office);
  return compactUpper(pageText(source)).includes(number.digits);
}

/** "US8498907B1 - Method for X - Google Patents" → "Method for X". */
function titleFromPage(title: string): string {
  return title
    .replace(/\s*[-–—|]\s*Google Patents\s*$/i, "")
    .replace(/^[A-Z]{2}\d{6,13}[A-Z]?\d?\s*[-–—:]\s*/, "")
    .trim();
}

export function normalizePatentResult(input: NormalizePatentInput): PatentResearchResult {
  const { raw } = input;
  const lang = langOf(input.request);

  if (
    !isRecord(raw) ||
    typeof raw.summary !== "string" ||
    !Array.isArray(raw.patents) ||
    !Array.isArray(raw.missingData)
  ) {
    throw new ResearchError("INVALID_AI_RESPONSE", {
      logNote: "normalize(patent): model JSON is missing required fields.",
    });
  }

  const sourcesById = new Map(input.sources.map((s) => [s.id.toUpperCase(), s]));
  const sourceByUrl = new Map(input.sources.map((s) => [s.url, s]));

  const missingData: string[] = [];
  for (const item of raw.missingData) {
    const text = cleanText(item, MAX_MISSING_CHARS);
    // Turkish notes in an English result are dropped, like in the grant agent.
    if (text && !(lang === "en" && needsEnglishTerms(text))) addMissing(missingData, text);
  }

  const patents: PatentItem[] = [];
  const seen = new Set<string>();
  let dropped = 0;

  for (const item of raw.patents) {
    if (patents.length >= MAX_PATENTS) break;
    if (!isRecord(item)) continue;

    const links = resolveSources(item.sourceIds, sourcesById);
    const parsed = parsePatentNumber(item.number);
    if (links.length === 0 || !parsed) {
      dropped++;
      continue;
    }
    const cited = links
      .map((link) => sourceByUrl.get(link.url))
      .filter((s): s is GroundedSource => Boolean(s));
    // Google grounding gives no excerpts and hides the page address, so there
    // the number cannot be checked (same rule as the other agents).
    const checkable = cited.some((s) => s.snippet);
    const pages = checkable ? cited.filter((s) => pageShowsNumber(s, parsed)) : cited;
    if (pages.length === 0) {
      dropped++;
      continue;
    }

    // Office and kind code come from the page address when it has them; a code
    // that no cited page shows is removed, because the status is read from it.
    const own = pages.map((s) => patentNumberFromUrl(s.url)).find(Boolean) ?? null;
    const text = compactUpper(pages.map(pageText).join(" "));
    const number: PatentNumber = { ...parsed, office: parsed.office || own?.office || "" };
    if (own?.kind) number.kind = own.kind;
    else if (checkable && !text.includes(`${number.digits}${number.kind}`)) number.kind = "";

    const pageTitle = titleFromPage(pages[0].title);
    let title = cleanText(item.title, MAX_TITLE_CHARS);
    if (!title || (checkable && !sourcesMentionName(title, pages))) title = cleanText(pageTitle, MAX_TITLE_CHARS);

    // The same invention is often published in several countries: show it once.
    const keys = [number.digits, title.toLocaleLowerCase("en-US")].filter(Boolean);
    if (keys.some((key) => seen.has(key))) continue;
    keys.forEach((key) => seen.add(key));

    let owner = cleanText(item.owner, MAX_FIELD_CHARS) || null;
    if (owner && checkable && !sourcesMentionName(owner, pages)) owner = null;
    let date = cleanText(item.date, MAX_FIELD_CHARS) || null;
    if (date && checkable && !figureSupported(date, pages.map((s) => `${s.title} ${s.snippet ?? ""}`))) date = null;

    const ended = item.ended === true && pages.some((s) => ENDED_WORDS.test(s.snippet ?? ""));

    patents.push({
      title: title || `${number.office}${number.digits}${number.kind}`,
      number: `${number.office}${number.digits}${number.kind}`,
      owner,
      date,
      status: ended ? "ended" : statusFromNumber(number),
      about:
        cleanText(item.about, MAX_TEXT_CHARS) ||
        pick(lang, "Kaynakta kısa açıklama bulunamadı.", "No short description was found in the source."),
      similarity: cleanText(item.similarity, MAX_TEXT_CHARS),
      sources: pages.map((s) => ({ title: s.title, url: s.url })),
    });
  }

  if (dropped > 0) {
    addMissing(
      missingData,
      pick(
        lang,
        "Numarası kaynağında doğrulanamayan patent gösterilmedi",
        "A patent whose number could not be confirmed in its source was not shown",
      ),
    );
  }
  if (patents.length === 0) {
    addMissing(
      missingData,
      pick(lang, "Bu fikre benzeyen kaynaklı patent bulunamadı", "No sourced patent similar to this idea was found"),
    );
  }
  if (input.sources.length === 0) addMissing(missingData, noSourcesMessage(lang));

  return {
    status: patents.length > 0 ? "completed" : "partial",
    // The model's summary may describe patents that were dropped above.
    summary:
      patents.length > 0
        ? cleanText(raw.summary, MAX_SUMMARY_CHARS) ||
          pick(lang, "Patent ön araştırması tamamlandı.", "The patent pre-search is complete.")
        : "",
    patents,
    missingData: missingData.slice(0, MAX_MISSING_ITEMS),
  };
}
