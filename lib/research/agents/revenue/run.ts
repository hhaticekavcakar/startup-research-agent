import "server-only";

import type { AiResearchModel, StructuredJsonResult } from "../../../ai/types";
import { pick } from "../../../i18n";
import { isResearchError } from "../../server/errors";
import type { CompetitorResearchResult } from "../../types";
import { addMissing, addUsage, langOf } from "../shared";
import { normalizeRevenue, type NormalizeRevenueOutput } from "./normalize";
import {
  buildRevenueResearchPrompt,
  buildRevenueSearchQuery,
  buildRevenueStructuringPrompt,
  revenueTargets,
} from "./prompts";
import { REVENUE_RESPONSE_SCHEMA } from "./schema";

/** Results read from the single revenue search (Tavily basic: still 1 credit). */
export const REVENUE_MAX_RESULTS = 10;

/** RESEARCH_REVENUE_LOOKUP=off turns the revenue search off (saves 1 search per research). */
export function isRevenueLookupEnabled(): boolean {
  return process.env.RESEARCH_REVENUE_LOOKUP?.trim().toLowerCase() !== "off";
}

/**
 * Revenue lookup for the competitors that were found: ONE web search for all
 * of them together, then 2 model calls (+1 retry of step 2 if its JSON is
 * invalid). Never fails the competitor result: on any error the competitors
 * are returned without `revenue` and a note says the lookup did not finish.
 */
export async function addRevenueToCompetitors(
  result: CompetitorResearchResult,
  model: AiResearchModel,
  now: Date = new Date(),
): Promise<CompetitorResearchResult> {
  const names = result.competitors.map((c) => c.name);
  if (names.length === 0) return result;
  const lang = langOf(result.request);
  const targets = revenueTargets(names);

  try {
    const research = await model.groundedResearch(buildRevenueResearchPrompt(targets, lang), {
      searchQueries: [buildRevenueSearchQuery(names, result.request.targetMarket)],
      maxResults: REVENUE_MAX_RESULTS,
    });
    const prompt = buildRevenueStructuringPrompt(research.text, research.sources, targets);

    let usage = research.usage;
    let normalized: NormalizeRevenueOutput | undefined;
    for (let attempt = 1; attempt <= 2 && !normalized; attempt++) {
      try {
        const structured: StructuredJsonResult = await model.structuredJson(prompt, REVENUE_RESPONSE_SCHEMA);
        usage = addUsage(usage, structured.usage);
        normalized = normalizeRevenue({
          raw: structured.json,
          names,
          sources: research.sources,
          language: lang,
          now,
        });
      } catch (err) {
        const invalidJson = isResearchError(err) && err.code === "INVALID_AI_RESPONSE";
        if (!invalidJson || attempt === 2) throw err;
      }
    }
    const { revenues, missingData: notes } = normalized as NormalizeRevenueOutput;

    const missingData = [...result.missingData];
    for (const note of notes) addMissing(missingData, note);
    if (revenues.every((r) => r === null)) {
      addMissing(
        missingData,
        pick(lang, "Rakiplerin cirosu web aramasında bulunamadı", "No competitor revenue was found in the web search"),
      );
    }

    return {
      ...result,
      competitors: result.competitors.map((c, i) => ({ ...c, revenue: revenues[i] ?? null })),
      missingData,
      ...(result.meta
        ? {
            meta: {
              ...result.meta,
              searchQueries: [...(result.meta.searchQueries ?? []), ...(research.searchQueries ?? [])],
              tokenUsage: addUsage(result.meta.tokenUsage, usage),
            },
          }
        : {}),
    };
  } catch (err) {
    const code = isResearchError(err) ? err.code : "INTERNAL_ERROR";
    console.warn(`[research] revenue lookup failed code=${code}`, isResearchError(err) ? (err.logNote ?? "") : err);
    const missingData = [...result.missingData];
    addMissing(
      missingData,
      pick(lang, "Rakiplerin ciro araması tamamlanamadı", "The competitor revenue search could not be completed"),
    );
    return { ...result, missingData };
  }
}
