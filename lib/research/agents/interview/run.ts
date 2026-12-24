import "server-only";

import type { AiResearchModel, StructuredJsonResult, TokenUsage } from "../../../ai/types";
import { getMarketLabel } from "../../options";
import { isResearchError } from "../../server/errors";
import type { CompetitorResearchResult, InterviewQuestion } from "../../types";
import { buildEvidence, marketFindings } from "../analysis/evidence";
import { MIN_EVIDENCE } from "../analysis/run";
import { addUsage, langOf } from "../shared";
import { normalizeInterview } from "./normalize";
import { buildInterviewPrompt } from "./prompts";
import { INTERVIEW_RESPONSE_SCHEMA } from "./schema";

export interface InterviewOutcome {
  questions: InterviewQuestion[];
  usage?: TokenUsage;
}

/**
 * Customer interview questions (Deep Analysis): ONE model call (+1 retry if
 * the JSON is unusable), no web search, no Tavily credit.
 *
 * Returns null when the report has fewer than MIN_EVIDENCE sourced findings
 * (no model call). Throws a ResearchError when the model fails.
 */
export async function runInterviewQuestions(
  result: CompetitorResearchResult,
  model: AiResearchModel,
): Promise<InterviewOutcome | null> {
  // Customers cannot answer questions about patents, so those findings are left out.
  const evidence = marketFindings(buildEvidence(result));
  if (evidence.length < MIN_EVIDENCE) return null;

  const lang = langOf(result.request);
  const prompt = buildInterviewPrompt(
    result.request.idea,
    getMarketLabel(result.request.targetMarket, lang),
    evidence,
    lang,
  );

  let usage: TokenUsage | undefined;
  for (let attempt = 1; attempt <= 2; attempt++) {
    let structured: StructuredJsonResult;
    try {
      structured = await model.structuredJson(prompt, INTERVIEW_RESPONSE_SCHEMA);
      usage = addUsage(usage, structured.usage);
      return { questions: normalizeInterview({ raw: structured.json, evidence }), usage };
    } catch (err) {
      const invalid = isResearchError(err) && err.code === "INVALID_AI_RESPONSE";
      if (!invalid || attempt === 2) throw err;
    }
  }
  return null; // unreachable: the loop returns or throws
}
