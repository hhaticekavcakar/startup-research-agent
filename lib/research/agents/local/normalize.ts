import "server-only";

import type { GroundedSource } from "../../../ai/types";
import { pick, type Language } from "../../../i18n";
import type { LocalBusinessRequest, LocalBusinessResult, LocalFinding, LocalMatrixFinding, LocalSwot } from "../../local-business";
import { toLevel } from "../analysis/normalize";
import { ResearchError } from "../../server/errors";
import type { SourceLink } from "../../types";
import { addMissing, cleanText, isRecord, sourcesMentionName } from "../shared";

export const LIMITS = { rivals: 8, steps: 5, supports: 4, findings: 4, knownFor: 3 } as const;

/** Numbers of 2+ digits in a text, without thousand separators ("1.600 TL" → "1600"). */
export function numbersIn(text: string): string[] {
  return (text.match(/\d[\d.,]*\d|\d{2,}/g) ?? []).map((n) => n.replace(/[.,]/g, "")).filter((n) => n.length >= 2);
}

/**
 * A price is kept only when every number in it appears in the search excerpts
 * of the sources it cites (a cheap guard against made-up prices). Sources
 * without an excerpt cannot confirm anything.
 */
export function priceBacked(price: string, sources: GroundedSource[]): boolean {
  const numbers = numbersIn(price);
  if (numbers.length === 0) return true; // e.g. "₺ (low price level)"
  const haystack = sources.map((s) => (s.snippet ?? "").replace(/[.,]/g, "")).join(" ");
  return numbers.every((n) => haystack.includes(n));
}

/** Collects cited sources into one numbered list and returns 1-based refs. */
class SourceIndex {
  readonly list: SourceLink[] = [];
  private readonly byUrl = new Map<string, number>();
  private readonly byId: Map<string, GroundedSource>;
  constructor(byId: Map<string, GroundedSource>) {
    this.byId = byId;
  }

  /** Real sources behind the ids (unknown ids are dropped). */
  resolve(ids: unknown): GroundedSource[] {
    if (!Array.isArray(ids)) return [];
    const out: GroundedSource[] = [];
    for (const id of ids) {
      const source = typeof id === "string" ? this.byId.get(id.trim().toUpperCase()) : undefined;
      if (source && !out.includes(source)) out.push(source);
    }
    return out;
  }

  refs(sources: GroundedSource[]): number[] {
    return sources.map((s) => {
      let n = this.byUrl.get(s.url);
      if (!n) {
        this.list.push({ title: s.title, url: s.url });
        n = this.list.length;
        this.byUrl.set(s.url, n);
      }
      return n;
    });
  }
}

const text = (v: unknown, max = 300) => cleanText(v, max);
const orNull = (v: unknown, max = 120) => (typeof v === "string" && text(v, max) && !/^(null|yok|bulunamad[ıi]|not found|n\/a)$/i.test(text(v, max)) ? text(v, max) : null);

/**
 * Turns the model's JSON into a LocalBusinessResult. Every kept item has at
 * least one real source; rivals must be named in their sources; a price whose
 * numbers are not in the source excerpts is dropped and reported as missing.
 */
