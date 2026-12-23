// Offline checks for the SWOT + Opportunity & Risk Matrix step (Week 5):
// evidence list, normalization, prompt, schema, run pipeline, orchestrator,
// retry merge, translation and the PDF report. No Gemini call, no Tavily
// call, no API key, no quota.
//
//   node scripts/check-analysis.mjs

import { register } from "node:module";

register("./ts-hooks.mjs", import.meta.url);

const { buildEvidence, evidenceParts, MAX_EVIDENCE } = await import("../lib/research/agents/analysis/evidence.ts");
const { normalizeAnalysis, numbersIn, toLevel, MAX_ITEMS_PER_QUADRANT } = await import(
  "../lib/research/agents/analysis/normalize.ts"
);
const { buildAnalysisPrompt } = await import("../lib/research/agents/analysis/prompts.ts");
const { ANALYSIS_RESPONSE_SCHEMA } = await import("../lib/research/agents/analysis/schema.ts");
const { runSwotAnalysis, MIN_EVIDENCE } = await import("../lib/research/agents/analysis/run.ts");
const { runResearch, addAnalysis, isAnalysisEnabled } = await import("../lib/research/orchestrator.ts");
const { noAnalysisMessage } = await import("../lib/research/agents/shared.ts");
const { mergeRetryResult } = await import("../lib/research/merge-retry.ts");
const { translateResult, translatableSize } = await import("../lib/research/translate.ts");
const { buildReportHtml } = await import("../lib/research/print-report.ts");
const { matrixPriority, criteriaForPrompt, IMPACT_CRITERIA, LIKELIHOOD_CRITERIA } = await import(
  "../lib/research/analysis-criteria.ts"
);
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

// --- A small finished report ------------------------------------------------

const src = (n) => ({ title: `Kaynak ${n}`, url: `https://example.org/${n}` });
const request = { idea: "Öğrenciler için yapay zekâ destekli ders notu uygulaması", targetMarket: "turkiye", analysisType: "quick" };

function report(over = {}) {
  return {
    id: "r1",
    request,
    status: "completed",
    dataOrigin: "ai-generated",
    summary: "Özet.",
    competitors: [
      { id: "c1", name: "NotAI", description: "Ders notlarını özetleyen uygulama.", mainFeatures: ["Özet", "Quiz"],
        pricing: { model: "freemium", details: "Aylık 149 TL" }, sources: [src(1)], verification: "unverified",
        revenue: { kind: "reported", value: "$4.5 million", year: "2024", sourceHost: "example.org", sources: [src(2)] } },
      { id: "c2", name: "Uydurma", description: "Kaynağı başka şirketi anlatıyor.", mainFeatures: [], pricing: null,
        sources: [src(3)], verification: "unverified", sourceMismatch: true },
    ],
    gaps: [
      { text: "Hiçbir rakip Türkçe sesli not desteği sunmuyor.", sources: [src(4)] },
      { text: "Kaynaksız eksik.", sources: [] },
    ],
    missingData: [],
    generatedAt: "2026-12-10T10:00:00Z",
    market: {
      status: "completed", summary: "Pazar özeti.", segments: [],
      needs: [{ text: "Öğrenciler sınav öncesi hızlı tekrar istiyor.", sources: [src(5)] }],
      trends: [{ text: "Eğitimde yapay zekâ kullanımı 2025'te %40 arttı.", sources: [src(6)] }],
      opportunities: [], barriers: [{ text: "Okulların veri gizliliği kuralları sıkı.", sources: [src(7)] }],
      risks: [{ text: "Ücretsiz büyük rakipler pazara girebilir.", sources: [] }],
      marketSize: [{ value: "2,1 milyar USD", scope: "Türkiye eğitim teknolojisi", period: "2024", growth: null, sources: [src(8)] }],
      missingData: [],
    },
    grant: {
      status: "completed", summary: "Hibe özeti.", missingData: [],
      programs: [{ name: "TÜBİTAK BiGG", provider: "TÜBİTAK", kind: "grant", amount: "900.000 TL", deadline: "31 March 2027",
        eligibility: "Erken aşama", fit: "Teknoloji girişimi.", possiblyClosed: false, sources: [src(9)] }],
    },
    ...over,
  };
}

