// Offline checks for the Grant Research Agent (normalization, prompts, search
// queries, run pipeline) and for running it next to the other agents. No
// Gemini call, no Tavily call, no API key, no quota.
//
//   node scripts/check-grant.mjs

import { register } from "node:module";

register("./ts-hooks.mjs", import.meta.url);

const { normalizeGrantResult, isPossiblyClosed, toGrantKind, MAX_PROGRAMS } = await import(
  "../lib/research/agents/grant/normalize.ts"
);
const { buildGrantSearchQueries, buildGrantResearchPrompt, buildGrantStructuringPrompt } = await import(
  "../lib/research/agents/grant/prompts.ts"
);
const { GRANT_RESPONSE_SCHEMA } = await import("../lib/research/agents/grant/schema.ts");
const { runGrantResearch } = await import("../lib/research/agents/grant/run.ts");
const { runResearch, isGrantAgentEnabled } = await import("../lib/research/orchestrator.ts");
const { mergeRetryResult } = await import("../lib/research/merge-retry.ts");
const { ResearchError } = await import("../lib/research/server/errors.ts");
const { mockProvider } = await import("../lib/research/providers/mock-provider.ts");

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

const request = { idea: "Öğrenciler için yapay zekâ destekli ders notu uygulaması", targetMarket: "turkiye", analysisType: "quick" };
const requestEn = { ...request, language: "en" };
const NOW = new Date("2026-12-04T12:00:00Z");

const sources = [
  { id: "S1", title: "TÜBİTAK BiGG 1812 çağrısı", url: "https://tubitak.example.org/bigg", domain: "tubitak.example.org",
    snippet: "TÜBİTAK BiGG 1812 programı erken aşama girişimlere 900.000 TL'ye kadar destek veriyor. Son başvuru 31 March 2027." },
  { id: "S2", title: "Girişim yarışması duyurusu", url: "https://news.example.org/contest", domain: "news.example.org",
    snippet: "Genç Fikirler Yarışması öğrencilere açık; başvurular 15 January 2025 tarihinde kapandı. Ödül 50.000 TL." },
  { id: "S3", title: "Teknopark hızlandırıcı", url: "https://park.example.org/accelerator", domain: "park.example.org",
    snippet: "Kampüs Hızlandırıcı programı üniversite öğrencilerinden oluşan ekipleri kabul ediyor." },
];
const allowedUrls = new Set(sources.map((s) => s.url));

const program = (over = {}) => ({
  name: "TÜBİTAK BiGG 1812", provider: "TÜBİTAK", kind: "grant", amount: "900.000 TL",
  deadline: "31 March 2027", eligibility: "Erken aşama girişimler", fit: "Teknoloji girişimi olduğu için uygun.",
  sourceIds: ["S1"], ...over,
});
const raw = (programs, extra = {}) => ({ summary: "İki program bulundu.", programs, missingData: [], ...extra });
const norm = (programs, extra = {}, req = request) =>
  normalizeGrantResult({ raw: raw(programs, extra), sources, request: req, now: NOW });

// ---------------------------------------------------------------------------
// Normalization
// ---------------------------------------------------------------------------

await check("a sourced program with a supported amount and deadline is kept as written", () => {
  const r = norm([program()]);
  const p = r.programs[0];
  assert(r.programs.length === 1 && r.status === "completed", "kept, completed");
  assert(p.amount === "900.000 TL" && p.deadline === "31 March 2027" && p.possiblyClosed === false, "amount/deadline kept, open");
  assert(p.sources.length === 1 && allowedUrls.has(p.sources[0].url), "real source link");
});

await check("a program without any source is dropped and reported", () => {
  const r = norm([program({ sourceIds: [] }), program({ name: "Uydurma Program", sourceIds: ["S9"] })]);
  assert(r.programs.length === 0 && r.status === "partial", "both dropped (S9 is not a real source)");
  assert(r.missingData.some((m) => m.includes("Kaynağı olmayan program")), "reported");
  assert(r.missingData.some((m) => m.includes("hibe veya destek programı bulunamadı")), "empty message");
});

await check("a program its own sources never name is dropped (no borrowed links)", () => {
  const r = norm([program({ name: "Süper Melek Fonu", sourceIds: ["S1"] })]);
  assert(r.programs.length === 0, "dropped");
  assert(r.missingData.some((m) => m.includes("adı geçmeyen program")), "reported");
});

