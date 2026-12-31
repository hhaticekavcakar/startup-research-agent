import "server-only";

import type { GroundedSource } from "../../../ai/types";
import { pick, type Language } from "../../../i18n";
import { ResearchError } from "../../server/errors";
import type {
  Competitor,
  CompetitorResearchResult,
  PricingInfo,
  PricingModel,
  ResearchMeta,
  ResearchRequest,
} from "../../types";
import {
  AI_DISCLAIMER,
  NO_SOURCES_MESSAGE,
  addMissing,
  aiDisclaimer,
  langOf,
  noSourcesMessage,
  normalizeFindingList,
  cleanText,
  isRecord,
  resolveSources,
  sourcesMentionName,
} from "../shared";
import { priceHost, priceInSources } from "./price";

// Kept here so existing imports of these constants keep working.
export { AI_DISCLAIMER, NO_SOURCES_MESSAGE };

/**
 * Turns the model's step 2 JSON into a CompetitorResearchResult.
 *
 * The model output is treated as UNTRUSTED input even if it matches the
 * schema. Pure function (no I/O) so it can be tested without Gemini.
 * Rules: docs/archive/BACKEND_GEMINI_TALIMAT.md, Bölüm 8.5 and 9.3–9.4.
 */

/** Quick shows a first look; Deep goes wider (same number of web searches). */
export const MAX_COMPETITORS_QUICK = 5;
export const MAX_COMPETITORS_DEEP = 8;
/** Fewer than this many real competitors marks the result as partial. */
export const MIN_COMPETITORS = 3;
export function maxCompetitors(analysisType: string | undefined): number {
  return analysisType === "deep" ? MAX_COMPETITORS_DEEP : MAX_COMPETITORS_QUICK;
}
const MAX_FEATURES = 6;
const MAX_NAME_CHARS = 120;
const MAX_DESCRIPTION_CHARS = 400;
const MAX_FEATURE_CHARS = 160;
const MAX_PRICING_DETAILS_CHARS = 200;
const MAX_SUMMARY_CHARS = 1_200;
const MAX_MISSING_ITEMS = 10;
const MAX_MISSING_CHARS = 300;

const PRICING_MODELS: readonly PricingModel[] = [
  "free",
  "freemium",
  "subscription",
  "one-time",
  "enterprise",
  "unknown",
];

export interface NormalizeInput {
  /** Parsed step 2 JSON (untrusted). */
  raw: unknown;
  /** Sources from search grounding; the ONLY allowed URLs. */
  sources: GroundedSource[];
  request: ResearchRequest;
  meta?: ResearchMeta;
  /** Injectable for tests. */
  id?: string;
  now?: Date;
}