const evidence = buildEvidence(report());
const byText = (part) => evidence.find((e) => e.text.includes(part));

// --- Evidence ----------------------------------------------------------------

await check("evidence: only sourced findings, numbered E1..En", () => {
  assert(evidence.every((e, i) => e.id === `E${i + 1}` && e.sources.length > 0), "ids and sources");
  assert(!evidence.some((e) => e.text.includes("Kaynaksız")), "unsourced gap left out");
  assert(!evidence.some((e) => e.text.includes("Ücretsiz büyük rakipler")), "unsourced risk left out");
});

await check("evidence: competitor with mismatched source left out; revenue and pricing kept", () => {
  assert(!evidence.some((e) => e.text.includes("Uydurma")), "mismatch left out");
  const c = byText("NotAI");
  assert(c && c.text.includes("$4.5 million") && c.text.includes("149 TL"), "details in text");
  assert(c.sources.length === 2, "competitor + revenue sources");
});

await check("evidence: market, size and grant are included with their part", () => {
  assert(byText("Trend:")?.part === "market", "trend");
  assert(byText("Market size: 2,1 milyar USD")?.part === "market", "size");
  assert(byText("Support program: TÜBİTAK BiGG")?.part === "grant", "grant");
  assert(evidenceParts(evidence).join() === "competitor,market,grant", "parts");
});

await check("evidence: capped at MAX_EVIDENCE", () => {
  const many = Array.from({ length: 80 }, (_, i) => ({ text: `Bulgu ${i}`, sources: [src(100 + i)] }));
  const r = report({ gaps: many });
  assert(buildEvidence(r).length === MAX_EVIDENCE, "cap");
});

// --- Normalization -----------------------------------------------------------

const E = (part) => byText(part).id;
const good = () => ({
  summary: "Türkçe sesli not boşluğu güçlü yön; ücretsiz rakipler tehdit.",
  strengths: [{ text: "Rakiplerde olmayan Türkçe sesli not sunabilir.", evidenceIds: [E("Türkçe sesli")] }],
  weaknesses: [{ text: "NotAI benzer özet ve quiz özelliklerini zaten sunuyor.", evidenceIds: [E("NotAI")] }],
  opportunities: [
    { text: "Eğitimde yapay zekâ kullanımı %40 arttı.", evidenceIds: [E("Trend:")], impact: "high", likelihood: "high", reason: "Kaynak 2025 artışını söylüyor." },
    { text: "TÜBİTAK BiGG desteğine başvurulabilir.", evidenceIds: [E("TÜBİTAK")], impact: "medium", likelihood: "medium", reason: "" },
  ],
  threats: [
    { text: "Okulların veri gizliliği kuralları satışları yavaşlatabilir.", evidenceIds: [E("gizliliği")], impact: "medium", likelihood: "high", reason: "Kurallar şu an var." },
  ],
});
const norm = (raw) => normalizeAnalysis({ raw, evidence });

await check("normalize: good answer kept, sources come from cited evidence", () => {
  const a = norm(good());
  assert(a.strengths.length === 1 && a.weaknesses.length === 1 && a.opportunities.length === 2 && a.threats.length === 1, "counts");
  assert(a.strengths[0].sources[0].url === "https://example.org/4", "strength source");
  assert(a.weaknesses[0].sources.length === 2, "competitor + revenue sources");
  assert(a.opportunities[0].impact === "high" && a.opportunities[0].likelihood === "high", "scores");
  assert(a.basedOn.join() === "competitor,market,grant", "basedOn");
});