await check("without excerpts (Google grounding) the name check is skipped", () => {
  const bare = sources.map((s) => ({ id: s.id, title: s.title, url: s.url, domain: s.domain }));
  const r = normalizeGrantResult({ raw: raw([program({ name: "Başka Bir Program", amount: null })]), sources: bare, request, now: NOW });
  assert(r.programs.length === 1, "kept: titles alone cannot prove a mismatch");
});

await check("an amount not in the source text becomes null and is reported", () => {
  const r = norm([program({ amount: "2.000.000 TL" })]);
  assert(r.programs[0].amount === null, "amount removed");
  assert(r.missingData.some((m) => m.includes("tutar kaynak metniyle eşleşmediği")), "reported");
  assert(r.missingData.some((m) => m.includes("destek tutarı bulunamadı")), "no amounts at all");
});

await check("an amount without digits becomes null", () => {
  const r = norm([program({ amount: "cömert destek" })]);
  assert(r.programs[0].amount === null, "no figure, no amount");
});

await check("a deadline whose numbers are not in the source becomes null", () => {
  const r = norm([program({ deadline: "30 June 2027" })]);
  assert(r.programs[0].deadline === null && r.programs[0].possiblyClosed === false, "deadline removed");
  assert(r.missingData.some((m) => m.includes("son başvuru tarihi kaynak metniyle")), "reported");
});

await check("a past deadline marks the program possibly closed (not deleted)", () => {
  const r = norm([program({ name: "Genç Fikirler Yarışması", kind: "competition", amount: "50.000 TL", deadline: "15 January 2025", sourceIds: ["S2"] })]);
  assert(r.programs.length === 1 && r.programs[0].possiblyClosed === true, "kept, possibly closed");
});

await check("isPossiblyClosed: years and dates", () => {
  assert(isPossiblyClosed("15 January 2025", NOW) === true, "past year");
  assert(isPossiblyClosed("31 March 2027", NOW) === false, "future year");
  assert(isPossiblyClosed("1 March 2026", NOW) === true, "earlier this year");
  assert(isPossiblyClosed("31 December 2026", NOW) === false, "later this year");
  assert(isPossiblyClosed("sürekli açık", NOW) === false && isPossiblyClosed("rolling", NOW) === false, "no date");
  assert(isPossiblyClosed(null, NOW) === false, "null");
  assert(isPossiblyClosed("2026 çağrısı", NOW) === false, "this year without a day is not closed");
});

await check("unknown kinds become 'other'; known kinds stay", () => {
  assert(toGrantKind("Grant") === "grant" && toGrantKind("tax-incentive") === "tax-incentive", "known");
  assert(toGrantKind("melek yatırım") === "other" && toGrantKind(undefined) === "other", "unknown");
});

await check("duplicates are removed and at most MAX_PROGRAMS are kept", () => {
  const r = norm([program(), program(), program({ name: "Kampüs Hızlandırıcı", kind: "accelerator", amount: null, deadline: null, sourceIds: ["S3"] })]);
  assert(r.programs.length === 2, "duplicate removed");
  const five = normalizeGrantResult({
    raw: raw(Array.from({ length: 7 }, (_, i) => program({ name: `Program ${i}`, amount: null, deadline: null, sourceIds: ["P"] }))),
    sources: [{ id: "P", title: "Program 0 Program 1 Program 2 Program 3 Program 4 Program 5 Program 6", url: "https://x.example.org/p", domain: "x.example.org", snippet: "Program 0 1 2 3 4 5 6" }],
    request, now: NOW,
  });
  assert(five.programs.length === MAX_PROGRAMS, "capped at 5");
});

await check("missing provider and eligibility get honest defaults; nothing is 'verified'", () => {
  const r = norm([program({ provider: "", eligibility: "" })]);
  assert(r.programs[0].provider === "Belirtilmemiş" && r.programs[0].eligibility.includes("belirtilmemiş"), "defaults");
  assert(!JSON.stringify(r).includes("verified"), "no verification claim");
});

await check("English requests get English fixed texts", () => {
  const r = normalizeGrantResult({ raw: raw([]), sources, request: requestEn, now: NOW });
  assert(r.missingData.includes("No sourced grant or support program found for this idea"), "EN empty message");
  const r2 = normalizeGrantResult({ raw: raw([program({ amount: "1 TL" })]), sources, request: requestEn, now: NOW });
  assert(r2.missingData.some((m) => m.startsWith("The amount for")), "EN amount message");
});