export function normalizeLocalResult(input: {
  raw: unknown;
  sources: GroundedSource[];
  request: LocalBusinessRequest;
  now?: Date;
}): Omit<LocalBusinessResult, "meta"> {
  const { raw, sources, request } = input;
  const lang: Language = request.language ?? "tr";
  if (!isRecord(raw)) throw new ResearchError("INVALID_AI_RESPONSE", { logNote: "local: not an object" });

  const index = new SourceIndex(new Map(sources.map((s) => [s.id.toUpperCase(), s])));
  const missingData: string[] = [];
  for (const m of Array.isArray(raw.missingData) ? raw.missingData : []) {
    const t = text(m, 200);
    if (t) addMissing(missingData, t);
  }
  const list = (v: unknown, max: number) => (Array.isArray(v) ? v.filter(isRecord).slice(0, max) : []);
  const seen = new Set<string>();
  const fresh = (key: string) => {
    const k = key.toLocaleLowerCase("tr-TR");
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  };

  const rivals = list(raw.rivals, LIMITS.rivals).flatMap((r) => {
    const name = text(r.name, 80);
    const cited = index.resolve(r.sourceIds);
    // A rival must have a source that actually names it.
    if (!name || cited.length === 0 || !sourcesMentionName(name, cited) || !fresh(`rival:${name}`)) return [];
    let price = orNull(r.price);
    if (price && !priceBacked(price, cited)) {
      addMissing(missingData, pick(lang, `${name} için fiyat kaynakta doğrulanamadı`, `The price of ${name} could not be confirmed in its source`));
      price = null;
    }
    const knownFor = (Array.isArray(r.knownFor) ? r.knownFor : []).map((k) => text(k, 160)).filter(Boolean).slice(0, LIMITS.knownFor);
    return [{ name, place: text(r.place, 120), knownFor, price, refs: index.refs(cited) }];
  });

  const steps = list(raw.steps, LIMITS.steps).flatMap((s) => {
    const cited = index.resolve(s.sourceIds);
    const title = text(s.title, 120);
    if (!title || cited.length === 0 || !fresh(`step:${title}`)) return [];
    return [{ title, text: text(s.text, 300), refs: index.refs(cited) }];
  });

  const supports = list(raw.supports, LIMITS.supports).flatMap((s) => {
    const cited = index.resolve(s.sourceIds);
    const name = text(s.name, 140);
    if (!name || cited.length === 0 || !fresh(`support:${name}`)) return [];
    return [
      {
        name,
        provider: text(s.provider, 120),
        kind: text(s.kind, 40) || pick(lang, "Destek", "Support"),
        amount: orNull(s.amount),
        deadline: orNull(s.deadline, 80),
        who: text(s.who, 300),
        fit: text(s.fit, 300),
        refs: index.refs(cited),
      },
    ];
  });

  const findings = (v: unknown): LocalFinding[] =>
    list(v, LIMITS.findings).flatMap((f) => {
      const cited = index.resolve(f.sourceIds);
      const t = text(f.text, 300);
      if (!t || cited.length === 0 || !fresh(`finding:${t}`)) return [];
      return [{ text: t, refs: index.refs(cited) }];
    });
  const market = findings(raw.market);
  const risks = findings(raw.risks);
  const swot = normalizeSwot(raw.swot, index);

  if (rivals.length === 0) addMissing(missingData, pick(lang, "Bu yerde kaynaklı bir rakip bulunamadı", "No sourced competitor was found in this place"));
  if (supports.length === 0) addMissing(missingData, pick(lang, "Kaynaklı bir destek programı bulunamadı", "No sourced support program was found"));

  return {
    id: crypto.randomUUID(),
    request,
    dataOrigin: "ai-generated",
    summary: text(raw.summary, 600),
    rivals,
    steps,
    supports,
    market,
    risks,
    missingData,
    ...(swot ? { swot } : {}),
    sources: index.list,
    generatedAt: (input.now ?? new Date()).toISOString(),
  };
}

/**
 * SWOT items follow the same source rules, and a number in an item must be
 * in its sources' excerpts. Opportunities and threats need valid scores.
 * Fewer than 2 items in total → no SWOT (too thin to be useful).
 */
function normalizeSwot(value: unknown, index: SourceIndex): LocalSwot | undefined {
  if (!isRecord(value)) return undefined;
  const seen = new Set<string>();
  const item = (raw: Record<string, unknown>): LocalFinding | null => {
    const t = text(raw.text, 300);
    const cited = index.resolve(raw.sourceIds);
    const key = t.toLocaleLowerCase("tr-TR");
    if (!t || cited.length === 0 || seen.has(key) || !priceBacked(t, cited)) return null;
    seen.add(key);
    return { text: t, refs: index.refs(cited) };
  };
  const plain = (v: unknown) =>
    (Array.isArray(v) ? v.filter(isRecord).slice(0, LIMITS.findings) : []).flatMap((r) => item(r) ?? []);
  const scored = (v: unknown): LocalMatrixFinding[] =>
    (Array.isArray(v) ? v.filter(isRecord).slice(0, LIMITS.findings) : []).flatMap((r) => {
      const impact = toLevel(r.impact);
      const likelihood = toLevel(r.likelihood);
      if (!impact || !likelihood) return [];
      const base = item(r);
      return base ? [{ ...base, impact, likelihood, reason: text(r.reason, 200) }] : [];
    });
  const swot: LocalSwot = {
    summary: text(value.summary, 400),
    strengths: plain(value.strengths),
    weaknesses: plain(value.weaknesses),
    opportunities: scored(value.opportunities),
    threats: scored(value.threats),
  };
  const total = swot.strengths.length + swot.weaknesses.length + swot.opportunities.length + swot.threats.length;
  return total >= 2 ? swot : undefined;
}