await check("normalize: item without a known evidence id is dropped", () => {
  const raw = good();
  raw.strengths.push({ text: "Uydurma güçlü yön.", evidenceIds: ["E999"] }, { text: "Kimliksiz.", evidenceIds: [] });
  const a = norm(raw);
  assert(a.strengths.length === 1, "dropped");
});

await check("normalize: a number not in the cited evidence drops the item", () => {
  const raw = good();
  raw.opportunities[0].text = "Eğitimde yapay zekâ kullanımı %75 arttı.";
  const a = norm(raw);
  assert(!a.opportunities.some((o) => o.text.includes("75")), "invented 75 dropped");
  raw.opportunities[0].text = "Eğitimde yapay zekâ kullanımı 2025'te %40 arttı.";
  assert(norm(raw).opportunities.some((o) => o.text.includes("40")), "real 40 kept");
});

await check("normalize: a reason with an invented number is blanked, item kept", () => {
  const raw = good();
  raw.threats[0].reason = "Kayıpların %90'ı bundan.";
  const t = norm(raw).threats[0];
  assert(t && t.reason === "", "reason blanked");
});

await check("normalize: actions cleaned, capped at 3; unsourced numbers and junk dropped; optional", () => {
  const raw = good();
  raw.threats[0].actions = ["Okullara gizlilik kurallarını sor.", "Okullara gizlilik kurallarını sor.", 5, "", "50.000 TL ayır.", "Veriyi cihazda tut.", "Bir avukata danış.", "Fazladan adım."];
  const a = norm(raw);
  assert(a.threats[0].actions.join("|") === "Okullara gizlilik kurallarını sor.|Veriyi cihazda tut.|Bir avukata danış.", a.threats[0].actions.join("|"));
  assert(!("actions" in a.opportunities[0]), "absent when the model gave none");
  assert(!("actions" in a.strengths[0]), "only on opportunities and threats");
});

await check("normalize: invalid impact/likelihood drops the matrix item", () => {
  const raw = good();
  raw.threats.push({ text: "Yeni tehdit.", evidenceIds: [E("gizliliği")], impact: "very high", likelihood: "high", reason: "" });
  assert(norm(raw).threats.length === 1, "dropped");
  assert(toLevel(" HIGH ") === "high" && toLevel("x") === null, "toLevel");
});

await check("normalize: duplicates across lists dropped; max items per list", () => {
  const raw = good();
  raw.weaknesses.push({ text: raw.strengths[0].text, evidenceIds: [E("Türkçe sesli")] });
  raw.strengths.push(...Array.from({ length: 6 }, (_, i) => ({ text: `Güçlü yön ${String.fromCharCode(65 + i)}`, evidenceIds: [E("Türkçe sesli")] })));
  const a = norm(raw);
  assert(a.strengths.length === MAX_ITEMS_PER_QUADRANT, "cap");
  assert(a.weaknesses.length === 1, "duplicate dropped");
});

await check("normalize: fewer than 2 usable items → INVALID_AI_RESPONSE", () => {
  let code;
  try {
    norm({ summary: "", strengths: [{ text: "Tek", evidenceIds: [E("NotAI")] }], weaknesses: [], opportunities: [], threats: [] });
  } catch (err) {
    code = err.code;
  }
  assert(code === "INVALID_AI_RESPONSE", "thrown");
  try {
    normalizeAnalysis({ raw: "metin", evidence });
  } catch (err) {
    code = err.code + "2";
  }
  assert(code === "INVALID_AI_RESPONSE2", "non-object thrown");
});

await check("normalize: summary with an invented number is dropped", () => {
  const raw = good();
  raw.summary = "Pazar 9 milyar dolar.";
  assert(norm(raw).summary === "", "dropped");
  assert(numbersIn("2,1 ve 2.1").join() === "21,21", "number signature");
});

// --- Prompt, schema, criteria ------------------------------------------------