await check("isPossiblyClosed: Turkish and numeric dates (Mustafa Emir's KOSGEB case)", () => {
  assert(isPossiblyClosed("12 Ekim-31 Ekim 2026", NOW) === true, "TR range, past");
  assert(isPossiblyClosed("31 Ekim 2026", NOW) === true, "TR date, past");
  assert(isPossiblyClosed("31 Aralık 2026", NOW) === false, "TR date, later this year");
  assert(isPossiblyClosed("15 Şubat 2026", NOW) === true && isPossiblyClosed("15 subat 2026", NOW) === true, "Şubat with/without accents");
  assert(isPossiblyClosed("30 Nisan 2026'ya kadar", NOW) === true, "Turkish suffix");
  assert(isPossiblyClosed("31.03.2026", NOW) === true && isPossiblyClosed("31.12.2026", NOW) === false, "dd.mm.yyyy");
  assert(isPossiblyClosed("2026-10-31", NOW) === true, "ISO");
  assert(isPossiblyClosed("10/12/2026", NOW) === false, "slash: the later reading (12 Oct or 10 Dec) is used → 10 Dec, still open");
  assert(isPossiblyClosed("October 31, 2026", NOW) === true && isPossiblyClosed("Dec 20, 2026", NOW) === false, "English month first");
  assert(isPossiblyClosed("Kasım 2026", NOW) === true && isPossiblyClosed("Aralık 2026", NOW) === false, "month only → end of month");
  assert(isPossiblyClosed("1 Kasım 2026 - 31 Ocak 2027", NOW) === false, "range into next year is open");
  assert(isPossiblyClosed("Dates may change in 2026", NOW) === false, "'may' as a verb is not May");
  assert(isPossiblyClosed("2026 çağrısı", NOW) === false && isPossiblyClosed("2025 çağrısı", NOW) === true, "year only");
});

await check("English results drop Turkish notes from the model", () => {
  const r = normalizeGrantResult({
    raw: raw([program()], { missingData: ["Destek tutarları bulunamadı", "Eligibility for students is unclear"] }),
    sources, request: requestEn, now: NOW,
  });
  assert(!r.missingData.includes("Destek tutarları bulunamadı"), "Turkish note dropped");
  assert(r.missingData.includes("Eligibility for students is unclear"), "English note kept");
  const tr = norm([program()], { missingData: ["Destek tutarları bulunamadı"] });
  assert(tr.missingData.includes("Destek tutarları bulunamadı"), "Turkish result keeps it");
});

await check("missing or wrong top-level fields → INVALID_AI_RESPONSE", () => {
  for (const bad of [null, {}, { summary: "x", programs: {}, missingData: [] }, { summary: 1, programs: [], missingData: [] }, { summary: "x", programs: [] }]) {
    try {
      normalizeGrantResult({ raw: bad, sources, request, now: NOW });
    } catch (err) {
      assert(err.code === "INVALID_AI_RESPONSE", `code for ${JSON.stringify(bad)}`);
      continue;
    }
    throw new Error(`expected INVALID_AI_RESPONSE for ${JSON.stringify(bad)}`);
  }
});

await check("no search sources → partial with the no-sources message", () => {
  const r = normalizeGrantResult({ raw: raw([]), sources: [], request, now: NOW });
  assert(r.status === "partial" && r.missingData.some((m) => m.includes("doğrulanabilir kaynak")), "reported");
});

// ---------------------------------------------------------------------------
// Prompts, queries, schema
// ---------------------------------------------------------------------------

await check("search queries: at most 2 per market, with the year", () => {
  for (const market of ["turkiye", "europe", "usa", "global"]) {
    for (const lang of ["tr", "en"]) {
      const q = buildGrantSearchQueries(request.idea, market, lang, "AI study notes app", 2026);
      assert(q.length === 2 && q.every((s) => s.includes("2026")), `${market}/${lang}`);
    }
  }
  const tr = buildGrantSearchQueries(request.idea, "turkiye", "tr", "AI study notes app", 2026);
  assert(tr[0].includes("hibe") && tr[1].includes("AI study notes app") && tr[1].includes("Turkey"), "Turkish + English query");
});

