import "server-only";

import { ResearchError } from "../../server/errors";
import type { MatrixItem, MatrixLevel, SourceLink, SwotAnalysis, SwotItem } from "../../types";
import { cleanText, isRecord } from "../shared";
import type { Evidence } from "./evidence";
import { evidenceParts } from "./evidence";

/**
 * Cleans the model's SWOT JSON. The output is untrusted:
 *  - an item must cite at least one known evidence id, or it is dropped;
 *  - its sources are the cited findings' sources (the model never writes URLs);
 *  - every number in the item must appear in a cited finding, or it is dropped
 *    (stops invented figures and years);
 *  - a reason or an action step that breaks the number rule is dropped, the item stays;
 *  - an item resting on a patent must not state a legal conclusion, or it is dropped;
 *  - an opportunity or threat that is about a patent is dropped (see isPatentPoint);
 *  - impact/likelihood must be low/medium/high, or the item is dropped;
 *  - duplicates (across all four lists) and empty texts are dropped.
 */

export const MAX_ITEMS_PER_QUADRANT = 4;
const MAX_ITEM_CHARS = 220;
const MAX_REASON_CHARS = 220;
/** "What to do" steps per opportunity or threat. */
export const MAX_ACTIONS = 3;
const MAX_ACTION_CHARS = 160;
const MAX_SUMMARY_CHARS = 500;
const MAX_SOURCES_PER_ITEM = 4;
/** Fewer usable items than this → the answer is treated as invalid (retried once). */
export const MIN_ITEMS = 2;

const LEVELS = new Set<MatrixLevel>(["low", "medium", "high"]);

export function toLevel(value: unknown): MatrixLevel | null {
  if (typeof value !== "string") return null;
  const level = value.trim().toLowerCase() as MatrixLevel;
  return LEVELS.has(level) ? level : null;
}

/** Numbers in a text, separators removed ("2,1" and "2.1" → "21"). */
export function numbersIn(text: string): string[] {
  return (text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/[.,]/g, ""));
}

/** "Infringes" or "free to use" is a lawyer's call; a pre-search can never say it. */
const LEGAL_CLAIM =
  /[iİ]hlal|infring|serbestçe|serbest kullan|özgürce|yasal olarak|free(?:ly)?(?: to)? use|freely|legally/i;

/** True when a text built on a patent finding states a legal conclusion. */
export const isLegalClaim = (text: string, cited: Evidence[]): boolean =>
  cited.some((e) => e.part === "patent") && LEGAL_CLAIM.test(text);

/**
 * True when the point itself is a patent. A pre-search does not know whether a
 * patent is in force or how close it is, so it may be a weakness or a risk to
 * look into, but never a scored threat, a verdict's reason or a condition:
 * those are the lines the report opens with.
 */
export const isPatentPoint = (text: string, cited: Evidence[]): boolean =>
  cited.some((e) => e.part === "patent") && (cited.every((e) => e.part === "patent") || /patent/i.test(text));

export interface ItemContext {
  byId: Map<string, Evidence>;
  /** Texts already used, so the same item never appears twice. */
  seen: Set<string>;
}

export const itemContext = (evidence: Evidence[]): ItemContext => ({
  byId: new Map(evidence.map((e) => [e.id, e])),
  seen: new Set(),
});

/**
 * One `{ text, evidenceIds }` of the model with the sources of the findings it
 * cites (SWOT, matrix and feasibility items); null when it must be dropped.
 */
export function sourcedItem(raw: unknown, ctx: ItemContext): (SwotItem & { cited: Evidence[] }) | null {
  if (!isRecord(raw)) return null;
  const text = cleanText(raw.text, MAX_ITEM_CHARS);
  if (!text) return null;
  const key = text.toLocaleLowerCase("tr-TR");
  if (ctx.seen.has(key)) return null;

  const cited: Evidence[] = [];
  if (Array.isArray(raw.evidenceIds)) {
    for (const id of raw.evidenceIds) {
      if (typeof id !== "string") continue;
      const evidence = ctx.byId.get(id.trim().toUpperCase());
      if (evidence && !cited.includes(evidence)) cited.push(evidence);
    }
  }
  if (cited.length === 0) return null;

  const known = new Set(cited.flatMap((e) => numbersIn(e.text)));
  if (numbersIn(text).some((n) => !known.has(n))) return null;
  if (isLegalClaim(text, cited)) return null;

  const sources: SourceLink[] = [];
  const urls = new Set<string>();
  for (const source of cited.flatMap((e) => e.sources)) {
    if (urls.has(source.url) || sources.length >= MAX_SOURCES_PER_ITEM) continue;
    urls.add(source.url);
    sources.push(source);
  }

  ctx.seen.add(key);
  return { text, sources, cited };
}

