import "server-only";

import { FEASIBILITY_SECTIONS } from "../../feasibility";
import { ResearchError } from "../../server/errors";
import type { FeasibilityReport, FeasibilitySectionKey, FeasibilityVerdict, SwotItem } from "../../types";
import type { Evidence } from "../analysis/evidence";
import { evidenceParts } from "../analysis/evidence";
import { isPatentPoint, itemContext, sourcedItem, type ItemContext } from "../analysis/normalize";
import { isRecord } from "../shared";

export const MAX_ITEMS_PER_SECTION = 3;
export const MAX_CONDITIONS = 3;
/** Fewer sections with an item than this → the answer is treated as invalid. */
export const MIN_SECTIONS = 2;

const VERDICTS = new Set<FeasibilityVerdict>(["viable", "conditional", "weak"]);

function toVerdict(value: unknown): FeasibilityVerdict | null {
  if (typeof value !== "string") return null;
  const verdict = value.trim().toLowerCase() as FeasibilityVerdict;
  return VERDICTS.has(verdict) ? verdict : null;
}

function itemList(value: unknown, ctx: ItemContext, max: number, allowPatents = true): SwotItem[] {
  const out: SwotItem[] = [];
  if (!Array.isArray(value)) return out;
  for (const raw of value) {
    if (out.length >= max) break;
    const item = sourcedItem(raw, ctx);
    if (item && (allowPatents || !isPatentPoint(item.text, item.cited))) out.push({ text: item.text, sources: item.sources });
  }
  return out;
}

const invalid = (note: string) => new ResearchError("INVALID_AI_RESPONSE", { logNote: `feasibility: ${note}` });

/**
 * Turns the model's untrusted JSON into a feasibility report, by the same rules
 * as a SWOT item: no known finding cited, or a number the cited findings do not
 * state → the item is dropped. The verdict needs a reason that passes the same
 * rules, and "conditional" needs at least one condition; neither may be about a
 * patent. Throws
 * INVALID_AI_RESPONSE otherwise, or when fewer than MIN_SECTIONS have an item.
 */
export function normalizeFeasibility(input: {
  raw: unknown;
  evidence: Evidence[];
}): Omit<FeasibilityReport, "meta"> {
  const { raw, evidence } = input;
  if (!isRecord(raw)) throw invalid("response is not an object.");

  const verdict = toVerdict(raw.verdict);
  if (!verdict) throw invalid("no usable verdict.");
  // Own context: the reason may repeat a sentence of a section.
  const reason = sourcedItem(raw.verdictReason, itemContext(evidence));
  if (!reason) throw invalid("the verdict has no sourced reason.");
  // A pre-search cannot show that a patent stops the idea, or makes it conditional.
  if (isPatentPoint(reason.text, reason.cited)) throw invalid("the verdict rests on a patent.");

  const ctx = itemContext(evidence);
  const sections = Object.fromEntries(
    FEASIBILITY_SECTIONS.map(({ key }) => [key, itemList(raw[key], ctx, MAX_ITEMS_PER_SECTION)]),
  ) as Record<FeasibilitySectionKey, SwotItem[]>;
  const filled = Object.values(sections).filter((items) => items.length > 0).length;
  if (filled < MIN_SECTIONS) throw invalid(`only ${filled} section(s) with a usable item.`);

  const conditions = itemList(raw.conditions, ctx, MAX_CONDITIONS, false);
  if (verdict === "conditional" && conditions.length === 0) throw invalid("conditional without a condition.");

  return {
    verdict,
    verdictReason: { text: reason.text, sources: reason.sources },
    conditions,
    ...sections,
    basedOn: evidenceParts(evidence),
  };
}
