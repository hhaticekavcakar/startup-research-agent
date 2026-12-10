import "server-only";

import type { AiResearchModel, StructuredJsonResult } from "../../../ai/types";
import type { LocalBusinessRequest, LocalBusinessResult } from "../../local-business";
import { isResearchError } from "../../server/errors";
import { addUsage, langOf } from "../shared";
import { normalizeLocalResult } from "./normalize";
import { buildLocalResearchPrompt, buildLocalSearchQueries, buildLocalStructuringPrompt } from "./prompts";
import { LOCAL_RESPONSE_SCHEMA } from "./schema";

/**
 * Local business agent (Week 5): nearby competitors, prices, permits and
 * support for opening a shop in one place. Same pipeline as the other agents:
 * grounded research (3 web searches → 3 Tavily credits) → structuring (sources
 * by id only, +1 retry on invalid JSON) → normalize.
 */
export async function runLocalBusinessResearch(
  request: LocalBusinessRequest,
  model: AiResearchModel,
): Promise<LocalBusinessResult> {
  const startedAt = Date.now();
  const lang = langOf(request);

  const research = await model.groundedResearch(buildLocalResearchPrompt(request, lang), {
    searchQueries: buildLocalSearchQueries(request),
    country: "turkey",
  });

  const prompt = buildLocalStructuringPrompt(research.text, research.sources, lang);
  let usage = research.usage;
  let result: Omit<LocalBusinessResult, "meta"> | undefined;
  for (let attempt = 1; attempt <= 2 && !result; attempt++) {
    let structured: StructuredJsonResult;
    try {
      structured = await model.structuredJson(prompt, LOCAL_RESPONSE_SCHEMA);
      usage = addUsage(usage, structured.usage);
      result = normalizeLocalResult({ raw: structured.json, sources: research.sources, request });
    } catch (err) {
      const invalid = isResearchError(err) && err.code === "INVALID_AI_RESPONSE";
      if (!invalid || attempt === 2) throw err;
    }
  }

  return {
    ...(result as Omit<LocalBusinessResult, "meta">),
    meta: {
      provider: model.provider,
      model: model.model,
      searchQueries: research.searchQueries,
      tokenUsage: usage,
      durationMs: Date.now() - startedAt,
      cached: false,
    },
  };
}
