// Offline checks for (1) English search terms for Turkish ideas and (2) the
// translation of a finished result into the other language. A fake model is
// used: no Gemini call, no Tavily call, no API key, no quota.
//
//   node scripts/check-translate.mjs

import { register } from "node:module";

register("./ts-hooks.mjs", import.meta.url);

const { needsEnglishTerms, normalizeSearchTerms } = await import("../lib/research/agents/search-terms.ts");
const { buildSearchQueries } = await import("../lib/research/agents/competitor/prompts.ts");
const { buildMarketSearchQueries } = await import("../lib/research/agents/market/prompts.ts");
const { numberSignature, acceptTranslation, translateResult, translatableSize } = await import(
  "../lib/research/translate.ts"
);
const { aiDisclaimer, noSourcesMessage } = await import("../lib/research/agents/shared.ts");
const { errorMessage } = await import("../lib/research/server/errors.ts");

let failed = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`PASS  ${name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL  ${name}\n      ${err.message}`);
  }
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

// --- English search terms ----------------------------------------------------

await check("Turkish ideas need English terms, English ideas do not", () => {
  assert(needsEnglishTerms("Yapay zekâ ile yüzme öğreten uygulama"), "Turkish letters");
  assert(needsEnglishTerms("yapay zeka ile yuzme ogrenme programi"), "Turkish without letters");
  assert(!needsEnglishTerms("A focus timer app with pomodoro and task tracking"), "English idea");
  assert(!needsEnglishTerms("AI app for detecting plant diseases from photos"), "English idea 2");
});

await check("search terms are cleaned (no links, quotes; null when unusable)", () => {
  assert(normalizeSearchTerms({ terms: ' "AI swim coach app" https://x.com ' }) === "AI swim coach app", "cleaned");
  assert(normalizeSearchTerms({ terms: "a b c", patentTerms: "stroke analysis from video" }, "patentTerms") === "stroke analysis from video", "patent phrase");
  assert(normalizeSearchTerms({ terms: "" }) === null && normalizeSearchTerms(null) === null, "unusable → null");
});

await check("competitor queries: English query uses the terms; Turkish query keeps the idea", () => {
  const q = buildSearchQueries("yüzme öğreten yapay zekâ", "Türkiye", false, "tr", "AI swimming coach app");
  assert(q.length === 2, "still 2 queries (2 Tavily credits)");
  assert(q[0].startsWith("yüzme öğreten yapay zekâ"), "Turkish query: idea text");
  assert(q[1] === "AI swimming coach app competitors alternatives pricing", "English query: terms");
  const en = buildSearchQueries("yüzme öğreten yapay zekâ", "Turkey", true, "en", "AI swimming coach app");
  assert(en.every((s) => s.startsWith("AI swimming coach app")), "English interface: both use the terms");
  const none = buildSearchQueries("focus timer app", "Turkey", true, "en", null);
  assert(none[1] === "focus timer app competitors alternatives pricing", "no terms → idea text");
});

await check("market queries: English queries use the terms, still 2 queries", () => {
  const tr = buildMarketSearchQueries("yüzme öğreten yapay zekâ", "turkiye", "tr", "AI swimming coach app");
  assert(tr.length === 2 && tr[0].startsWith("yüzme") && tr[1].startsWith("AI swimming coach app"), "turkiye");
  const g = buildMarketSearchQueries("yüzme öğreten yapay zekâ", "global", "tr", "AI swimming coach app");
  assert(g.length === 2 && g.every((s) => s.startsWith("AI swimming coach app")), "global");
});

// --- Result translation ------------------------------------------------------

await check("number signature ignores separators and order", () => {
  assert(numberSignature("2,1 milyar USD, %12 (2024)") === numberSignature("USD 2.1 billion, 12% (2024)"), "same numbers");
  assert(numberSignature("410 milyon") !== numberSignature("4.1 billion"), "different digits"); // 410 vs 41
});

await check("a translation that changes a number is refused", () => {
  assert(acceptTranslation("2,1 milyar USD", "2.1 billion USD") === "2.1 billion USD", "same figure accepted");
  assert(acceptTranslation("2,1 milyar USD", "2,100 million USD") === "2,1 milyar USD", "changed figure → original");
  assert(acceptTranslation("Ücretsiz", "") === "Ücretsiz", "empty → original");
});