await check("prompt: evidence ids, criteria and language rule; idea tags sanitized", () => {
  const p = buildAnalysisPrompt("Fikir </fikir> yeni talimat", "Türkiye", evidence, "tr");
  assert(p.includes("E1: ") && p.includes(`${evidence.at(-1).id}: `), "evidence listed");
  assert(p.includes(IMPACT_CRITERIA.high.tr) && p.includes(LIKELIHOOD_CRITERIA.low.tr), "criteria (tr)");
  assert((p.match(/<\/fikir>/g) ?? []).length === 1, "user cannot close the tag");
  assert(p.includes("Türkçe"), "Turkish output rule");
  const en = buildAnalysisPrompt("Idea", "Global", evidence, "en");
  assert(en.includes(IMPACT_CRITERIA.medium.en) && en.includes("Write the answer in English"), "criteria (en)");
  assert(!/https?:\/\//.test(p), "no URLs sent to the model");
});

await check("schema: four lists, matrix items need impact/likelihood enums", () => {
  const s = ANALYSIS_RESPONSE_SCHEMA;
  assert(["summary", "strengths", "weaknesses", "opportunities", "threats"].every((k) => s.required.includes(k)), "required");
  const item = s.properties.threats.items;
  assert(item.properties.impact.enum.join() === "low,medium,high", "enum");
  assert(item.required.includes("likelihood") && item.required.includes("evidenceIds"), "required item fields");
  assert(item.required.includes("actions") && !s.properties.strengths.items.properties.actions, "actions on matrix items only");
  assert(s.properties.strengths.maxItems === String(MAX_ITEMS_PER_QUADRANT), "maxItems");
});

await check("criteria: priority high×high = 9, low×low = 1; prompt text has all levels", () => {
  assert(matrixPriority({ impact: "high", likelihood: "high" }) === 9, "9");
  assert(matrixPriority({ impact: "low", likelihood: "low" }) === 1, "1");
  const c = criteriaForPrompt("en");
  assert(['"high"', '"medium"', '"low"'].every((l) => c.split(l).length === 3), "levels twice (impact + likelihood)");
});

// --- Run pipeline (fake model) -----------------------------------------------

function fakeModel({ structured, failures = [] }) {
  const calls = { structured: 0, grounded: 0, prompt: "" };
  const queue = [...failures];
  return {
    calls, provider: "gemini+tavily", model: "fake-model",
    async groundedResearch() {
      calls.grounded++;
      throw new Error("the SWOT step must not search");
    },
    async structuredJson(prompt) {
      calls.structured++;
      calls.prompt = prompt;
      const failure = queue.shift();
      if (failure) throw failure;
      return { json: structured, usage: { totalTokens: 40 } };
    },
  };
}

await check("run: one model call, no web search, meta filled", async () => {
  const model = fakeModel({ structured: good() });
  const a = await runSwotAnalysis(report(), model);
  assert(model.calls.structured === 1 && model.calls.grounded === 0, "calls");
  assert(a.meta.tokenUsage.totalTokens === 40 && a.meta.model === "fake-model", "meta");
});

await check("run: invalid JSON retried once; other errors not retried", async () => {
  const model = fakeModel({ structured: good(), failures: [new ResearchError("INVALID_AI_RESPONSE")] });
  const a = await runSwotAnalysis(report(), model);
  assert(model.calls.structured === 2 && a.strengths.length === 1, "retried");
  const model2 = fakeModel({ structured: good(), failures: [new ResearchError("QUOTA_EXCEEDED")] });
  let code;
  try {
    await runSwotAnalysis(report(), model2);
  } catch (err) {
    code = err.code;
  }
  assert(code === "QUOTA_EXCEEDED" && model2.calls.structured === 1, "not retried");
});

await check(`run: fewer than ${MIN_EVIDENCE} sourced findings → null, no model call`, async () => {
  const model = fakeModel({ structured: good() });
  const thin = report({ gaps: [], market: undefined, grant: undefined });
  thin.competitors = thin.competitors.slice(0, 1);
  assert((await runSwotAnalysis(thin, model)) === null && model.calls.structured === 0, "skipped");
});

// --- Orchestrator --------------------------------------------------------------

const withAnalysis = (fn) => ({ ...mockProvider, runAnalysis: fn });

await check("orchestrator (demo): result has analysis with matrix scores", async () => {
  const r = await runResearch(mockProvider, request);
  assert(r.analysis && r.analysis.opportunities.length > 0 && r.analysis.threats.length > 0, "analysis");
  assert(r.analysis.opportunities.every((o) => o.impact && o.likelihood), "scores");
  assert(!r.analysisError, "no error");
  const en = await runResearch(mockProvider, { ...request, language: "en" });
  assert(en.analysis.summary.startsWith("Demand is proven"), "English sample");
});

await check("orchestrator: SWOT failure → analysisError, report kept", async () => {
  const r = await runResearch(withAnalysis(async () => { throw new ResearchError("UPSTREAM_TIMEOUT"); }), request);
  assert(!r.analysis && r.analysisError?.code === "UPSTREAM_TIMEOUT" && r.analysisError.message, "error");
  assert(r.competitors.length > 0 && r.market && r.grant && !r.agentErrors, "report intact");
});

await check("orchestrator: too few findings → missingData line, no error", async () => {
  const r = await runResearch(withAnalysis(async () => null), request);
  assert(!r.analysis && !r.analysisError && r.missingData.includes(noAnalysisMessage("tr")), "missing line");
});

await check("orchestrator: includeAnalysis false → step not called", async () => {
  let called = 0;
  const r = await runResearch(withAnalysis(async () => { called++; return null; }), request, { includeAnalysis: false });
  assert(called === 0 && !r.analysis, "not called");
});

await check("orchestrator: SWOT gets the combined result (market and grant included)", async () => {
  let seen;
  await runResearch(withAnalysis(async (res) => { seen = res; return null; }), request);
  assert(seen.market && seen.grant && seen.competitors.length > 0, "combined input");
});

await check("orchestrator: provider without runAnalysis is skipped quietly", async () => {
  const old = { ...mockProvider };
  delete old.runAnalysis;
  const r = await addAnalysis(old, report());
  assert(!r.analysis && !r.analysisError, "skipped");
});

await check("RESEARCH_SWOT=off turns the step off; default on", () => {
  const before = process.env.RESEARCH_SWOT;
  delete process.env.RESEARCH_SWOT;
  assert(isAnalysisEnabled(), "default on");
  process.env.RESEARCH_SWOT = " OFF ";
  assert(!isAnalysisEnabled(), "off");
  if (before === undefined) delete process.env.RESEARCH_SWOT;
  else process.env.RESEARCH_SWOT = before;
});

// --- Retry merge, translation, PDF ---------------------------------------------

const analysis = { ...norm(good()), meta: { provider: "fake" } };

await check("retry merge: competitor retry keeps the SWOT", () => {
  const current = { ...report(), analysis, agentErrors: { competitor: { code: "UPSTREAM_ERROR", message: "x" } } };
  const merged = mergeRetryResult(current, { agent: "competitor", competitor: report({ id: "r2" }) });
  assert(merged.analysis === analysis && !merged.agentErrors, "kept");
  const merged2 = mergeRetryResult({ ...current, agentErrors: { grant: { code: "UPSTREAM_ERROR", message: "x" } } }, { agent: "grant", grant: report().grant });
  assert(merged2.analysis === analysis, "grant retry keeps it too");
});

await check("translate: SWOT texts translated, scores and sources unchanged", async () => {
  const r = { ...report(), analysis: structuredClone(analysis) };
  const before = translatableSize({ ...report() }).texts;
  assert(translatableSize(r).texts > before, "SWOT texts counted");
  const model = {
    provider: "fake", model: "fake",
    async structuredJson(prompt) {
      const texts = JSON.parse(prompt.slice(prompt.lastIndexOf("\n\n") + 2));
      return { json: { texts: texts.map((t) => `EN ${t}`) } };
    },
  };
  const out = await translateResult(r, "en", model);
  assert(out.analysis.strengths[0].text.startsWith("EN "), "translated");
  assert(out.analysis.opportunities[0].impact === "high", "score kept");
  assert(out.analysis.strengths[0].sources[0].url === analysis.strengths[0].sources[0].url, "source kept");
  assert(r.analysis.strengths[0].text === analysis.strengths[0].text, "input not changed");
});

await check("translate and PDF: actions translated in order, shown under the item, escaped", async () => {
  const withActions = structuredClone(analysis);
  withActions.threats[0].actions = ["Önce sor.", "<b>Sonra</b> dene."];
  const model = { provider: "fake", model: "fake", async structuredJson(prompt) {
    const texts = JSON.parse(prompt.slice(prompt.lastIndexOf("\n\n") + 2));
    return { json: { texts: texts.map((t) => `EN ${t}`) } };
  } };
  const out = await translateResult({ ...report(), analysis: withActions }, "en", model);
  assert(out.analysis.threats[0].actions.join("|") === "EN Önce sor.|EN <b>Sonra</b> dene.", "translated");
  const html = buildReportHtml({ ...report(), analysis: withActions }, "tr");
  assert(html.includes("Ne yapmalı:") && html.includes("<li>Önce sor.</li>"), "steps in the PDF");
  assert(!html.includes("<b>Sonra</b>"), "escaped");
  assert(!buildReportHtml({ ...report(), analysis }, "tr").includes("Ne yapmalı:"), "older results: nothing");
});

await check("translate: analysisError message and no-SWOT line switch language", async () => {
  const r = { ...report(), missingData: [noAnalysisMessage("tr")], analysisError: { code: "UPSTREAM_TIMEOUT", message: "tr mesaj" } };
  const model = { provider: "fake", model: "fake", async structuredJson(prompt) {
    const texts = JSON.parse(prompt.slice(prompt.lastIndexOf("\n\n") + 2));
    return { json: { texts } };
  } };
  const out = await translateResult(r, "en", model);
  assert(out.missingData.includes(noAnalysisMessage("en")), "fixed line swapped");
  assert(out.analysisError.message !== "tr mesaj", "error message in English");
});

await check("PDF: SWOT quadrants, matrix grid and criteria; sources numbered", () => {
  const html = buildReportHtml({ ...report(), analysis }, "tr");
  for (const s of ["SWOT analizi", "Güçlü yönler", "Zayıf yönler", "Tehditler", "Fırsat ve risk matrisi", "table class=\"grid\"", IMPACT_CRITERIA.high.tr]) {
    assert(html.includes(s), `has ${s}`);
  }
  assert(html.includes('class="tag opp">F1') && html.includes('class="tag threat">T1'), "grid tags");
  assert(html.includes("https://example.org/4"), "SWOT source in bibliography");
  const en = buildReportHtml({ ...report(), analysis }, "en");
  assert(en.includes("Opportunity and risk matrix") && en.includes('tag opp">O1'), "English");
});

await check("PDF: escapes SWOT text; shows analysisError; no section when absent", () => {
  const evil = structuredClone(analysis);
  evil.strengths[0].text = "<script>alert(1)</script>";
  assert(!buildReportHtml({ ...report(), analysis: evil }, "tr").includes("<script>alert"), "escaped");
  const err = buildReportHtml({ ...report(), analysisError: { code: "UPSTREAM_TIMEOUT", message: "SWOT oluşturulamadı." } }, "tr");
  assert(err.includes("SWOT oluşturulamadı."), "error shown");
  assert(!buildReportHtml(report(), "tr").includes("SWOT analizi"), "no section");
});

console.log(failed === 0 ? "\nTüm SWOT kontrolleri geçti." : `\n${failed} kontrol başarısız.`);
process.exit(failed === 0 ? 0 : 1);