function slugify(name: string): string {
  const map: Record<string, string> = { ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u" };
  const slug = name
    .toLocaleLowerCase("tr-TR")
    .replace(/[çğıöşü]/g, (ch) => map[ch] ?? ch)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return slug || "rakip";
}

function normalizePricing(value: unknown, lang: Language): PricingInfo | null {
  if (!isRecord(value)) return null;
  const model = PRICING_MODELS.includes(value.model as PricingModel)
    ? (value.model as PricingModel)
    : "unknown";
  const details = cleanText(value.details, MAX_PRICING_DETAILS_CHARS);
  if (!details && model === "unknown") return null;
  return { model, details: details || pick(lang, "Ayrıntı belirtilmemiş", "No details given") };
}

export function normalizeCompetitorResult(input: NormalizeInput): CompetitorResearchResult {
  const { raw, request } = input;
  const lang = langOf(request);
  const MAX_COMPETITORS = maxCompetitors(request.analysisType);

  // Rule 1: required top-level fields must exist with the right types.
  if (
    !isRecord(raw) ||
    typeof raw.summary !== "string" ||
    !Array.isArray(raw.competitors) ||
    !Array.isArray(raw.missingData)
  ) {
    throw new ResearchError("INVALID_AI_RESPONSE", {
      logNote: "normalize: model JSON is missing summary/competitors/missingData.",
    });
  }

  const sourcesById = new Map(input.sources.map((s) => [s.id.toUpperCase(), s]));
  // Optional: weaknesses the sources themselves state (never the model's inference).
  const gaps = normalizeFindingList(raw.gaps, sourcesById, 4, 300);
  const missingData: string[] = [];
  for (const item of raw.missingData) {
    const text = cleanText(item, MAX_MISSING_CHARS);
    if (text) addMissing(missingData, text);
  }

  // Rules 2–8: clean each competitor, drop invalid entries and duplicates.
  const competitors: Competitor[] = [];
  const seenNames = new Set<string>();
  for (const item of raw.competitors) {
    if (competitors.length >= MAX_COMPETITORS) break;
    if (!isRecord(item)) continue;

    const name = cleanText(item.name, MAX_NAME_CHARS);
    if (!name) continue;
    const nameKey = name.toLocaleLowerCase("tr-TR");
    if (seenNames.has(nameKey)) continue;
    seenNames.add(nameKey);

    const mainFeatures = (Array.isArray(item.mainFeatures) ? item.mainFeatures : [])
      .map((f) => cleanText(f, MAX_FEATURE_CHARS))
      .filter((f) => f !== "")
      .slice(0, MAX_FEATURES);

    let pricing = normalizePricing(item.pricing, lang);
    let sources = resolveSources(item.sourceIds, sourcesById);
    const snippetByUrl = new Map(
      input.sources.filter((s) => s.snippet).map((s) => [s.url, s.snippet as string]),
    );

    // A price must be written in a source. Without any excerpt there is nothing to compare with.
    let priceDropped = false;
    if (pricing && snippetByUrl.size > 0) {
      const { details } = pricing;
      const cited = input.sources.filter((s) => sources.some((link) => link.url === s.url));
      if (!priceInSources(details, cited)) {
        // The model may have read it in a source it did not cite: then cite that one too.
        const other = input.sources.find(
          (s) => !cited.includes(s) && sourcesMentionName(name, [s]) && priceInSources(details, [s]),
        );
        if (other) {
          sources = [...sources, ...resolveSources([other.id], sourcesById)];
        } else {
          priceDropped = true;
          pricing =
            pricing.model === "unknown"
              ? null
              : {
                  model: pricing.model,
                  details: pick(lang, "Tutar kaynakta doğrulanamadı", "Amount not confirmed in the source"),
                };
        }
      }
    }

    if (pricing && !priceDropped && snippetByUrl.size > 0) {
      const cited = input.sources.filter((s) => sources.some((link) => link.url === s.url));
      const sourceHost = priceHost(name, pricing.details, cited);
      if (sourceHost) pricing = { ...pricing, sourceHost };
    }

    const sourceMismatch =
      sources.length > 0 &&
      !sourcesMentionName(
        name,
        sources.map((s) => ({ ...s, snippet: snippetByUrl.get(s.url) })),
      );

    competitors.push({
      id: `${slugify(name)}-${competitors.length + 1}`,
      name,
      description:
        cleanText(item.description, MAX_DESCRIPTION_CHARS) ||
        pick(lang, "Açıklama bulunamadı.", "No description found."),
      mainFeatures,
      pricing,
      sources,
      // Week 1: a found source does not prove the claim, so never "verified".
      verification: "unverified",
      ...(sourceMismatch ? { sourceMismatch: true } : {}),
    });
    if (sourceMismatch) {
      addMissing(
        missingData,
        pick(
          lang,
          `${name} için atıf yapılan kaynaklarda ürün adı geçmiyor; kaynağı kontrol edin`,
          `The cited sources for ${name} never mention the product name; check the source`,
        ),
      );
    }

    if (priceDropped) {
      addMissing(
        missingData,
        pick(
          lang,
          `${name} için bulunan fiyat kaynakta geçmiyor; raporda gösterilmedi`,
          `The price found for ${name} is not in its sources, so it is not shown`,
        ),
      );
    }

    const mentionsPrice = missingData.some((m) => {
      const lower = m.toLocaleLowerCase("tr-TR");
      return lower.includes(nameKey) && (lower.includes("fiyat") || lower.includes("pric"));
    });
    if (!pricing && !mentionsPrice) {
      addMissing(
        missingData,
        pick(lang, `${name} için fiyat bilgisi bulunamadı`, `No pricing information found for ${name}`),
      );
    }
    if (sources.length === 0) {
      addMissing(
        missingData,
        pick(
          lang,
          `${name} için doğrulanabilir web kaynağı bulunamadı`,
          `No verifiable web source found for ${name}`,
        ),
      );
    }
  }

  if (input.sources.length === 0) addMissing(missingData, noSourcesMessage(lang));
  if (competitors.length === 0) {
    addMissing(
      missingData,
      pick(
        lang,
        "Bu fikre benzeyen doğrulanabilir bir rakip bulunamadı",
        "No verifiable competitor similar to this idea was found",
      ),
    );
  } else if (competitors.length < MIN_COMPETITORS) {
    addMissing(
      missingData,
      pick(
        lang,
        `Yalnızca ${competitors.length} rakip bulunabildi`,
        `Only ${competitors.length} competitor(s) could be found`,
      ),
    );
  }

  // Rule 9: status.
  const allHaveSources = competitors.every((c) => c.sources.length > 0);
  const status =
    competitors.length >= MIN_COMPETITORS && allHaveSources && input.sources.length > 0
      ? "completed"
      : "partial";

  const modelSummary =
    cleanText(raw.summary, MAX_SUMMARY_CHARS) ||
    (competitors.length === 0
      ? pick(
          lang,
          "Bu fikir için web aramasında doğrulanabilir bir rakip bulunamadı.",
          "No verifiable competitor was found for this idea in the web search.",
        )
      : pick(lang, "Rakip araştırması tamamlandı.", "Competitor research completed."));
  const summary = `${modelSummary.replace(/[.\s]+$/, "")}. ${aiDisclaimer(lang)}`;

  // Rule 10: fixed fields set by the backend.
  return {
    id: input.id ?? crypto.randomUUID(),
    request,
    status,
    dataOrigin: "ai-generated",
    summary,
    competitors,
    gaps,
    missingData: missingData.slice(0, MAX_MISSING_ITEMS + MAX_COMPETITORS_DEEP * 2),
    generatedAt: (input.now ?? new Date()).toISOString(),
    ...(input.meta ? { meta: input.meta } : {}),
  };
}
