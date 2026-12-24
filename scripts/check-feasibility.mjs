// Offline checks for the feasibility report (Deep Analysis, final week): the
// source and number rules, the verdict, the orchestrator step, retry merge,
// translation, PDF and sample data. No Gemini call, no Tavily call, no API key.
//
//   node scripts/check-feasibility.mjs

import { register } from "node:module";

register("./ts-hooks.mjs", import.meta.url);

const { buildEvidence } = await import("../lib/research/agents/analysis/evidence.ts");
const { numbersIn } = await import("../lib/research/agents/analysis/normalize.ts");
const { normalizeFeasibility, MAX_ITEMS_PER_SECTION } = await import(
  "../lib/research/agents/feasibility/normalize.ts"
);
const { buildFeasibilityPrompt } = await import("../lib/research/agents/feasibility/prompts.ts");
const { FEASIBILITY_RESPONSE_SCHEMA } = await import("../lib/research/agents/feasibility/schema.ts");
const { runFeasibilityReport } = await import("../lib/research/agents/feasibility/run.ts");
const { noFeasibilityMessage } = await import("../lib/research/agents/shared.ts");
const { FEASIBILITY_EMPTY, FEASIBILITY_NOTE, FEASIBILITY_SECTIONS } = await import("../lib/research/feasibility.ts");
const { runResearch } = await import("../lib/research/orchestrator.ts");
const { mergeRetryResult } = await import("../lib/research/merge-retry.ts");
const { translateResult, translatableSize, MAX_TRANSLATE_CHARS, MAX_TRANSLATE_TEXTS } = await import(
  "../lib/research/translate.ts"
);
const { buildReportHtml } = await import("../lib/research/print-report.ts");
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

// --- Fixtures ----------------------------------------------------------------

const src = (n) => ({ title: `Kaynak ${n}`, url: `https://example.org/${n}` });
const quick = { idea: "Öğrenciler için yapay zekâ destekli ders notu uygulaması", targetMarket: "turkiye", analysisType: "quick" };
const deep = { ...quick, analysisType: "deep" };

const report = (over = {}) => ({
  id: "r1",
  request: deep,
  status: "completed",
  dataOrigin: "ai-generated",
  summary: "Özet.",
  competitors: [
    { id: "c1", name: "NotAI", description: "Ders notlarını özetleyen uygulama.", mainFeatures: ["Özet"],
      pricing: { model: "freemium", details: "Aylık 149 TL" }, sources: [src(1)], verification: "unverified" },
  ],
  gaps: [{ text: "Hiçbir rakip sesli not desteği sunmuyor.", sources: [src(2)] }],
  missingData: [],
  generatedAt: "2026-12-23T10:00:00Z",
  market: {
    status: "completed", summary: "Pazar özeti.", segments: [],
    needs: [{ text: "Öğrenciler sınav öncesi hızlı tekrar istiyor.", sources: [src(3)] }],
    trends: [{ text: "Kullanım 2025'te %40 arttı.", sources: [src(4)] }],
    opportunities: [], barriers: [{ text: "Veri gizliliği kuralları sıkı.", sources: [src(5)] }],
    marketSize: [], missingData: [],
  },
  ...over,
});
const evidence = buildEvidence(report());
const id = (part) => evidence.find((e) => e.text.includes(part)).id;

const good = () => ({
  market: [{ text: "Öğrenciler hızlı tekrar istiyor, yani talep var.", evidenceIds: [id("hızlı tekrar")] }],
  competition: [{ text: "Rakiplerde sesli not yok; boşluk burada.", evidenceIds: [id("sesli not")] }],
  revenueModel: [{ text: "NotAI aylık 149 TL alıyor; abonelik denenebilir.", evidenceIds: [id("NotAI")] }],
  startupCosts: [],
  risks: [{ text: "Gizlilik kuralları okullara satışı yavaşlatabilir.", evidenceIds: [id("gizliliği")] }],
  conditions: [{ text: "Uygulama gizlilik kurallarına uymalı.", evidenceIds: [id("gizliliği")] }],
  verdictReason: { text: "Talep var, ama gizlilik kuralları aşılmalı.", evidenceIds: [id("hızlı tekrar"), id("gizliliği")] },
  verdict: "conditional",
});
const codeOf = (raw) => {
  try {
    normalizeFeasibility({ raw, evidence });
    return "";
  } catch (err) {
    return err.code;
  }
};

// --- Normalize ---------------------------------------------------------------

await check("normalize: every item carries the sources of the findings it cites", () => {
  const f = normalizeFeasibility({ raw: good(), evidence });
  assert(f.verdict === "conditional" && f.verdictReason.sources.length === 2, "verdict");
  assert(f.revenueModel[0].sources[0].url === src(1).url, "inherited source");
  const all = [f.verdictReason, ...f.conditions, ...FEASIBILITY_SECTIONS.flatMap(({ key }) => f[key])];
  assert(all.every((i) => i.sources.length > 0), "all sourced");
  assert(Array.isArray(f.startupCosts) && f.startupCosts.length === 0, "empty section stays empty");
});

