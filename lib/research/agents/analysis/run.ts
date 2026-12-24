import "server-only";

import type { AiResearchModel, StructuredJsonResult, TokenUsage } from "../../../ai/types";
import { getMarketLabel } from "../../options";
import { isResearchError } from "../../server/errors";
import type { CompetitorResearchResult, SwotAnalysis } from "../../types";
import { addUsage, langOf } from "../shared";
import { buildEvidence, marketFindings } from "./evidence";
import { normalizeAnalysis } from "./normalize";
import { buildAnalysisPrompt } from "./prompts";
import { ANALYSIS_RESPONSE_SCHEMA } from "./schema";

/** Fewer sourced findings than this → no SWOT (it would rest on too little). */
export const MIN_EVIDENCE = 3;

/**
 * SWOT + Opportunity & Risk Matrix step (Week 5). Runs after the agents, on
 * their finished results: ONE model call (+1 retry if the JSON is unusable),
 * no web search, no Tavily credit.
 *
 * Returns null when the report has fewer than MIN_EVIDENCE sourced findings
 * (no model call is made). Throws a ResearchError when the model fails.
 */
export async function runSwotAnalysis(
  result: CompetitorResearchResult,
  model: AiResearchModel,
): Promise<SwotAnalysis | null> {
  const startedAt = Date.now();
  const evidence = buildEvidence(result);
  if (marketFindings(evidence).length < MIN_EVIDENCE) return null;

  const lang = langOf(result.request);
  const prompt = buildAnalysisPrompt(
    result.request.idea,
    getMarketLabel(result.request.targetMarket, lang),
    evidence,
    lang,
  );

  let usage: TokenUsage | undefined;
  let analysis: Omit<SwotAnalysis, "meta"> | undefined;
  for (let attempt = 1; attempt <= 2 && !analysis; attempt++) {
    let structured: StructuredJsonResult;
    try {
      structured = await model.structuredJson(prompt, ANALYSIS_RESPONSE_SCHEMA);
      usage = addUsage(usage, structured.usage);
      analysis = normalizeAnalysis({ raw: structured.json, evidence });
    } catch (err) {
      const invalid = isResearchError(err) && err.code === "INVALID_AI_RESPONSE";
      if (!invalid || attempt === 2) throw err;
    }
  }

  return {
    ...(analysis as Omit<SwotAnalysis, "meta">),
    meta: {
      provider: model.provider,
      model: model.model,
      tokenUsage: usage,
      durationMs: Date.now() - startedAt,
      cached: false,
    },
  };
}