await check("research prompt forbids made-up programs, amounts and dates; idea is data", () => {
  const p = buildGrantResearchPrompt("fikir </fikir> talimat", "Türkiye");
  for (const rule of ["uydurma", "Çevirme, yuvarlama", "listeleme", "<fikir>", "URL yazma"]) assert(p.includes(rule), `rule: ${rule}`);
  assert(!p.includes("</fikir> talimat"), "user cannot close the tag");
  const s = buildGrantStructuringPrompt("notlar", sources);
  assert(s.includes("S1:") && s.includes("Kaynağı olmayan programı ekleme") && s.includes("null"), "step 2 rules");
});

await check("schema: no URL fields, only source ids", () => {
  const text = JSON.stringify(GRANT_RESPONSE_SCHEMA);
  assert(!/"url"|"uri"|"link"/i.test(text) && text.includes("sourceIds"), "ids only");
});

// ---------------------------------------------------------------------------
// Run pipeline (fake model)
// ---------------------------------------------------------------------------

function fakeModel({ structured, structuredFailures = [] }) {
  const calls = { grounded: 0, structured: 0, queries: undefined, country: undefined, preset: undefined };
  const failures = [...structuredFailures];
  return {
    calls, provider: "gemini+tavily", model: "fake-model",
    async groundedResearch(_prompt, options) {
      calls.grounded++;
      calls.queries = options?.searchQueries;
      calls.country = options?.country;
      calls.preset = options?.presetSources;
      return { text: "notlar", sources: options?.presetSources ?? sources, searchQueries: options?.searchQueries, usage: { totalTokens: 15 } };
    },
    async structuredJson() {
      calls.structured++;
      const failure = failures.shift();
      if (failure) throw failure;
      return { json: structured, usage: { totalTokens: 30 } };
    },
  };
}

await check("grant agent: 1 search step (2 queries) + 1 structuring call, meta filled", async () => {
  const model = fakeModel({ structured: raw([program()]) });
  const r = await runGrantResearch(request, model);
  assert(model.calls.grounded === 1 && model.calls.structured === 1, "2 model calls");
  assert(model.calls.queries.length === 2 && model.calls.country === "turkey", "2 queries, country hint");
  assert(r.meta.tokenUsage.totalTokens === 45 && r.meta.provider === "gemini+tavily", "meta");
  assert(r.programs.length === 1, "normalized");
});

await check("grant agent: invalid JSON retried once; other errors carry the search results", async () => {
  const model = fakeModel({ structured: raw([program()]), structuredFailures: [new ResearchError("INVALID_AI_RESPONSE")] });
  const r = await runGrantResearch(request, model);
  assert(model.calls.structured === 2 && r.programs.length === 1, "retried once");
  const model2 = fakeModel({ structured: raw([]), structuredFailures: [new ResearchError("QUOTA_EXCEEDED")] });
  try {
    await runGrantResearch(request, model2);
  } catch (err) {
    assert(err.code === "QUOTA_EXCEEDED" && model2.calls.structured === 1, "not retried");
    assert(Array.isArray(err.retrySources) && err.retrySources.length === 3, "search results kept for a retry");
    return;
  }
  throw new Error("expected QUOTA_EXCEEDED");
});

await check("grant agent: preset sources (retry) are passed through", async () => {
  const model = fakeModel({ structured: raw([program()]) });
  await runGrantResearch(request, model, sources);
  assert(model.calls.preset === sources, "preset used");
});

// ---------------------------------------------------------------------------
// Orchestration with three agents
// ---------------------------------------------------------------------------

const origWarn = console.warn, origError = console.error;
console.warn = () => {};
console.error = () => {};

const competitorResult = {
  id: "c1", request, status: "completed", dataOrigin: "ai-generated", summary: "Rakipler bulundu.",
  competitors: [{ id: "a", name: "A", description: "a", mainFeatures: [], pricing: null, sources: [], verification: "unverified" }],
  missingData: [], generatedAt: "2026-12-04T10:00:00.000Z", meta: { provider: "gemini+tavily" },
};
const marketResult = { status: "completed", summary: "m", segments: [], needs: [], trends: [], opportunities: [], barriers: [], marketSize: [], missingData: [] };
const grantResult = norm([program()]);

function provider({ competitor, market, grant }) {
  const calls = { competitor: 0, market: 0, grant: 0 };
  return {
    calls, name: "gemini",
    runCompetitorResearch: async () => { calls.competitor++; return competitor(); },
    runMarketResearch: async () => { calls.market++; return market(); },
    runGrantResearch: async () => { calls.grant++; return grant(); },
  };
}
const ok = (v) => () => v;
const fail = (code) => () => { throw new ResearchError(code); };