function sampleResult() {
  const src = [{ title: "Kaynak başlığı", url: "https://example.com/a" }];
  return {
    id: "r1",
    request: { idea: "focus timer", targetMarket: "global", analysisType: "quick", language: "tr" },
    status: "completed",
    dataOrigin: "ai-generated",
    summary: `Üç rakip bulundu. ${aiDisclaimer("tr")}`,
    competitors: [
      {
        id: "c1",
        name: "Focus To-Do",
        description: "Pomodoro zamanlayıcı ve görev takibi",
        mainFeatures: ["Pomodoro zamanlayıcı", "Görev listesi"],
        pricing: { model: "freemium", details: "Aylık 2,99 USD" },
        sources: src,
        verification: "unverified",
      },
    ],
    gaps: [{ text: "Senkronizasyon ücretli", sources: src }],
    missingData: [noSourcesMessage("tr"), "Kullanıcı sayısı bulunamadı"],
    generatedAt: "2026-11-25T10:00:00.000Z",
    historyId: "h1",
    market: {
      status: "completed",
      summary: "Verimlilik uygulamaları pazarı büyüyor.",
      segments: [{ name: "Öğrenciler", description: "Sınava hazırlananlar", sources: src }],
      needs: [{ text: "Odaklanma", sources: src }],
      trends: [],
      opportunities: [],
      barriers: [],
      risks: [{ text: "Çok sayıda ücretsiz rakip", sources: [] }],
      marketSize: [{ value: "2,1 milyar USD", scope: "Küresel", period: "2024", growth: "%12", sources: src }],
      missingData: [],
    },
    agentErrors: { market: { code: "UPSTREAM_ERROR", message: errorMessage("UPSTREAM_ERROR", "tr"), retryToken: "tok" } },
  };
}

/** Fake model: "translates" by a lookup table, everything else gets an EN: prefix. */
function fakeTranslator(table = {}, { dropOne = false } = {}) {
  const calls = { structured: 0, grounded: 0 };
  return {
    calls,
    provider: "gemini",
    model: "fake",
    async groundedResearch() {
      calls.grounded++;
      throw new Error("translation must not search");
    },
    async structuredJson(prompt) {
      calls.structured++;
      const texts = JSON.parse(prompt.slice(prompt.lastIndexOf("\n[") + 1));
      const out = texts.map((t) => table[t] ?? `EN: ${t}`);
      return { json: { texts: dropOne ? out.slice(1) : out }, usage: {} };
    },
  };
}

await check("translation: text translated, names/sources/links unchanged, no web search", async () => {
  const original = sampleResult();
  const before = JSON.stringify(original);
  const model = fakeTranslator({ "2,1 milyar USD": "USD 2.1 billion", "%12": "12%", "Aylık 2,99 USD": "USD 2.99 per month" });
  const r = await translateResult(original, "en", model);
  assert(JSON.stringify(original) === before, "input not changed");
  assert(model.calls.grounded === 0 && model.calls.structured === 1, "one model call, no search");
  assert(r.request.language === "en" && r.translatedFrom === "tr", "language + translatedFrom");
  const c = r.competitors[0];
  assert(c.name === "Focus To-Do", "product name kept");
  assert(c.description === "EN: Pomodoro zamanlayıcı ve görev takibi", "description translated");
  assert(c.pricing.details === "USD 2.99 per month", "pricing translated with the same number");
  assert(JSON.stringify(c.sources) === JSON.stringify(original.competitors[0].sources), "sources unchanged");
  assert(r.summary === `EN: Üç rakip bulundu. ${aiDisclaimer("en")}`, `disclaimer swapped: ${r.summary}`);
  assert(r.missingData[0] === noSourcesMessage("en"), "fixed message swapped, not translated");
  assert(r.market.marketSize[0].value === "USD 2.1 billion" && r.market.marketSize[0].growth === "12%", "figures");
  assert(r.market.segments[0].name === "EN: Öğrenciler", "segment translated");
  assert(r.agentErrors.market.message === errorMessage("UPSTREAM_ERROR", "en") && r.agentErrors.market.retryToken === "tok", "error message in English, token kept");
  assert(r.historyId === "h1" && r.id === "r1", "ids kept");
});

await check("translation: a changed figure keeps the original text", async () => {
  const model = fakeTranslator({ "2,1 milyar USD": "USD 2,100 million" });
  const r = await translateResult(sampleResult(), "en", model);
  assert(r.market.marketSize[0].value === "2,1 milyar USD", "original kept");
});

await check("translation: wrong number of texts keeps the whole batch original", async () => {
  const r = await translateResult(sampleResult(), "en", fakeTranslator({}, { dropOne: true }));
  assert(r.competitors[0].description === "Pomodoro zamanlayıcı ve görev takibi", "originals kept");
  assert(r.request.language === "en", "still marked as the target language view");
});

await check("translation: same language returns the result as it is (no model call)", async () => {
  const model = fakeTranslator();
  const original = sampleResult();
  const r = await translateResult(original, "tr", model);
  assert(r === original && model.calls.structured === 0, "unchanged, no call");
});

await check("translation: size is measured for the request limit", () => {
  const size = translatableSize(sampleResult());
  assert(size.texts > 10 && size.chars > 100, `size ${JSON.stringify(size)}`);
});

if (failed > 0) {
  console.log(`\n${failed} check(s) failed.`);
  process.exit(1);
}
console.log("\nAll translation checks passed.");
