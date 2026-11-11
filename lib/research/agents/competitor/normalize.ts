import "server-only";

import type { GroundedSource } from "../../../ai/types";
import { ResearchError } from "../../server/errors";
import type {
  Competitor,
  CompetitorResearchResult,
  PricingInfo,
  PricingModel,
  ResearchMeta,
  ResearchRequest,
  SourceLink,
} from "../../types";

/**
 * Turns the model's step 2 JSON into a CompetitorResearchResult.
 *
 * The model output is treated as UNTRUSTED input even if it matches the
 * schema. Pure function (no I/O) so it can be tested without Gemini.
 * Rules: docs/BACKEND_GEMINI_TALIMAT.md, Bölüm 8.5 and 9.3–9.4.
 */

export const MAX_COMPETITORS = 3;
const MAX_FEATURES = 6;
const MAX_NAME_CHARS = 120;
const MAX_DESCRIPTION_CHARS = 400;
const MAX_FEATURE_CHARS = 160;
const MAX_PRICING_DETAILS_CHARS = 200;
const MAX_SUMMARY_CHARS = 1_200;
const MAX_MISSING_ITEMS = 10;
const MAX_MISSING_CHARS = 300;

/** Fixed disclaimer added by the backend (the model's summary is not trusted for this). */
export const AI_DISCLAIMER =
  "Bu sonuçlar yapay zekâ ve web araması ile üretilmiştir; karar vermeden önce kaynakları kontrol edin.";

export const NO_SOURCES_MESSAGE = "Web araması doğrulanabilir kaynak döndürmedi";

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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Trims, collapses whitespace and cuts long text with "…". */
function cleanText(value: unknown, maxChars: number): string {
  if (typeof value !== "string") return "";
  const text = value.replace(/\s+/g, " ").trim();
  return text.length > maxChars ? `${text.slice(0, maxChars - 1).trimEnd()}…` : text;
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

function normalizePricing(value: unknown): PricingInfo | null {
  if (!isRecord(value)) return null;
  const model = PRICING_MODELS.includes(value.model as PricingModel)
    ? (value.model as PricingModel)
    : "unknown";
  const details = cleanText(value.details, MAX_PRICING_DETAILS_CHARS);
  if (!details && model === "unknown") return null;
  return { model, details: details || "Ayrıntı belirtilmemiş" };
}

/** Maps "S1"-style ids to real grounding sources. Unknown ids are dropped. */
function resolveSources(value: unknown, sourcesById: Map<string, GroundedSource>): SourceLink[] {
  if (!Array.isArray(value)) return [];
  const links: SourceLink[] = [];
  const seenUrls = new Set<string>();
  for (const rawId of value) {
    if (typeof rawId !== "string") continue;
    const source = sourcesById.get(rawId.trim().toUpperCase());
    if (!source || seenUrls.has(source.url)) continue;
    seenUrls.add(source.url);
    links.push({ title: source.title, url: source.url });
  }
  return links;
}

function addMissing(list: string[], item: string): void {
  const key = item.toLocaleLowerCase("tr-TR");
  if (!list.some((existing) => existing.toLocaleLowerCase("tr-TR") === key)) list.push(item);
}

export function normalizeCompetitorResult(input: NormalizeInput): CompetitorResearchResult {
  const { raw, request } = input;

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

    const pricing = normalizePricing(item.pricing);
    const sources = resolveSources(item.sourceIds, sourcesById);

    competitors.push({
      id: `${slugify(name)}-${competitors.length + 1}`,
      name,
      description: cleanText(item.description, MAX_DESCRIPTION_CHARS) || "Açıklama bulunamadı.",
      mainFeatures,
      pricing,
      sources,
      // Week 1: a found source does not prove the claim, so never "verified".
      verification: "unverified",
    });

    const mentionsPrice = missingData.some((m) => {
      const lower = m.toLocaleLowerCase("tr-TR");
      return lower.includes(nameKey) && lower.includes("fiyat");
    });
    if (!pricing && !mentionsPrice) addMissing(missingData, `${name} için fiyat bilgisi bulunamadı`);
    if (sources.length === 0) {
      addMissing(missingData, `${name} için doğrulanabilir web kaynağı bulunamadı`);
    }
  }

  if (input.sources.length === 0) addMissing(missingData, NO_SOURCES_MESSAGE);
  if (competitors.length === 0) {
    addMissing(missingData, "Bu fikre benzeyen doğrulanabilir bir rakip bulunamadı");
  } else if (competitors.length < MAX_COMPETITORS) {
    addMissing(missingData, `Yalnızca ${competitors.length} rakip bulunabildi`);
  }

  // Rule 9: status.
  const allHaveSources = competitors.every((c) => c.sources.length > 0);
  const status =
    competitors.length === MAX_COMPETITORS && allHaveSources && input.sources.length > 0
      ? "completed"
      : "partial";

  const modelSummary =
    cleanText(raw.summary, MAX_SUMMARY_CHARS) ||
    (competitors.length === 0
      ? "Bu fikir için web aramasında doğrulanabilir bir rakip bulunamadı."
      : "Rakip araştırması tamamlandı.");
  const summary = `${modelSummary.replace(/[.\s]+$/, "")}. ${AI_DISCLAIMER}`;

  // Rule 10: fixed fields set by the backend.
  return {
    id: input.id ?? crypto.randomUUID(),
    request,
    status,
    dataOrigin: "ai-generated",
    summary,
    competitors,
    missingData: missingData.slice(0, MAX_MISSING_ITEMS + MAX_COMPETITORS * 2),
    generatedAt: (input.now ?? new Date()).toISOString(),
    ...(input.meta ? { meta: input.meta } : {}),
  };
}
