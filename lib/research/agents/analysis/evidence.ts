import "server-only";

import type { AnalysisInput, CompetitorResearchResult, MarketFinding, SourceLink } from "../../types";
import { PATENT_STATUS } from "../../patent";
import { cleanText } from "../shared";

/**
 * Evidence for the SWOT step: the report's own findings that HAVE a source,
 * numbered E1..En. The model may only build SWOT items on these ids, and each
 * item inherits the sources of the findings it cites. Findings without a
 * source never reach the model, so they can never become a SWOT item.
 */
export interface Evidence {
  id: string;
  /** Which part of the report it comes from. */
  part: AnalysisInput;
  /** One line for the prompt, e.g. "Trend: …". */
  text: string;
  /** The finding as the report shows it (no English label): shown to users. */
  display: string;
  sources: SourceLink[];
}

/**
 * Upper limits (they keep the prompt small: one cheap model call). Patents (at
 * most 5) come on top, so a long report never pushes them out.
 */
export const MAX_EVIDENCE = 40;
const MAX_PATENT_TITLE = 100;
const MAX_COMPETITORS = 8;
const MAX_TEXT = 300;

function uniqueSources(...lists: (SourceLink[] | undefined)[]): SourceLink[] {
  const seen = new Set<string>();
  const out: SourceLink[] = [];
  for (const list of lists) {
    for (const source of list ?? []) {
      if (seen.has(source.url)) continue;
      seen.add(source.url);
      out.push(source);
    }
  }
  return out;
}

/** Builds the numbered evidence list. Pure. */
export function buildEvidence(result: CompetitorResearchResult): Evidence[] {
  const items: Omit<Evidence, "id">[] = [];
  const add = (part: AnalysisInput, text: string, sources: SourceLink[], display: string) => {
    const clean = cleanText(text, MAX_TEXT);
    if (clean && sources.length > 0) {
      // Quotes belong to the finding they were picked for, not to SWOT items or questions.
      const plain = sources.map(({ title, url }) => ({ title, url }));
      items.push({ part, text: clean, display: cleanText(display, MAX_TEXT) || clean, sources: plain });
    }
  };
  const findings = (part: AnalysisInput, label: string, list: MarketFinding[] | undefined) => {
    for (const finding of list ?? []) add(part, `${label}: ${finding.text}`, finding.sources, finding.text);
  };

  // Competitors (the competitor part counts only when that agent delivered).
  for (const c of result.competitors.slice(0, MAX_COMPETITORS)) {
    // A competitor whose sources do not name it is weak evidence: left out.
    if (c.sourceMismatch) continue;
    const pricing = c.pricing?.details ? ` Pricing: ${c.pricing.details}.` : "";
    const revenue = c.revenue
      ? ` Revenue (${c.revenue.kind}): ${c.revenue.value}${c.revenue.year ? `, ${c.revenue.year}` : ""}.`
      : "";
    const features = c.mainFeatures.length > 0 ? ` Features: ${c.mainFeatures.slice(0, 3).join("; ")}.` : "";
    add("competitor", `Competitor ${c.name}: ${c.description}${features}${pricing}${revenue}`, uniqueSources(c.sources, c.revenue?.sources), `${c.name}: ${c.description}`);
  }
  findings("competitor", "Competitor weakness", result.gaps);

  const m = result.market;
  if (m) {
    for (const s of m.segments) add("market", `Customer segment: ${s.name}: ${s.description}`, s.sources, `${s.name}: ${s.description}`);
    findings("market", "Customer need", m.needs);
    findings("market", "Trend", m.trends);
    findings("market", "Market opportunity", m.opportunities);
    findings("market", "Barrier to entry", m.barriers);
    findings("market", "Risk", m.risks);
    for (const size of m.marketSize) {
      add(
        "market",
        `Market size: ${size.value} (${size.scope}, ${size.period})${size.growth ? `, growth ${size.growth}` : ""}`,
        size.sources,
        `${size.value} (${size.scope}, ${size.period})`,
      );
    }
  }

  const g = result.grant;
  if (g) {
    for (const p of g.programs) {
      const details = [p.amount, p.deadline ? `deadline ${p.deadline}` : null].filter(Boolean).join(", ");
      add(
        "grant",
        `Support program: ${p.name} (${p.provider})${details ? `, ${details}` : ""}${
          p.possiblyClosed ? " [deadline may have passed]" : ""
        }. ${p.fit}`,
        p.sources,
        `${p.name} (${p.provider})`,
      );
    }
  }

  const kept = items.splice(0).slice(0, MAX_EVIDENCE);
  for (const p of result.patent?.patents ?? []) {
    const title = cleanText(p.title, MAX_PATENT_TITLE);
    add(
      "patent",
      `Similar patent [${PATENT_STATUS[p.status].en}${p.date ? `, ${p.date}` : ""}]: ${title} (${p.number}). ${p.about} ${p.similarity}`,
      p.sources,
      `${title} (${p.number})`,
    );
  }
  return [...kept, ...items].map((item, i) => ({ id: `E${i + 1}`, ...item }));
}

/** Findings about the market itself. Patents alone are never enough for a SWOT or a verdict. */
export const marketFindings = (evidence: Evidence[]): Evidence[] => evidence.filter((e) => e.part !== "patent");

/** Report parts that gave at least one piece of evidence. */
export function evidenceParts(evidence: Evidence[]): AnalysisInput[] {
  return (["competitor", "market", "grant", "patent"] as const).filter((part) => evidence.some((e) => e.part === part));
}
