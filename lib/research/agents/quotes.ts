import "server-only";

import type {
  Competitor,
  CompetitorResearchResult,
  GrantResearchResult,
  PatentResearchResult,
  MarketResearchResult,
  SourceLink,
} from "../types";
import { numbersIn } from "./analysis/normalize";

/**
 * "Where did this come from?" (Deep Analysis). For every finding and each of
 * its sources, picks the passage of that source's search result text (the
 * Tavily snippet the model read) that shares the most words with the finding.
 *
 * No model call and no web search: the quote is always a verbatim substring of
 * the source text, so it cannot be invented. When no passage shares enough
 * words with the finding, the source gets no quote (better none than a wrong one).
 * A quote under a figure (market size, revenue) must state that figure.
 */

/** url → search result text, collected while the agents searched. */
export type SnippetMap = ReadonlyMap<string, string>;

export const MAX_QUOTE_CHARS = 280;
const MIN_QUOTE_CHARS = 25;
/** Window size when a sentence is longer than MAX_QUOTE_CHARS. */
const WINDOW_WORDS = 40;
/** A passage must share at least this many words with the finding… */
const MIN_SHARED = 2;
/** …and at least this share of the finding's words. */
const MIN_SHARE = 0.2;

const STOPWORDS = new Set([
  // Turkish
  "için", "olan", "olarak", "daha", "gibi", "veya", "ancak", "kadar", "sonra", "önce", "bunu", "bunun",
  "şekilde", "üzerinde", "arasında", "değil", "ayrıca", "çok", "olduğu", "yapılan", "sahip", "tüm",
  // English
  "with", "that", "this", "from", "their", "have", "which", "about", "into", "more", "than", "they",
  "were", "been", "also", "such", "other", "most", "some", "only", "your", "will", "what", "when",
]);

/** Comparable word keys: lower-cased, prefix of 5 letters (Turkish suffixes), numbers as digits. */
function wordKeys(text: string): Set<string> {
  const keys = new Set<string>();
  const words = text.toLocaleLowerCase("tr-TR").match(/[\p{L}\p{N}]+(?:[.,]\d+)*/gu) ?? [];
  for (const word of words) {
    if (/\d/.test(word)) {
      const digits = word.replace(/[.,]/g, "");
      if (digits.length >= 2) keys.add(`#${digits}`);
      continue;
    }
    if (word.length < 4 || STOPWORDS.has(word)) continue;
    keys.add(word.slice(0, 5));
  }
  return keys;
}

interface Span {
  start: number;
  end: number;
}

/**
 * Sentence spans of `text` (split at . ! ? … and line breaks), trimmed. A dot
 * between digits ("4.5 milyon", "900.000 TL") does not end a sentence.
 */
function sentenceSpans(text: string): Span[] {
  const spans: Span[] = [];
  const re = /(?:[^.!?…\n]|(?<=\d)\.(?=\d))+(?:[.!?…]+|$)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m[0].length === 0) {
      re.lastIndex++;
      continue;
    }
    let start = m.index;
    let end = m.index + m[0].length;
    // Trim spaces, list markers and stray quotes at the edges.
    while (start < end && /[\s\-*•·"“”'|#>]/.test(text[start])) start++;
    while (end > start && /\s/.test(text[end - 1])) end--;
    if (end > start) spans.push({ start, end });
  }
  return spans;
}

/** Word windows of a long span: each window is still a verbatim substring. */
function windows(text: string, span: Span): Span[] {
  if (span.end - span.start <= MAX_QUOTE_CHARS) return [span];
  const words: Span[] = [];
  const re = /\S+/g;
  const part = text.slice(span.start, span.end);
  let m: RegExpExecArray | null;
  while ((m = re.exec(part)) !== null) {
    words.push({ start: span.start + m.index, end: span.start + m.index + m[0].length });
  }
  const out: Span[] = [];
  const step = Math.max(1, Math.floor(WINDOW_WORDS / 2));
  for (let i = 0; i < words.length; i += step) {
    const last = Math.min(words.length, i + WINDOW_WORDS) - 1;
    let end = words[last].end;
    // Keep under the length limit by dropping words at the end.
    let j = last;
    while (j > i && end - words[i].start > MAX_QUOTE_CHARS) end = words[--j].end;
    if (end - words[i].start <= MAX_QUOTE_CHARS) out.push({ start: words[i].start, end });
    if (last === words.length - 1) break;
  }
  return out;
}

/**
 * The passage of `snippet` that best supports `finding`, copied word for word;
 * null when no passage shares enough words with it. With `figure`, only a
 * passage that has every number of that figure counts: a sentence about another
 * figure of the same source would look like proof and be wrong. Pure.
 */