function swotList(value: unknown, ctx: ItemContext): SwotItem[] {
  const out: SwotItem[] = [];
  if (!Array.isArray(value)) return out;
  for (const raw of value) {
    if (out.length >= MAX_ITEMS_PER_QUADRANT) break;
    const item = sourcedItem(raw, ctx);
    if (item) out.push({ text: item.text, sources: item.sources });
  }
  return out;
}

/** Clean, distinct steps; one with a number the cited findings do not state is dropped. */
function actionList(value: unknown, known: Set<string>): string[] {
  const out: string[] = [];
  if (!Array.isArray(value)) return out;
  for (const raw of value) {
    if (out.length >= MAX_ACTIONS) break;
    const step = cleanText(raw, MAX_ACTION_CHARS);
    if (!step || out.includes(step) || numbersIn(step).some((n) => !known.has(n))) continue;
    out.push(step);
  }
  return out;
}

function matrixList(value: unknown, ctx: ItemContext): MatrixItem[] {
  const out: MatrixItem[] = [];
  if (!Array.isArray(value)) return out;
  for (const raw of value) {
    if (out.length >= MAX_ITEMS_PER_QUADRANT) break;
    if (!isRecord(raw)) continue;
    const impact = toLevel(raw.impact);
    const likelihood = toLevel(raw.likelihood);
    if (!impact || !likelihood) continue;
    const item = sourcedItem(raw, ctx);
    if (!item || isPatentPoint(item.text, item.cited)) continue;
    let reason = cleanText(raw.reason, MAX_REASON_CHARS);
    // The reason follows the same number rule as the item.
    const known = new Set(item.cited.flatMap((e) => numbersIn(e.text)));
    if (numbersIn(reason).some((n) => !known.has(n)) || isLegalClaim(reason, item.cited)) reason = "";
    const actions = actionList(raw.actions, known);
    out.push({
      text: item.text,
      sources: item.sources,
      impact,
      likelihood,
      reason,
      ...(actions.length > 0 ? { actions } : {}),
    });
  }
  return out;
}

/** Throws INVALID_AI_RESPONSE when the answer has fewer than MIN_ITEMS usable items. */
export function normalizeAnalysis(input: { raw: unknown; evidence: Evidence[] }): Omit<SwotAnalysis, "meta"> {
  const { raw, evidence } = input;
  if (!isRecord(raw)) {
    throw new ResearchError("INVALID_AI_RESPONSE", { logNote: "swot: response is not an object." });
  }
  const ctx = itemContext(evidence);

  const summary = cleanText(raw.summary, MAX_SUMMARY_CHARS);
  const analysis = {
    summary: isLegalClaim(summary, evidence) ? "" : summary,
    strengths: swotList(raw.strengths, ctx),
    weaknesses: swotList(raw.weaknesses, ctx),
    opportunities: matrixList(raw.opportunities, ctx),
    threats: matrixList(raw.threats, ctx),
    basedOn: evidenceParts(evidence),
  };

  const count =
    analysis.strengths.length + analysis.weaknesses.length + analysis.opportunities.length + analysis.threats.length;
  if (count < MIN_ITEMS) {
    throw new ResearchError("INVALID_AI_RESPONSE", {
      logNote: `swot: only ${count} usable item(s) after cleaning.`,
    });
  }
  // A summary with a figure no finding states is dropped rather than shown.
  const known = new Set(evidence.flatMap((e) => numbersIn(e.text)));
  if (numbersIn(analysis.summary).some((n) => !known.has(n))) analysis.summary = "";
  return analysis;
}
