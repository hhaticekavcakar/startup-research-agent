import { createGeminiResearchModel } from "@/lib/ai/gemini/research-model";
import { isLanguage } from "@/lib/i18n";
import { isRecord } from "@/lib/research/agents/shared";
import { runResearch } from "@/lib/research/orchestrator";
import { mockProvider } from "@/lib/research/providers/mock-provider";
import { isResearchError } from "@/lib/research/server/errors";
import { checkRateLimit, clientKey } from "@/lib/research/server/rate-limit";
import {
  MAX_TRANSLATE_CHARS,
  MAX_TRANSLATE_TEXTS,
  translatableSize,
  translateResult,
} from "@/lib/research/translate";
import type { CompetitorResearchResult } from "@/lib/research/types";
import { validateResearchRequest } from "@/lib/research/validation";
import { apiError, languageOf, privateJson } from "@/lib/server/api-response";
import { isAuthEnabled } from "@/lib/supabase/config";
import { createSupabaseServerClient, getSessionUser } from "@/lib/supabase/server";

/** Request bodies above this size are refused before parsing. */
const MAX_BODY_BYTES = 300_000;

/** Enough of the result shape to translate it safely (the rest is passed through). */
function isResultShape(value: unknown): value is CompetitorResearchResult {
  if (!isRecord(value) || !isRecord(value.request)) return false;
  if (typeof value.summary !== "string" || !Array.isArray(value.competitors)) return false;
  if (!Array.isArray(value.missingData) || !value.missingData.every((t) => typeof t === "string")) return false;
  const textList = (list: unknown) =>
    list === undefined || (Array.isArray(list) && list.every((f) => isRecord(f) && typeof f.text === "string"));
  if (!textList(value.gaps)) return false;
  const competitorsOk = value.competitors.every(
    (c) =>
      isRecord(c) &&
      typeof c.description === "string" &&
      Array.isArray(c.mainFeatures) &&
      c.mainFeatures.every((f) => typeof f === "string") &&
      (c.pricing === null || (isRecord(c.pricing) && typeof c.pricing.details === "string")),
  );
  if (!competitorsOk) return false;
  const market = value.market;
  if (market === undefined) return true;
  return (
    isRecord(market) &&
    typeof market.summary === "string" &&
    Array.isArray(market.segments) &&
    market.segments.every((s) => isRecord(s) && typeof s.name === "string" && typeof s.description === "string") &&
    ["needs", "trends", "opportunities", "barriers"].every((key) => Array.isArray(market[key]) && textList(market[key])) &&
    textList(market.risks) &&
    Array.isArray(market.marketSize) &&
    market.marketSize.every(
      (m) =>
        isRecord(m) &&
        typeof m.value === "string" &&
        typeof m.scope === "string" &&
        typeof m.period === "string" &&
        (m.growth === null || typeof m.growth === "string"),
    ) &&
    Array.isArray(market.missingData) &&
    market.missingData.every((t) => typeof t === "string")
  );
}

/**
 * POST /api/research/translate  Body: { result: CompetitorResearchResult, language: "tr" | "en" }
 * → 200 the same result in `language` (written text only; sources unchanged).
 *
 * Real results: one Gemini call per ~6,000 characters, no web search, no Tavily
 * credit, nothing saved. Demo results: the demo data in that language. Real
 * results need a signed-in user when accounts are on, like real research.
 */
export async function POST(request: Request) {
  const fallbackLang = languageOf(request);
  const length = Number(request.headers.get("content-length"));
  if (Number.isFinite(length) && length > MAX_BODY_BYTES) return apiError("INVALID_REQUEST", fallbackLang);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", fallbackLang);
  }
  const target = (body as { language?: unknown } | null)?.language;
  const result = (body as { result?: unknown } | null)?.result;
  if (!isLanguage(target) || !isResultShape(result)) return apiError("INVALID_REQUEST", fallbackLang);
  const language = target;

  const from = result.request.language ?? "tr";
  if (from === language) return privateJson(result);

  // Demo data exists in both languages: no model call.
  if (result.dataOrigin === "mock") {
    const { data } = validateResearchRequest({ ...result.request, language });
    if (!data) return apiError("INVALID_REQUEST", language);
    const demo = await runResearch(mockProvider, data, { includeMarket: Boolean(result.market) });
    return privateJson({ ...demo, translatedFrom: result.translatedFrom ?? from });
  }

  if (isAuthEnabled()) {
    const supabase = await createSupabaseServerClient();
    if (!supabase || !(await getSessionUser(supabase))) return apiError("AUTH_REQUIRED", language);
  }

  const size = translatableSize(result);
  if (size.texts > MAX_TRANSLATE_TEXTS || size.chars > MAX_TRANSLATE_CHARS) {
    return apiError("INVALID_REQUEST", language);
  }

  // Own bucket, so translating does not use up the research limit.
  const limit = checkRateLimit(`translate:${clientKey(request.headers)}`);
  if (!limit.allowed) {
    return apiError("RATE_LIMITED", language, { retryAfterSeconds: limit.retryAfterSeconds });
  }

  const startedAt = Date.now();
  try {
    // No search provider: translation never searches the web.
    const translated = await translateResult(result, language, createGeminiResearchModel());
    console.info(
      `[research] translate httpStatus=200 from=${from} to=${language} texts=${size.texts} chars=${size.chars} durationMs=${Date.now() - startedAt}`,
    );
    return privateJson(translated);
  } catch (err) {
    const known = isResearchError(err) ? err : null;
    const code = known?.code ?? "INTERNAL_ERROR";
    console.info(`[research] translate httpStatus=${known?.httpStatus ?? 500} code=${code}`);
    if (!known) console.error("Translation failed:", err);
    return apiError(code, language, { retryAfterSeconds: known?.retryAfterSeconds });
  }
}
