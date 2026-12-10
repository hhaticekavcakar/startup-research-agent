import "server-only";

import type { GroundedSource } from "../../../ai/types";
import { pick } from "../../../i18n";
import { ResearchError } from "../../server/errors";
import type { GrantKind, GrantProgram, GrantResearchResult, ResearchMeta, ResearchRequest } from "../../types";
import { figureSupported, isUnitless, numberTokens } from "../market/normalize";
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
 * Turns the model's step 2 JSON into a GrantResearchResult.
 *
 * The model output is UNTRUSTED. On top of the rules of the other agents (URLs
 * only from real search results, nothing is ever "verified"):
 *  - a program without a source is dropped;
 *  - a program whose cited sources never name it is dropped, so a made-up
 *    program can never borrow a real link (checked when excerpts exist);
 *  - an amount or deadline whose numbers are not in the cited excerpts is
 *    removed (shown as "not found"), never guessed;
 *  - a deadline before the research date marks the program "possibly closed".
 * Pure function (no I/O): `now` is a parameter so tests are deterministic.
 */

export const MAX_PROGRAMS = 5;
const MAX_NAME_CHARS = 140;
const MAX_FIELD_CHARS = 160;
const MAX_TEXT_CHARS = 400;
const MAX_SUMMARY_CHARS = 1_200;
const MAX_MISSING_ITEMS = 12;
const MAX_MISSING_CHARS = 300;

const KINDS: readonly GrantKind[] = ["grant", "accelerator", "competition", "loan", "tax-incentive", "other"];

export interface NormalizeGrantInput {
  /** Parsed step 2 JSON (untrusted). */
  raw: unknown;
  /** Sources from search; the ONLY allowed URLs. `snippet` enables the checks. */
  sources: GroundedSource[];
  request: ResearchRequest;
  /** Research date, for the "possibly closed" check. */
  now?: Date;
  meta?: ResearchMeta;
}

export function toGrantKind(value: unknown): GrantKind {
  const kind = typeof value === "string" ? value.trim().toLowerCase() : "";
  return (KINDS as readonly string[]).includes(kind) ? (kind as GrantKind) : "other";
}

/** Month names (lowercase, no accents) → month index. Turkish and English. */
const MONTHS: Record<string, number> = {
  ocak: 0, subat: 1, mart: 2, nisan: 3, mayis: 4, haziran: 5,
  temmuz: 6, agustos: 7, eylul: 8, ekim: 9, kasim: 10, aralik: 11,
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
  jan: 0, feb: 1, mar: 2, apr: 3, jun: 5, jul: 6, aug: 7, sep: 8, sept: 8, oct: 9, nov: 10, dec: 11,
};

const IS_YEAR = /^(?:19|20)\d{2}$/;

/** Last moment of a day (or of the month when day is null); null if invalid. */
function endOfDay(year: number, month: number, day: number | null): number | null {
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const d = day ?? last;
  if (month < 0 || month > 11 || d < 1 || d > last) return null;
  return Date.UTC(year, month, d, 23, 59, 59);
}

/**
 * Every full date in a deadline text, as timestamps (end of that day, UTC).
 * Reads "31 Ekim 2026", "12 Ekim-31 Ekim 2026", "October 31, 2026",
 * "31.10.2026", "31/10/2026", "2026-10-31" and "Ekim 2026" (end of month).
 * Exported for tests.
 */