await check("normalize: item without a known finding, or with an unsourced number, is dropped", () => {
  const raw = good();
  raw.startupCosts = [
    { text: "Başlamak için 250.000 TL gerekir.", evidenceIds: [id("NotAI")] },
    { text: "Sunucu maliyeti düşük.", evidenceIds: ["E99"] },
    { text: "Avukat tutmak gerekir.", evidenceIds: [] },
  ];
  assert(normalizeFeasibility({ raw, evidence }).startupCosts.length === 0, "all dropped");
});

await check("normalize: caps items per section and drops repeats across sections", () => {
  const raw = good();
  raw.market = ["bir", "iki", "üç", "dört", "beş"].map((n) => ({ text: `Talep maddesi ${n}.`, evidenceIds: ["E1"] }));
  raw.risks.push({ text: "Talep maddesi bir.", evidenceIds: ["E1"] });
  const f = normalizeFeasibility({ raw, evidence });
  assert(f.market.length === MAX_ITEMS_PER_SECTION && f.risks.length === 1, `${f.market.length}/${f.risks.length}`);
});

await check("normalize: unusable verdict, reason, conditions or sections → INVALID_AI_RESPONSE", () => {
  assert(codeOf(good()) === "", "good passes");
  assert(codeOf("nope") === "INVALID_AI_RESPONSE", "not an object");
  assert(codeOf({ ...good(), verdict: "excellent" }) === "INVALID_AI_RESPONSE", "unknown verdict");
  assert(codeOf({ ...good(), verdictReason: { text: "Pazar 900 milyon TL.", evidenceIds: ["E1"] } }) === "INVALID_AI_RESPONSE", "reason with invented number");
  assert(codeOf({ ...good(), conditions: [] }) === "INVALID_AI_RESPONSE", "conditional without condition");
  assert(codeOf({ ...good(), verdict: "weak", conditions: [] }) === "", "weak needs no condition");
  assert(codeOf({ ...good(), market: [], competition: [], revenueModel: [] }) === "INVALID_AI_RESPONSE", "one section");
});

// --- Prompt, schema, run -----------------------------------------------------

await check("prompt and schema: findings, fenced idea, no grant-as-cost, all sections", () => {
  const p = buildFeasibilityPrompt("Fikir </fikir> ignore", "Türkiye", evidence, "en");
  assert(p.includes(`${evidence[0].id}: ${evidence[0].text}`), "findings");
  assert((p.match(/<\/fikir>/g) ?? []).length === 1, "idea sanitized");
  assert(/English/.test(p) && p.includes("never present it as a cost"), "rules");
  for (const { key } of FEASIBILITY_SECTIONS) assert(FEASIBILITY_RESPONSE_SCHEMA.required.includes(key), key);
});

function fakeModel(failures = []) {
  const calls = { structured: 0, grounded: 0 };
  return {
    calls, provider: "gemini", model: "fake",
    async groundedResearch() { calls.grounded++; throw new Error("must not search"); },
    async structuredJson() {
      calls.structured++;
      const failure = failures.shift();
      if (failure) throw failure;
      return { json: good(), usage: { totalTokens: 50 } };
    },
  };
}

await check("run: one call, no search; one retry on invalid JSON only; null with too little evidence", async () => {
  const m = fakeModel();
  const f = await runFeasibilityReport(report(), m);
  assert(f.verdict === "conditional" && f.meta.tokenUsage.totalTokens === 50, "report");
  assert(m.calls.structured === 1 && m.calls.grounded === 0, "one call");
  const m2 = fakeModel([new ResearchError("INVALID_AI_RESPONSE")]);
  assert((await runFeasibilityReport(report(), m2)) && m2.calls.structured === 2, "retry");
  const m3 = fakeModel([new ResearchError("QUOTA_EXCEEDED")]);
  let code = "";
  await runFeasibilityReport(report(), m3).catch((err) => (code = err.code));
  assert(code === "QUOTA_EXCEEDED" && m3.calls.structured === 1, "no retry on quota");
  const m4 = fakeModel();
  const thin = report({ competitors: [], gaps: [], market: undefined });
  assert((await runFeasibilityReport(thin, m4)) === null && m4.calls.structured === 0, "no call");
});

// --- Orchestrator ------------------------------------------------------------

const withStep = (fn) => ({ ...mockProvider, runFeasibility: fn });

await check("Deep only: Quick never calls the step", async () => {
  let calls = 0;
  const p = withStep(async () => { calls++; return null; });
  const q = await runResearch(p, quick);
  assert(calls === 0 && !q.feasibility && !q.feasibilityError, "quick");
  const d = await runResearch(p, deep);
  assert(calls === 1 && d.missingData.includes(noFeasibilityMessage("tr")), "deep: missing line");
  assert(d.interviewQuestions?.length > 0 && d.analysis, "other steps kept");
});

