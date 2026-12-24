// Checks the browser PDF report HTML (pure function, no network, no credits).
// Run: node scripts/check-print-report.mjs
import { register } from "node:module";

register("./ts-hooks.mjs", import.meta.url);

const { buildReportHtml } = await import("../lib/research/print-report.ts");
const { mockProvider } = await import("../lib/research/providers/mock-provider.ts");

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

async function demo(language, idea) {
  const request = { idea, targetMarket: "turkiye", analysisType: "competitors", language };
  const base = await mockProvider.runCompetitorResearch(request);
  return {
    ...base,
    request, // the sample has its own idea; this check needs the given one
    market: await mockProvider.runMarketResearch(request),
    grant: await mockProvider.runGrantResearch(request),
  };
}

const tr = await demo("tr", "Üniversite öğrencileri için ğüşıöç <script>alert(1)</script> kahve aboneliği");
const en = await demo("en", "Coffee subscription for students");
const htmlTr = buildReportHtml(tr, "tr");
const htmlEn = buildReportHtml(en, "en");

check("TR: UTF-8 meta and Turkish characters kept", () => {
  assert(/<meta charset="utf-8">/i.test(htmlTr), "no utf-8 meta");
  assert(htmlTr.includes("ğüşıöç"), "Turkish characters lost");
});
check("TR: idea is escaped (no script tag)", () => {
  assert(!htmlTr.includes("<script>alert"), "script tag not escaped");
});
check("TR: disclaimer", () => {
  assert(
    htmlTr.includes("Bu sonuçlar yapay zekâ ve web araması ile üretilmiştir; karar vermeden önce kaynakları kontrol edin."),
    "TR disclaimer missing",
  );
});
check("TR/EN: competitors, market, grants and sources present", () => {
  for (const [html, r] of [[htmlTr, tr], [htmlEn, en]]) {
    for (const c of r.competitors) assert(html.includes(c.name.replace(/&/g, "&amp;")), `competitor ${c.name} missing`);
    assert(/https?:\/\//.test(html), "no full URLs");
    assert(/<ol/.test(html), "no numbered source list");
  }
});
check("Light print styles", () => {
  assert(/background:\s*#fff/i.test(htmlTr) || /background:\s*white/i.test(htmlTr), "no white background");
});
check("Market label, not the raw value", () => {
  assert(htmlTr.includes("Türkiye") && !htmlTr.includes("Pazar: turkiye"), "market label missing");
});
check("Long result builds", () => {
  const long = { ...tr, competitors: Array.from({ length: 30 }, (_, i) => ({ ...tr.competitors[i % tr.competitors.length], name: `Rakip ${i}` })) };
  const html = buildReportHtml(long, "tr");
  assert(html.includes("Rakip 29"), "long list cut");
});

check("User notes go into the PDF, escaped; nothing without notes", () => {
  const withNotes = buildReportHtml(tr, "tr", "Bitki kliniği ile konuş <b>x</b>\nKOSGEB");
  assert(withNotes.includes("Notlarım"), "notes heading missing");
  assert(withNotes.includes("&lt;b&gt;x&lt;/b&gt;"), "notes not escaped");
  assert(!buildReportHtml(tr, "tr", "   ").includes("Notlarım"), "empty notes should add nothing");
  assert(buildReportHtml(en, "en", "hi").includes("My notes"), "English heading missing");
});

check("Colours print even with background graphics off; page numbers in the footer", () => {
  assert(htmlTr.includes("print-color-adjust: exact"), "backgrounds may be left out");
  assert(htmlTr.includes("counter(page)"), "no page numbers");
});
check("Contents list matches the numbered sections", () => {
  for (const html of [htmlTr, htmlEn]) {
    const toc = [...html.matchAll(/<li><a href="#(s\d+)">([^<]*)<\/a>/g)].map((x) => `${x[1]} ${x[2]}`);
    const found = [...html.matchAll(/<section id="(s\d+)"><h2><span class="no">\d+<\/span> ([^<]*)</g)].map((x) => `${x[1]} ${x[2]}`);
    assert(toc.length > 3 && toc.join("|") === found.join("|"), `${toc.join("|")} != ${found.join("|")}`);
  }
});
check("Only web addresses become links", () => {
  const bad = structuredClone(tr);
  bad.competitors[0].sources = [{ title: "x", url: "javascript:alert(1)" }];
  const html = buildReportHtml(bad, "tr");
  assert(html.includes("javascript:alert(1)") && !/href="javascript:/i.test(html), "unsafe link");
  assert(/<a href="https:\/\//.test(htmlTr), "sources are not clickable");
});

console.log(failed ? `\n${failed} check(s) failed` : "\nAll print-report checks passed");
process.exit(failed ? 1 : 0);
