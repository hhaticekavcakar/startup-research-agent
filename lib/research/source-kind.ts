import type { Language } from "../i18n";

/**
 * What kind of page a source is, guessed from its address and title only
 * (no model call, no network). It tells the reader how much weight a source
 * deserves: a company's own blog or a "best 10 tools" list is marketing, a
 * government or university page is not. A guess, never a verdict.
 */
export type SourceKind =
  | "official"
  | "news"
  | "directory"
  | "forum"
  | "blog"
  | "listicle"
  | "vendor-blog"
  | "market-report"
  | "website";

/** Kinds a reader should treat with extra care (opinion, marketing, user posts). */
export const CAUTION_KINDS: ReadonlySet<SourceKind> = new Set([
  "listicle",
  "vendor-blog",
  "blog",
  "forum",
]);

export const SOURCE_KIND_LABELS: Record<SourceKind, { tr: string; en: string }> = {
  official: { tr: "Resmî / akademik", en: "Official / academic" },
  news: { tr: "Haber", en: "News" },
  directory: { tr: "Dizin / inceleme sitesi", en: "Directory / review site" },
  forum: { tr: "Forum / topluluk", en: "Forum / community" },
  blog: { tr: "Kişisel blog / yazı", en: "Personal blog / post" },
  listicle: { tr: "Liste / karşılaştırma yazısı", en: "List / comparison article" },
  "vendor-blog": { tr: "Şirket blogu (pazarlama)", en: "Company blog (marketing)" },
  "market-report": { tr: "Pazar raporu sitesi", en: "Market report site" },
  website: { tr: "Web sitesi", en: "Website" },
};

export function sourceKindLabel(kind: SourceKind, lang: Language): string {
  return SOURCE_KIND_LABELS[kind][lang === "en" ? "en" : "tr"];
}

const matches = (host: string, domains: string[]) =>
  domains.some((d) => host === d || host.endsWith(`.${d}`));

const OFFICIAL_DOMAINS = ["oecd.org", "europa.eu", "worldbank.org", "un.org", "imf.org", "wipo.int", "tuik.gov.tr", "nih.gov"];
const NEWS_DOMAINS = [
  "reuters.com", "bloomberg.com", "techcrunch.com", "forbes.com", "wsj.com", "ft.com", "bbc.com",
  "bbc.co.uk", "cnbc.com", "theverge.com", "wired.com", "venturebeat.com", "businessinsider.com",
  "economist.com", "hurriyet.com.tr", "dunya.com", "webrazzi.com", "shiftdelete.net",
];
const DIRECTORY_DOMAINS = [
  "g2.com", "capterra.com", "producthunt.com", "crunchbase.com", "cbinsights.com", "trustpilot.com",
  "alternativeto.net", "getapp.com", "appsumo.com", "theresanaiforthat.com", "softwareadvice.com",
  "trustradius.com", "betalist.com", "pitchbook.com", "tracxn.com", "futurepedia.io",
];
const FORUM_DOMAINS = ["reddit.com", "quora.com", "news.ycombinator.com", "stackexchange.com", "stackoverflow.com"];
const BLOG_PLATFORMS = ["medium.com", "substack.com", "dev.to", "hackmd.io", "indiehackers.com", "hashnode.dev", "wordpress.com", "blogspot.com"];
const REPORT_DOMAINS = [
  "statista.com", "grandviewresearch.com", "mordorintelligence.com", "fortunebusinessinsights.com",
  "marketsandmarkets.com", "verifiedmarketresearch.com", "giiresearch.com", "kenresearch.com",
  "marketresearchfuture.com", "precedenceresearch.com", "astuteanalytica.com", "snsinsider.com",
  "researchandmarkets.com", "marketresearch.com", "technavio.com", "imarcgroup.com", "alliedmarketresearch.com",
];

const LISTICLE_TITLE =
  /\b(?:best|top|leading)\b[^.]{0,20}\b(?:\d+|tools?|apps?|software|platforms?|alternatives)\b|\b\d+\s+(?:best|top)\b|\balternatives\b|\b(?:vs\.?|versus|compared|ranked|comparison)\b|\ben iyi\b|\bkarşılaştırma\b/i;

/** Guesses the kind of a source page from its URL and title. */
export function classifySource(source: { url: string; title?: string }): SourceKind {
  let host = "";
  let path = "";
  try {
    const parsed = new URL(source.url);
    host = parsed.hostname.toLowerCase().replace(/^www\./, "");
    path = parsed.pathname.toLowerCase();
  } catch {
    return "website";
  }
  const title = source.title ?? "";

  if (/\.(gov|edu)(\.[a-z]{2})?$/.test(host) || /\.ac\.[a-z]{2}$/.test(host) || matches(host, OFFICIAL_DOMAINS)) {
    return "official";
  }
  if (matches(host, FORUM_DOMAINS)) return "forum";
  if (matches(host, DIRECTORY_DOMAINS)) return "directory";
  if (matches(host, REPORT_DOMAINS)) return "market-report";
  if (matches(host, NEWS_DOMAINS)) return "news";
  if (LISTICLE_TITLE.test(title)) return "listicle";
  if (matches(host, BLOG_PLATFORMS)) return "blog";
  if (/(^|\/)(blog|blogs|articles?|resources|learn|insights|guides?|news)(\/|$)/.test(path)) {
    return "vendor-blog";
  }
  return "website";
}