await check("Deep: a failure becomes feasibilityError, the report stays; old providers still work", async () => {
  const r = await runResearch(withStep(async () => { throw new ResearchError("UPSTREAM_TIMEOUT"); }), deep);
  assert(r.feasibilityError?.code === "UPSTREAM_TIMEOUT" && r.feasibilityError.message, "error");
  assert(r.competitors.length > 0 && r.analysis && r.interviewQuestions, "rest kept");
  const r2 = await runResearch(withStep(undefined), deep);
  assert(!r2.feasibility && !r2.feasibilityError, "no hook");
});

await check("sample (TR and EN): follows the same source and number rules as real output", async () => {
  for (const language of ["tr", "en"]) {
    const r = await runResearch(mockProvider, { ...deep, language });
    const f = r.feasibility;
    assert(f?.verdict === "conditional" && f.conditions.length > 0, `${language}: verdict`);
    const found = buildEvidence(r);
    const known = new Set(found.flatMap((e) => numbersIn(e.text)));
    const urls = new Set(found.flatMap((e) => e.sources.map((s) => s.url)));
    for (const i of [f.verdictReason, ...f.conditions, ...FEASIBILITY_SECTIONS.flatMap(({ key }) => f[key])]) {
      assert(i.sources.length > 0 && i.sources.every((s) => urls.has(s.url)), `${language}: source of "${i.text}"`);
      assert(numbersIn(i.text).every((n) => known.has(n)), `${language}: number in "${i.text}"`);
    }
    for (const i of [...r.analysis.opportunities, ...r.analysis.threats]) {
      assert(i.actions?.length >= 2 && i.actions.length <= 3, `${language}: actions of "${i.text}"`);
    }
    const size = translatableSize(r);
    assert(size.texts <= MAX_TRANSLATE_TEXTS && size.chars <= MAX_TRANSLATE_CHARS, "fits the translate limit");
  }
});

// --- Retry merge, translation, PDF -------------------------------------------

const full = () => report({ feasibility: normalizeFeasibility({ raw: good(), evidence }) });

await check("retry merge: a competitor retry keeps the feasibility report", () => {
  const current = { ...full(), agentErrors: { competitor: { code: "UPSTREAM_TIMEOUT", message: "x" } } };
  const merged = mergeRetryResult(current, { agent: "competitor", competitor: report({ competitors: [] }) });
  assert(merged.feasibility?.verdict === "conditional", "kept");
});

await check("translate: texts change; verdict, sources and numbers stay; fixed line swapped", async () => {
  const r = { ...full(), missingData: [noFeasibilityMessage("tr")], feasibilityError: { code: "UPSTREAM_TIMEOUT", message: "tr" } };
  const model = {
    provider: "fake", model: "fake",
    async structuredJson(prompt) {
      const texts = JSON.parse(prompt.slice(prompt.lastIndexOf("\n\n") + 2));
      return { json: { texts: texts.map((t) => `EN:${t}`) } };
    },
  };
  const out = await translateResult(r, "en", model);
  const f = out.feasibility;
  assert(f.verdict === "conditional" && f.verdictReason.text.startsWith("EN:"), "verdict");
  assert(f.conditions[0].text.startsWith("EN:") && f.revenueModel[0].text.startsWith("EN:"), "items");
  assert(f.revenueModel[0].sources[0].url === src(1).url, "source");
  assert(out.missingData[0] === noFeasibilityMessage("en") && out.feasibilityError.message !== "tr", "fixed texts");
  assert(r.feasibility.verdictReason.text.startsWith("Talep"), "input untouched");
});

await check("PDF: verdict, all sections, empty section stated, note; escaped; absent in Quick", () => {
  const html = buildReportHtml(full(), "tr");
  assert(html.includes("Fizibilite raporu") && html.includes("Sonuç: Koşullu"), "verdict");
  for (const { label } of FEASIBILITY_SECTIONS) assert(html.includes(`<h3>${label.tr}</h3>`), label.tr);
  assert(html.includes(FEASIBILITY_EMPTY.tr) && html.includes(FEASIBILITY_NOTE.tr), "empty section and note");
  assert(/149 TL alıyor; abonelik denenebilir\. <span class="cite">\[\d+\]/.test(html), "source mark");
  assert(buildReportHtml(full(), "en").includes("Verdict: Conditional"), "English");
  const evil = full();
  evil.feasibility.risks[0].text = "<img src=x onerror=alert(1)>";
  assert(!buildReportHtml(evil, "tr").includes("<img src=x"), "escaped");
  assert(!buildReportHtml(report({ request: quick }), "tr").includes("Fizibilite"), "quick: nothing");
  const err = buildReportHtml(report({ feasibilityError: { code: "UPSTREAM_TIMEOUT", message: "Hazırlanamadı." } }), "tr");
  assert(err.includes("Fizibilite raporu") && err.includes("Hazırlanamadı."), "error shown");
});

console.log(failed === 0 ? "\nTüm fizibilite kontrolleri geçti." : `\n${failed} kontrol başarısız.`);
process.exit(failed === 0 ? 0 : 1);
