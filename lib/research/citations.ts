import { localeFor, type Language } from "../i18n";

export type CitationFormat = "apa" | "bibtex";

export interface CitableSource {
  title: string;
  url: string;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

const trimDot = (text: string) => text.replace(/[.\s]+$/, "");

/** APA 7 style for a web page without author or date: "Title. (n.d.). Site. Retrieved …". */
function apa(source: CitableSource, accessed: Date, lang: Language): string {
  const date = accessed.toLocaleDateString(localeFor(lang), {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  const title = trimDot(source.title) || hostOf(source.url);
  return lang === "en"
    ? `${title}. (n.d.). ${hostOf(source.url)}. Retrieved ${date}, from ${source.url}`
    : `${title}. (t.y.). ${hostOf(source.url)}. ${date} tarihinde ${source.url} adresinden erişildi`;
}

/** BibTeX braces and backslashes in a field value would break the entry. */
const bibEscape = (text: string) => text.replace(/[\\{}]/g, " ").replace(/\s+/g, " ").trim();

function bibKey(source: CitableSource, index: number): string {
  const host = hostOf(source.url).replace(/[^a-z0-9]+/gi, "").toLowerCase() || "source";
  return `${host}${index + 1}`;
}

function bibtex(source: CitableSource, index: number, accessed: Date): string {
  const iso = accessed.toISOString().slice(0, 10);
  return [
    `@misc{${bibKey(source, index)},`,
    `  title = {${bibEscape(source.title) || hostOf(source.url)}},`,
    `  howpublished = {\\url{${source.url.replace(/[{}\\]/g, "")}}},`,
    `  note = {Accessed: ${iso}}`,
    `}`,
  ].join("\n");
}

/** All sources as one copy-paste text in the chosen format. Pure, no I/O. */
export function formatCitations(
  sources: CitableSource[],
  format: CitationFormat,
  options: { accessed?: Date; lang?: Language } = {},
): string {
  const accessed = options.accessed ?? new Date();
  const lang = options.lang ?? "tr";
  if (format === "bibtex") {
    return sources.map((source, index) => bibtex(source, index, accessed)).join("\n\n");
  }
  // APA reference lists are alphabetical by the first element (the title here).
  return [...sources]
    .sort((a, b) => a.title.localeCompare(b.title, localeFor(lang)))
    .map((source) => apa(source, accessed, lang))
    .join("\n\n");
}