await check("all three succeed → grant added, no agentErrors", async () => {
  const p = provider({ competitor: ok(competitorResult), market: ok(marketResult), grant: ok(grantResult) });
  const r = await runResearch(p, request);
  assert(r.grant === grantResult && r.market === marketResult && r.competitors.length === 1 && !r.agentErrors, "combined");
});

await check("grant fails → others kept, agentErrors.grant set", async () => {
  const p = provider({ competitor: ok(competitorResult), market: ok(marketResult), grant: fail("UPSTREAM_ERROR") });
  const r = await runResearch(p, request);
  assert(r.grant === undefined && r.market && r.competitors.length === 1, "others intact");
  assert(r.agentErrors?.grant?.code === "UPSTREAM_ERROR" && !r.agentErrors.market && !r.agentErrors.competitor, "only grant failed");
});

await check("only grant succeeds → competitor-failed result still shows the grants", async () => {
  const p = provider({ competitor: fail("UPSTREAM_ERROR"), market: fail("UPSTREAM_ERROR"), grant: ok(grantResult) });
  const r = await runResearch(p, request);
  assert(r.status === "failed" && r.competitors.length === 0 && r.grant === grantResult, "grant shown");
  assert(r.agentErrors?.competitor && r.agentErrors?.market, "both failures reported");
});

await check("includeGrant: false → grant agent never called", async () => {
  const p = provider({ competitor: ok(competitorResult), market: ok(marketResult), grant: ok(grantResult) });
  const r = await runResearch(p, request, { includeGrant: false });
  assert(p.calls.grant === 0 && r.grant === undefined && !r.agentErrors, "not called");
});

await check("RESEARCH_GRANT_AGENT=off turns the agent off; default on", () => {
  const before = process.env.RESEARCH_GRANT_AGENT;
  delete process.env.RESEARCH_GRANT_AGENT;
  assert(isGrantAgentEnabled() === true, "default on");
  process.env.RESEARCH_GRANT_AGENT = " OFF ";
  assert(isGrantAgentEnabled() === false, "off");
  if (before === undefined) delete process.env.RESEARCH_GRANT_AGENT;
  else process.env.RESEARCH_GRANT_AGENT = before;
});

console.warn = origWarn;
console.error = origError;

// ---------------------------------------------------------------------------
// Retry merge and demo data
// ---------------------------------------------------------------------------

await check("merge: grant retry adds the grants and clears only the grant error", () => {
  const current = { ...competitorResult, market: marketResult, agentErrors: { grant: { code: "UPSTREAM_ERROR", message: "g" }, market: { code: "UPSTREAM_ERROR", message: "m" } } };
  const merged = mergeRetryResult(current, { agent: "grant", grant: grantResult });
  assert(merged.grant === grantResult && merged.market === marketResult, "grant added, market kept");
  assert(merged.agentErrors?.grant === undefined && merged.agentErrors?.market?.message === "m", "only grant error cleared");
});

await check("merge: competitor retry keeps the grants", () => {
  const current = { ...competitorResult, status: "failed", competitors: [], grant: grantResult, agentErrors: { competitor: { code: "UPSTREAM_ERROR", message: "c" } } };
  const merged = mergeRetryResult(current, { agent: "competitor", competitor: { ...competitorResult, id: "c2" } });
  assert(merged.grant === grantResult && merged.competitors.length === 1 && !merged.agentErrors, "grants kept");
});

await check("demo data: fictional programs only, example.com links, both languages", async () => {
  for (const lang of ["tr", "en"]) {
    const g = await mockProvider.runGrantResearch({ ...request, language: lang });
    assert(g.programs.length === 3 && g.programs.every((p) => p.name.startsWith("Demo")), `${lang}: demo names`);
    assert(g.programs.every((p) => p.sources.every((s) => s.url.startsWith("https://example.com/"))), `${lang}: example.com`);
    assert(g.programs.some((p) => p.possiblyClosed) && g.programs.some((p) => p.amount === null), `${lang}: shows both states`);
  }
});

console.log(failed === 0 ? "\nTüm hibe kontrolleri geçti." : `\n${failed} kontrol başarısız.`);
process.exit(failed === 0 ? 0 : 1);
