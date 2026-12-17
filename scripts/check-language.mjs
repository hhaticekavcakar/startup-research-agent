// Checks for the English language option (research language, messages, demo data).
// Run: node scripts/check-language.mjs  (no API keys, no network)
import { register } from "node:module";

register("./ts-hooks.mjs", import.meta.url);

const { validateResearchRequest } = await import("../lib/research/validation.ts");
const { buildSearchQueries, buildGroundedResearchPrompt, buildStructuringPrompt } = await import("../lib/research/agents/competitor/prompts.ts");
const { buildMarketSearchQueries, buildMarketResearchPrompt, buildMarketStructuringPrompt } = await import("../lib/research/agents/market/prompts.ts");
const { normalizeCompetitorResult } = await import("../lib/research/agents/competitor/normalize.ts");
const { normalizeMarketResult } = await import("../lib/research/agents/market/normalize.ts");
const { errorMessage, errorBody } = await import("../lib/research/server/errors.ts");
const { mockProvider } = await import("../lib/research/providers/mock-provider.ts");
const { buildCacheKey } = await import("../lib/research/server/cache.ts");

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
function assert(c, m) {
  if (!c) throw new Error(m);
}
const turkishChars = /[çğıöşüÇĞİÖŞÜ]/;
const idea = "A mobile app that teaches swimming with AI coaching feedback";
const base = { idea, targetMarket: "global", analysisType: "quick" };
const en = { ...base, language: "en" };

await check("validation: language is kept, unknown values fall back to Turkish, messages follow it", () => {
  assert(validateResearchRequest({ ...base, language: "en" }).data?.language === "en", "en kept");
  assert(validateResearchRequest({ ...base, language: "de" }).data?.language === "tr", "unknown → tr");
  assert(validateResearchRequest(base).data?.language === "tr", "missing → tr");
  const bad = validateResearchRequest({ idea: "short", targetMarket: "global", analysisType: "quick", language: "en" });
  assert(/at least/i.test(bad.fieldErrors.idea) && !turkishChars.test(bad.fieldErrors.idea), "English field error");
  const badTr = validateResearchRequest({ idea: "kısa", targetMarket: "global", analysisType: "quick" });
  assert(/karakter/.test(badTr.fieldErrors.idea), "Turkish field error by default");
});

await check("queries and prompts: English asks for English, Turkish keeps asking for Turkish characters", () => {
  const q = buildSearchQueries(idea, "Turkey", false, "en");
  assert(q.length === 2 && q.every((s) => !turkishChars.test(s) && !/benzer|rakip/.test(s)), "English competitor queries");
  assert(buildSearchQueries(idea, "Türkiye", false)[0].includes("benzer uygulama"), "Turkish default unchanged");
  const m = buildMarketSearchQueries(idea, "turkiye", "en");
  assert(m.length === 2 && m.every((s) => /market size|unmet needs/.test(s)), "Turkey + English → English queries");
  assert(/Write the answer in English/.test(buildGroundedResearchPrompt(idea, "Global", "en")), "competitor step 1");
  assert(/All text must be in English/.test(buildStructuringPrompt("n", [], "en")), "competitor step 2");
  assert(/in English/.test(buildMarketResearchPrompt(idea, "Global", "en")) && /Write the answer in English/.test(buildMarketResearchPrompt(idea, "Global", "en")), "market step 1");
  assert(/All text must be in English/.test(buildMarketStructuringPrompt("n", [], "en")), "market step 2");
  assert(/ç, ğ, ı, ö, ş, ü/.test(buildGroundedResearchPrompt(idea, "Global")), "Turkish prompts ask for correct Turkish characters");
  assert(/ç, ğ, ı, ö, ş, ü/.test(buildMarketResearchPrompt(idea, "Global")), "market too");
});

await check("normalizers: fixed messages are English for English requests, Turkish otherwise", () => {
  const empty = { summary: "", competitors: [], missingData: [] };
  const c = normalizeCompetitorResult({ request: en, sources: [], raw: empty });
  const all = JSON.stringify(c);
  assert(!turkishChars.test(all), `English competitor result has Turkish text: ${all.slice(0, 160)}`);
  assert(/check the sources/.test(c.summary), "English disclaimer");
  const cTr = normalizeCompetitorResult({ request: base, sources: [], raw: empty });
  assert(/kaynakları kontrol edin/.test(cTr.summary), "Turkish disclaimer by default");

  const rawMarket = { summary: "", segments: [], needs: [], trends: [], opportunities: [], barriers: [], marketSize: [], missingData: [] };
  const m = normalizeMarketResult({ request: en, sources: [], raw: rawMarket });
  assert(!turkishChars.test(JSON.stringify(m)), `English market result has Turkish text: ${JSON.stringify(m).slice(0, 160)}`);
  assert(/No sourced market size/.test(m.missingData.join(" ")), "English missing data");
});

await check("errors: messages follow the language; error body too", () => {
  assert(errorMessage("RATE_LIMITED", "en").startsWith("Too many"), "English");
  assert(errorMessage("RATE_LIMITED").startsWith("Çok fazla"), "Turkish default");
  assert(errorBody("UPSTREAM_ERROR", {}, "en").error.includes("not reachable"), "body");
});

await check("sample data: English request gets English data with its own idea; cache keys differ by language", async () => {
  const c = await mockProvider.runCompetitorResearch(en);
  assert(c.competitors.length === 5 && !turkishChars.test(JSON.stringify(c.competitors)), "English sample competitors");
  assert(!turkishChars.test(c.summary) && /textbooks/.test(c.request.idea) && c.request.idea !== en.idea, "English summary, the sample's own idea");
  const m = await mockProvider.runMarketResearch(en);
  assert(!turkishChars.test(JSON.stringify(m)), "English sample market");
  const tr = await mockProvider.runMarketResearch(base);
  assert(/öğrenci/i.test(JSON.stringify(tr)), "Turkish sample");
  assert(buildCacheKey("gemini", en) !== buildCacheKey("gemini", base), "same idea in two languages is cached separately");
});

console.log(failed === 0 ? "\nTüm dil kontrolleri geçti." : `\n${failed} kontrol başarısız.`);
process.exit(failed === 0 ? 0 : 1);
