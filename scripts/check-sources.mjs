// Checks for source-kind labels and citation export (pure functions, no network).
// Run: node scripts/check-sources.mjs
import { register } from "node:module";

register("./ts-hooks.mjs", import.meta.url);

const { classifySource, CAUTION_KINDS, sourceKindLabel } = await import("../lib/research/source-kind.ts");
const { formatCitations } = await import("../lib/research/citations.ts");

let failed = 0;
function check(name, fn) {
  try {
    fn();
    console.log(`PASS  ${name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL  ${name}\n      ${err.message}`);
  }
}
function assert(c, m) {
  if (!c) throw new Error(m);
}
const kind = (url, title = "") => classifySource({ url, title });

check("kinds: the sources from the real Rivalfolio run are classified sensibly", () => {
  assert(kind("https://www.cbinsights.com/company/speak-ai", "Speak Ai - Products, Competitors") === "directory", "cbinsights → directory");
  assert(kind("https://rocket.new/", "AI Startup Research Tool: Find & Analyze Startup Ideas Fast") === "website", "product site → website");
  assert(kind("https://simular.ai/blog/best-ai-market-research-tools", "9 Best AI Market Research Tools in 2026 (Tested & Ranked)") === "listicle", "listicle by title");
  assert(kind("https://www.oecd.org/en/publications/x", "The impact of AI adoption on market dynamics") === "official", "oecd → official");
  assert(kind("https://www.justice.gov/atr/report", "generative artificial intelligence: the competitive landscape") === "official", "justice.gov → official");
  assert(kind("https://www.nexusexpertresearch.co/ai-market-research-tools", "AI Market Research Tools: Market Size") === "website", "unknown research firm → website");
});

check("kinds: forum, news, report, blog platform, vendor blog, edu", () => {
  assert(kind("https://www.reddit.com/r/startups/comments/abc", "Anyone tried this?") === "forum", "reddit");
  assert(kind("https://techcrunch.com/2026/01/01/funding", "Startup raises $5M") === "news", "techcrunch");
  assert(kind("https://www.mordorintelligence.com/industry-reports/ci", "Competitive Intelligence Tools Market") === "market-report", "report site");
  assert(kind("https://medium.com/@someone/my-take", "My take") === "blog", "medium");
  assert(kind("https://acme.com/blog/how-we-validate-ideas", "How we validate ideas") === "vendor-blog", "company /blog/ path");
  assert(kind("https://cs.stanford.edu/research", "Research") === "official", ".edu");
  assert(kind("https://www.ox.ac.uk/news", "x") === "official", ".ac.uk");
});

check("kinds: listicle wins over a plain site, but official wins over a title that looks like a list", () => {
  assert(kind("https://acme.com/", "Top 10 alternatives to X") === "listicle", "title decides for ordinary sites");
  assert(kind("https://www.europa.eu/x", "Best practices: top tools compared") === "official", "official is checked first");
  assert(kind("https://acme.com/pricing", "Pricing") === "website", "pricing page is an ordinary website");
});

check("kinds: bad input never throws; caution set and labels", () => {
  assert(kind("not a url", "x") === "website", "invalid URL");
  assert(CAUTION_KINDS.has("listicle") && CAUTION_KINDS.has("vendor-blog") && !CAUTION_KINDS.has("official"), "caution kinds");
  assert(sourceKindLabel("listicle", "en") === "List / comparison article" && sourceKindLabel("official", "tr") === "Resmî / akademik", "labels");
});

const sources = [
  { title: "Zeta Report {2026}", url: "https://www.zeta.com/report" },
  { title: "Alpha: tools & more.", url: "https://alpha.io/a_b" },
];
const accessed = new Date("2026-11-20T12:00:00Z");

check("citations: APA (en/tr) is alphabetical, has the access date and the URL", () => {
  const en = formatCitations(sources, "apa", { accessed, lang: "en" }).split("\n\n");
  assert(en.length === 2 && en[0].startsWith("Alpha: tools & more. (n.d.). alpha.io. Retrieved November 20, 2026, from https://alpha.io/a_b"), `en: ${en[0]}`);
  assert(en[1].includes("zeta.com") && en[1].includes("https://www.zeta.com/report"), "second entry");
  const tr = formatCitations(sources, "apa", { accessed, lang: "tr" });
  assert(/\(t\.y\.\)/.test(tr) && /20 Kasım 2026 tarihinde/.test(tr) && /adresinden erişildi/.test(tr), `tr: ${tr.slice(0, 120)}`);
});

check("citations: BibTeX entries are valid-looking and braces in titles cannot break them", () => {
  const bib = formatCitations(sources, "bibtex", { accessed });
  assert(bib.includes("@misc{zetacom1,") && bib.includes("@misc{alphaio2,"), "keys from the host");
  assert(bib.includes("Accessed: 2026-11-20"), "access date");
  assert(bib.includes("title = {Zeta Report  2026 }") || bib.includes("title = {Zeta Report 2026}"), `braces removed: ${bib.split("\n")[1]}`);
  const opens = (bib.match(/\{/g) ?? []).length, closes = (bib.match(/\}/g) ?? []).length;
  assert(opens === closes, "balanced braces");
  assert(formatCitations([], "apa") === "" && formatCitations([], "bibtex") === "", "empty list → empty text");
});

console.log(failed === 0 ? "\nTüm kaynak kontrolleri geçti." : `\n${failed} kontrol başarısız.`);
process.exit(failed === 0 ? 0 : 1);