export function pickQuote(finding: string, snippet: string | undefined, figure = ""): string | null {
  if (!snippet) return null;
  const figureNumbers = numbersIn(figure);
  const wanted = wordKeys(finding);
  if (wanted.size === 0) return null;

  let best: { text: string; score: number } | null = null;
  for (const sentence of sentenceSpans(snippet)) {
    for (const span of windows(snippet, sentence)) {
      const text = snippet.slice(span.start, span.end);
      if (text.length < MIN_QUOTE_CHARS) continue;
      if (figureNumbers.length > 0) {
        const stated = new Set(numbersIn(text));
        if (!figureNumbers.every((n) => stated.has(n))) continue;
      }
      const have = wordKeys(text);
      let score = 0;
      for (const key of wanted) if (have.has(key)) score++;
      if (score < MIN_SHARED || score / wanted.size < MIN_SHARE) continue;
      // Ties go to the shorter passage (easier to read, less noise).
      if (!best || score > best.score || (score === best.score && text.length < best.text.length)) {
        best = { text, score };
      }
    }
  }
  return best ? best.text : null;
}

/** Copies of `sources` with a quote where one was found (never mutates the input). */
export function quoteSources(
  finding: string,
  sources: SourceLink[],
  snippets: SnippetMap,
  figure?: string,
): SourceLink[] {
  return sources.map((source) => {
    const quote = pickQuote(finding, snippets.get(source.url), figure);
    const { quote: _old, ...plain } = source; // eslint-disable-line @typescript-eslint/no-unused-vars
    return quote ? { ...plain, quote } : plain;
  });
}

function quoteCompetitor(c: Competitor, snippets: SnippetMap): Competitor {
  const about = `${c.name} ${c.description} ${c.mainFeatures.join(" ")} ${c.pricing?.details ?? ""}`;
  return {
    ...c,
    sources: quoteSources(about, c.sources, snippets),
    ...(c.revenue
      ? {
          revenue: {
            ...c.revenue,
            sources: quoteSources(
              `${c.name} ${c.revenue.value} ${c.revenue.year ?? ""}`,
              c.revenue.sources,
              snippets,
              c.revenue.value,
            ),
          },
        }
      : {}),
  };
}

/** Adds quotes to the competitor part (competitors, revenue, gaps). */
export function quoteCompetitorPart(result: CompetitorResearchResult, snippets: SnippetMap): CompetitorResearchResult {
  return {
    ...result,
    competitors: result.competitors.map((c) => quoteCompetitor(c, snippets)),
    ...(result.gaps
      ? { gaps: result.gaps.map((f) => ({ ...f, sources: quoteSources(f.text, f.sources, snippets) })) }
      : {}),
  };
}

export function quoteMarket(market: MarketResearchResult, snippets: SnippetMap): MarketResearchResult {
  const list = <T extends { text: string; sources: SourceLink[] }>(items: T[] | undefined): T[] | undefined =>
    items?.map((f) => ({ ...f, sources: quoteSources(f.text, f.sources, snippets) }));
  return {
    ...market,
    segments: market.segments.map((s) => ({
      ...s,
      sources: quoteSources(`${s.name} ${s.description}`, s.sources, snippets),
    })),
    needs: list(market.needs) ?? [],
    trends: list(market.trends) ?? [],
    opportunities: list(market.opportunities) ?? [],
    barriers: list(market.barriers) ?? [],
    ...(market.risks ? { risks: list(market.risks) } : {}),
    marketSize: market.marketSize.map((m) => ({
      ...m,
      sources: quoteSources(`${m.value} ${m.scope} ${m.period} ${m.growth ?? ""}`, m.sources, snippets, m.value),
    })),
  };
}

export function quoteGrant(grant: GrantResearchResult, snippets: SnippetMap): GrantResearchResult {
  return {
    ...grant,
    programs: grant.programs.map((p) => ({
      ...p,
      sources: quoteSources(
        `${p.name} ${p.provider} ${p.amount ?? ""} ${p.deadline ?? ""} ${p.eligibility} ${p.fit}`,
        p.sources,
        snippets,
      ),
    })),
  };
}

export function quotePatent(patent: PatentResearchResult, snippets: SnippetMap): PatentResearchResult {
  return {
    ...patent,
    patents: patent.patents.map((p) => ({
      ...p,
      sources: quoteSources(`${p.title} ${p.owner ?? ""} ${p.about} ${p.similarity}`, p.sources, snippets),
    })),
  };
}

/** Adds quotes to every part of a finished report. Pure. */
export function addQuotes(result: CompetitorResearchResult, snippets: SnippetMap): CompetitorResearchResult {
  if (snippets.size === 0) return result;
  const out = quoteCompetitorPart(result, snippets);
  return {
    ...out,
    ...(result.market ? { market: quoteMarket(result.market, snippets) } : {}),
    ...(result.grant ? { grant: quoteGrant(result.grant, snippets) } : {}),
    ...(result.patent ? { patent: quotePatent(result.patent, snippets) } : {}),
  };
}

/** Number of sources in the report that got a quote (for the log). */
export function countQuotes(result: CompetitorResearchResult): number {
  let n = 0;
  JSON.stringify(result, (key, value) => {
    if (key === "quote" && typeof value === "string") n++;
    return value;
  });
  return n;
}
