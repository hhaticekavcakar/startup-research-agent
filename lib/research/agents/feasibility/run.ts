import "server-only";

import type { AiResearchModel, StructuredJsonResult, TokenUsage } from "../../../ai/types";
import { getMarketLabel } from "../../options";
import { isResearchError } from "../../server/errors";
import type { CompetitorResearchResult, FeasibilityReport } from "../../types";
import { buildEvidence, marketFindings } from "../analysis/evidence";
import { MIN_EVIDENCE } from "../analysis/run";
import { addUsage, langOf } from "../shared";
import { normalizeFeasibility } from "./normalize";
import { buildFeasibilityPrompt } from "./prompts";
import { FEASIBILITY_RESPONSE_SCHEMA } from "./schema";

/**
 * Feasibility report (Deep Analysis): ONE model call (+1 retry if the JSON is
 * unusable), no web search, no Tavily credit.
 *
 * Returns null when the report has fewer than MIN_EVIDENCE sourced findings
 * (no model call). Throws a ResearchError when the model fails.
 */
export async function runFeasibilityReport(
  result: CompetitorResearchResult,
  model: AiResearchModel,
): Promise<FeasibilityReport | null> {
  const startedAt = Date.now();
  const evidence = buildEvidence(result);
  if (marketFindings(evidence).length < MIN_EVIDENCE) return null;

  const lang = langOf(result.request);
  const prompt = buildFeasibilityPrompt(
    result.request.idea,
    getMarketLabel(result.request.targetMarket, lang),
    evidence,
    lang,
  );

  let usage: TokenUsage | undefined;
  for (let attempt = 1; attempt <= 2; attempt++) {
    let structured: StructuredJsonResult;
    try {
      structured = await model.structuredJson(prompt, FEASIBILITY_RESPONSE_SCHEMA);
      usage = addUsage(usage, structured.usage);
      return {
        ...normalizeFeasibility({ raw: structured.json, evidence }),
        meta: {
          provider: model.provider,
          model: model.model,
          tokenUsage: usage,
          durationMs: Date.now() - startedAt,
          cached: false,
        },
      };
    } catch (err) {
      const invalid = isResearchError(err) && err.code === "INVALID_AI_RESPONSE";
      if (!invalid || attempt === 2) throw err;
    }
  }
  return null; // unreachable: the loop returns or throws
}
