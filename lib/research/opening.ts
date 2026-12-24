/**
 * The one opportunity shown first (report overview, PDF page 1). Client-safe,
 * fixed rules, no AI call.
 */
import { matrixPriority } from "./analysis-criteria";
import type { CompetitorResearchResult, MatrixItem } from "./types";

const byPriority = (items: MatrixItem[]) => [...items].sort((a, b) => matrixPriority(b) - matrixPriority(a));

/**
 * What the competitors leave open beats a general trend ("prices are rising"),
 * because every competitor has the trend too. So an opportunity that rests on
 * the same source as a competitor gap comes first; without one, the highest
 * impact × likelihood. A support program is not an opening of the idea and has
 * its own place in the report, so it is used only when nothing else is left.
 */
export function bestOpening(result: CompetitorResearchResult): MatrixItem | undefined {
  const ranked = byPriority(result.analysis?.opportunities ?? []);
  const gapUrls = new Set((result.gaps ?? []).flatMap((gap) => gap.sources.map((s) => s.url)));
  const grantUrls = new Set((result.grant?.programs ?? []).flatMap((p) => p.sources.map((s) => s.url)));
  const own = ranked.filter((item) => !item.sources.every((s) => grantUrls.has(s.url)));
  return own.find((item) => item.sources.some((s) => gapUrls.has(s.url))) ?? own[0] ?? ranked[0];
}

export function topThreat(result: CompetitorResearchResult): MatrixItem | undefined {
  return byPriority(result.analysis?.threats ?? [])[0];
}