export function deadlineDates(deadline: string): number[] {
  const dates: number[] = [];
  const push = (y: number, m: number, d: number | null) => {
    const t = endOfDay(y, m, d);
    if (t !== null) dates.push(t);
  };

  // Numeric dates. "31.10.2026" and "31-10-2026" are day first. With "/" the
  // order is unclear (US style), so the later reading is used: "possibly
  // closed" must never be shown too early.
  for (const m of deadline.matchAll(/(?<!\d)(\d{1,2})([./-])(\d{1,2})\2((?:19|20)\d{2})(?!\d)/g)) {
    const a = Number(m[1]), b = Number(m[3]), y = Number(m[4]);
    if (m[2] === "/") {
      const options = [endOfDay(y, b - 1, a), endOfDay(y, a - 1, b)].filter((t): t is number => t !== null);
      if (options.length > 0) dates.push(Math.max(...options));
    } else push(y, b - 1, a);
  }
  for (const m of deadline.matchAll(/(?<!\d)((?:19|20)\d{2})-(\d{1,2})-(\d{1,2})(?!\d)/g)) {
    push(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  // Dates with a month name. Apostrophes split suffixes off ("Ekim'e").
  const tokens = deadline
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .split(" ");
  const isDay = (t: string | undefined) => !!t && /^\d{1,2}$/.test(t) && Number(t) >= 1 && Number(t) <= 31;
  tokens.forEach((token, i) => {
    const month = MONTHS[token];
    if (month === undefined) return;
    // "may" is also an English verb ("may change in 2026"): only with a day next to it.
    if (token === "may" && !isDay(tokens[i - 1]) && !isDay(tokens[i + 1])) return;
    const day = isDay(tokens[i - 1]) ? Number(tokens[i - 1]) : isDay(tokens[i + 1]) ? Number(tokens[i + 1]) : null;
    // The year is the next one after the month ("12 Ekim-31 Ekim 2026"), else the one before it.
    let year = tokens.slice(i + 1).find((t) => IS_YEAR.test(t));
    if (!year) year = tokens.slice(0, i).reverse().find((t) => IS_YEAR.test(t));
    if (year) push(Number(year), month, day);
  });
  return dates;
}

/**
 * True when the deadline lies before `now`: its latest date is in the past
 * (Turkish and English dates), or, when it has no full date, every year it
 * names is in the past. Text without a date ("rolling", "sürekli açık") is
 * never closed. A year alone ("2026 çağrısı") in the current year is not closed.
 */
export function isPossiblyClosed(deadline: string | null, now: Date): boolean {
  if (!deadline) return false;
  const dates = deadlineDates(deadline);
  if (dates.length > 0) return Math.max(...dates) < now.getTime();
  const years = (deadline.match(/(?<!\d)(?:19|20)\d{2}(?!\d)/g) ?? []).map(Number);
  if (years.length === 0) return false;
  return Math.max(...years) < now.getFullYear();
}

export function normalizeGrantResult(input: NormalizeGrantInput): GrantResearchResult {
  const { raw } = input;
  const lang = langOf(input.request);
  const now = input.now ?? new Date();

  if (
    !isRecord(raw) ||
    typeof raw.summary !== "string" ||
    !Array.isArray(raw.programs) ||
    !Array.isArray(raw.missingData)
  ) {
    throw new ResearchError("INVALID_AI_RESPONSE", {
      logNote: "normalize(grant): model JSON is missing required fields.",
    });
  }

  const sourcesById = new Map(input.sources.map((s) => [s.id.toUpperCase(), s]));
  const sourceByUrl = new Map(input.sources.map((s) => [s.url, s]));

  const missingData: string[] = [];
  for (const item of raw.missingData) {
    const text = cleanText(item, MAX_MISSING_CHARS);
    // English results sometimes got Turkish notes from the model; drop those
    // (the fixed English notes below still say what is missing).
    if (text && !(lang === "en" && needsEnglishTerms(text))) addMissing(missingData, text);
  }

  const programs: GrantProgram[] = [];
  const seen = new Set<string>();
  let droppedUnsourced = 0;
  let droppedMismatch = 0;

  for (const item of raw.programs) {
    if (programs.length >= MAX_PROGRAMS) break;
    if (!isRecord(item)) continue;
    const name = cleanText(item.name, MAX_NAME_CHARS);
    const key = name.toLocaleLowerCase("tr-TR");
    if (!name || seen.has(key)) continue;

    const sources = resolveSources(item.sourceIds, sourcesById);
    if (sources.length === 0) {
      droppedUnsourced++;
      continue;
    }
    const cited = sources
      .map((link) => sourceByUrl.get(link.url))
      .filter((s): s is GroundedSource => Boolean(s));
    const evidence = cited.map((s) => s.snippet).filter((s): s is string => Boolean(s));

    // Name check only when the search gave excerpts (Tavily); titles alone
    // often leave the program name out (Google grounding has no excerpts).
    if (evidence.length > 0 && !sourcesMentionName(name, cited)) {
      droppedMismatch++;
      continue;
    }
    seen.add(key);

    let amount = cleanText(item.amount, MAX_FIELD_CHARS) || null;
    if (amount) {
      const unsupported =
        numberTokens(amount).length === 0 || (evidence.length > 0 && !figureSupported(amount, evidence));
      if (unsupported) {
        amount = null;
        addMissing(
          missingData,
          pick(
            lang,
            `${name} için tutar kaynak metniyle eşleşmediği için gösterilmedi`,
            `The amount for ${name} was not shown because it does not match the source text`,
          ),
        );
      } else if (isUnitless(amount)) {
        amount = `${amount} ${pick(lang, "(birim belirtilmemiş)", "(unit not stated)")}`;
      }
    }

    let deadline = cleanText(item.deadline, MAX_FIELD_CHARS) || null;
    if (deadline && numberTokens(deadline).length > 0 && evidence.length > 0 && !figureSupported(deadline, evidence)) {
      deadline = null;
      addMissing(
        missingData,
        pick(
          lang,
          `${name} için son başvuru tarihi kaynak metniyle eşleşmediği için gösterilmedi`,
          `The deadline for ${name} was not shown because it does not match the source text`,
        ),
      );
    }

    programs.push({
      name,
      provider: cleanText(item.provider, MAX_FIELD_CHARS) || pick(lang, "Belirtilmemiş", "Not stated"),
      kind: toGrantKind(item.kind),
      amount,
      deadline,
      eligibility:
        cleanText(item.eligibility, MAX_TEXT_CHARS) ||
        pick(lang, "Başvuru şartları kaynakta belirtilmemiş.", "Eligibility is not stated in the source."),
      fit: cleanText(item.fit, MAX_TEXT_CHARS),
      possiblyClosed: isPossiblyClosed(deadline, now),
      sources,
    });
  }

  if (droppedUnsourced > 0) {
    addMissing(
      missingData,
      pick(lang, "Kaynağı olmayan program gösterilmedi", "A program without a source was not shown"),
    );
  }
  if (droppedMismatch > 0) {
    addMissing(
      missingData,
      pick(
        lang,
        "Kaynaklarında adı geçmeyen program gösterilmedi",
        "A program not named in its own sources was not shown",
      ),
    );
  }
  if (programs.length > 0 && programs.every((p) => p.amount === null)) {
    addMissing(missingData, pick(lang, "Programların destek tutarı bulunamadı", "No support amounts were found"));
  }
  if (programs.length > 0 && programs.every((p) => p.deadline === null)) {
    addMissing(missingData, pick(lang, "Programların son başvuru tarihi bulunamadı", "No application deadlines were found"));
  }
  if (programs.length === 0) {
    addMissing(
      missingData,
      pick(
        lang,
        "Bu fikir için kaynaklı hibe veya destek programı bulunamadı",
        "No sourced grant or support program found for this idea",
      ),
    );
  }
  if (input.sources.length === 0) addMissing(missingData, noSourcesMessage(lang));

  const status = programs.length > 0 && input.sources.length > 0 ? "completed" : "partial";
  const summary =
    cleanText(raw.summary, MAX_SUMMARY_CHARS) ||
    (programs.length > 0
      ? pick(lang, "Hibe ve destek programı araştırması tamamlandı.", "Grant and support program research completed.")
      : pick(
          lang,
          "Bu fikir için web aramasında kaynaklı hibe veya destek programı bulunamadı.",
          "No sourced grant or support program was found for this idea in the web search.",
        ));

  return {
    status,
    summary,
    programs,
    missingData: missingData.slice(0, MAX_MISSING_ITEMS),
    ...(input.meta ? { meta: input.meta } : {}),
  };
}
