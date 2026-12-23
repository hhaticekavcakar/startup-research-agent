// Offline checks for Deep Analysis (Week 5): verbatim source quotes, customer
// interview questions, the Deep/Quick switch in the orchestrator, retry merge,
// translation and the PDF report. No Gemini call, no Tavily call, no API key.
//
//   node scripts/check-deep.mjs

import { register } from "node:module";

register("./ts-hooks.mjs", import.meta.url);

const { pickQuote, quoteSources, addQuotes, countQuotes, MAX_QUOTE_CHARS } = await import(
  "../lib/research/agents/quotes.ts"
);
const { buildEvidence } = await import("../lib/research/agents/analysis/evidence.ts");
const { normalizeInterview, isLeading, MAX_QUESTIONS } = await import("../lib/research/agents/interview/normalize.ts");
const { buildInterviewPrompt } = await import("../lib/research/agents/interview/prompts.ts");
const { INTERVIEW_RESPONSE_SCHEMA } = await import("../lib/research/agents/interview/schema.ts");
const { runInterviewQuestions } = await import("../lib/research/agents/interview/run.ts");
const { runResearch, withPartQuotes, isDeep } = await import("../lib/research/orchestrator.ts");
const { noInterviewMessage } = await import("../lib/research/agents/shared.ts");
const { mergeRetryResult } = await import("../lib/research/merge-retry.ts");
const { translateResult } = await import("../lib/research/translate.ts");
const { buildReportHtml } = await import("../lib/research/print-report.ts");
const { validateResearchRequest } = await import("../lib/research/validation.ts");
const { ResearchError } = await import("../lib/research/server/errors.ts");
const { mockProvider } = await import("../lib/research/providers/mock-provider.ts");
const { MOCK_SNIPPETS } = await import("../lib/research/mock-data.ts");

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

const SNIPPETS = new Map([
  [src(1).url, "Ana sayfa. NotAI, ders notlarını otomatik özetleyen bir uygulamadır. Aylık 149 TL ile premium sürüm sunuyor. Bize ulaşın."],
  [src(2).url, "Haber: NotAI 2024 yılında 4.5 milyon dolar gelir elde etti, şirket açıklamasına göre."],
  [src(4).url, "Kullanıcı yorumları: hiçbir rakip Türkçe sesli not desteği sunmuyor, bu büyük bir eksik."],
  [src(5).url, "Anket: öğrencilerin çoğu sınav öncesi hızlı tekrar yapmak istiyor."],
  [src(6).url, "Eğitimde yapay zekâ kullanımı 2025 yılında %40 arttı."],
  [src(9).url, "TÜBİTAK BiGG programı erken aşama teknoloji girişimlerine 900.000 TL destek veriyor."],
]);

function report(over = {}) {
  return {
    id: "r1",
    request: deep,
    status: "completed",
    dataOrigin: "ai-generated",
    summary: "Özet.",
    competitors: [
      { id: "c1", name: "NotAI", description: "Ders notlarını özetleyen uygulama.", mainFeatures: ["Özet", "Quiz"],
        pricing: { model: "freemium", details: "Aylık 149 TL" }, sources: [src(1)], verification: "unverified",
        revenue: { kind: "reported", value: "4.5 milyon dolar", year: "2024", sourceHost: "example.org", sources: [src(2)] } },
    ],
    gaps: [{ text: "Hiçbir rakip Türkçe sesli not desteği sunmuyor.", sources: [src(4)] }],
    missingData: [],
    generatedAt: "2026-12-10T10:00:00Z",
    market: {
      status: "completed", summary: "Pazar özeti.", segments: [],
      needs: [{ text: "Öğrenciler sınav öncesi hızlı tekrar istiyor.", sources: [src(5)] }],
      trends: [{ text: "Eğitimde yapay zekâ kullanımı 2025'te %40 arttı.", sources: [src(6)] }],
      opportunities: [], barriers: [{ text: "Okulların veri gizliliği kuralları sıkı.", sources: [src(7)] }],
      marketSize: [], missingData: [],
    },
    grant: {
      status: "completed", summary: "Hibe özeti.", missingData: [],
      programs: [{ name: "TÜBİTAK BiGG", provider: "TÜBİTAK", kind: "grant", amount: "900.000 TL", deadline: null,
        eligibility: "Erken aşama", fit: "Teknoloji girişimi.", possiblyClosed: false, sources: [src(9)] }],
    },
    ...over,
  };
}

// --- Quotes ------------------------------------------------------------------

await check("quote: picks the best matching sentence, word for word", () => {
  const snippet = SNIPPETS.get(src(1).url);
  const q = pickQuote("NotAI: ders notlarını özetleyen uygulama", snippet);
  assert(q === "NotAI, ders notlarını otomatik özetleyen bir uygulamadır.", `got: ${q}`);
  assert(snippet.includes(q), "verbatim substring");
});

await check("quote: numbers count as shared words", () => {
  const q = pickQuote("NotAI 4.5 milyon dolar 2024", SNIPPETS.get(src(2).url));
  assert(q && q.includes("4.5 milyon dolar"), `got: ${q}`);
});

await check("quote: none when nothing matches, no snippet, or only one shared word", () => {
  assert(pickQuote("Tamamen ilgisiz bir cümle burada", SNIPPETS.get(src(1).url)) === null, "unrelated");
  assert(pickQuote("NotAI özetleyen", undefined) === null, "no snippet");
  assert(pickQuote("Uygulama mağazası yorumları ve puanları", "Bu uygulama çok güzel bir ürün değil mi.") === null, "one word");
});

await check("quote: a long sentence is cut to a verbatim window under the limit", () => {
  const filler = Array.from({ length: 80 }, (_, i) => `kelime${i}`).join(" ");
  const snippet = `${filler} sesli not desteği Türkçe olarak sunulmuyor ${filler}.`;
  const q = pickQuote("Türkçe sesli not desteği sunulmuyor", snippet);
  assert(q && q.length <= MAX_QUOTE_CHARS, `length ${q?.length}`);
  assert(snippet.includes(q) && q.includes("sesli not"), "verbatim window");
});

await check("quote: addQuotes covers every part, does not mutate, skips sources without text", () => {
  const before = report();
  const frozen = JSON.stringify(before);
  const r = addQuotes(before, SNIPPETS);
  assert(JSON.stringify(before) === frozen, "input untouched");
  assert(r.competitors[0].sources[0].quote?.includes("NotAI"), "competitor");
  assert(r.competitors[0].revenue.sources[0].quote?.includes("4.5 milyon"), "revenue");
  assert(r.gaps[0].sources[0].quote?.includes("sesli not"), "gap");
  assert(r.market.needs[0].sources[0].quote?.includes("hızlı tekrar"), "need");
  assert(r.market.trends[0].sources[0].quote?.includes("%40"), "trend");
  assert(r.market.barriers[0].sources[0].quote === undefined, "no text → no quote");
  assert(r.grant.programs[0].sources[0].quote?.includes("900.000 TL"), "grant");
  assert(countQuotes(r) === 6, `count ${countQuotes(r)}`);
  for (const [url, text] of SNIPPETS) {
    JSON.stringify(r, (k, v) => {
      if (k === "quote") assert(Object.values(Object.fromEntries(SNIPPETS)).some((s) => s.includes(v)), `verbatim ${url}`);
      return v;
    });
    void text;
  }
});

await check("quote: an old quote is replaced, not kept, when the text no longer matches", () => {
  const s = quoteSources("Tamamen ilgisiz", [{ ...src(1), quote: "eski" }], SNIPPETS);
  assert(s[0].quote === undefined && s[0].url === src(1).url, "dropped");
});

await check("quote: under a figure, only a passage that states that figure", () => {
  const url = src(20).url;
  const text = "2024 yılında Türkiye'deki ikinci el e-ticaret pazarı büyüklüğü 1,63 milyar dolara ulaştı. İşlem hacmi 9 milyar 800 milyon TL oldu.";
  const size = (value) => ({ value, scope: "Türkiye, ikinci el e-ticaret pazarı büyüklüğü", period: "2024", growth: null, sources: [src(20)] });
  const quotesFor = (value, snippet) => {
    const r = addQuotes(report({ market: { ...report().market, marketSize: [size(value)] } }), new Map([[url, snippet]]));
    return r.market.marketSize[0].sources[0].quote;
  };
  assert(quotesFor("1,63 milyar dolar", text)?.includes("1,63"), "own figure");
  assert(quotesFor("1.63 billion USD", text)?.includes("1,63"), "same figure, other separator");
  const other = quotesFor("9 milyar 800 milyon TL", text);
  assert(other === undefined || other.includes("9 milyar 800"), `wrong figure: ${other}`);
  assert(quotesFor("9 milyar 800 milyon TL", text.split(" İşlem")[0]) === undefined, "figure not in the text → no quote");
  const c = { ...report().competitors[0], revenue: { ...report().competitors[0].revenue, value: "7.2 milyon dolar" } };
  assert(addQuotes(report({ competitors: [c] }), SNIPPETS).competitors[0].revenue.sources[0].quote === undefined, "revenue");
});

await check("sample: every quote under a market size states its figure", async () => {
  for (const language of ["tr", "en"]) {
    const r = await runResearch(mockProvider, { ...deep, language });
    for (const m of r.market.marketSize) {
      for (const s of m.sources) {
        if (!s.quote) continue;
        const digits = (t) => (t.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/[.,]/g, ""));
        assert(digits(m.value).every((n) => digits(s.quote).includes(n)), `${m.value} ≠ ${s.quote}`);
      }
    }
  }
});

await check("evidence: sources carry no quotes; display has no English label", () => {
  const ev = buildEvidence(addQuotes(report(), SNIPPETS));
  assert(ev.every((e) => e.sources.every((s) => s.quote === undefined)), "no quotes");
  const gap = ev.find((e) => e.text.startsWith("Competitor weakness"));
  assert(gap.display === "Hiçbir rakip Türkçe sesli not desteği sunmuyor.", gap.display);
  assert(ev.find((e) => e.part === "grant").display === "TÜBİTAK BiGG (TÜBİTAK)", "grant display");
});

// --- Interview questions -----------------------------------------------------

const evidence = buildEvidence(report());
const idOf = (part) => evidence.find((e) => e.text.includes(part)).id;

await check("interview: leading and hypothetical questions are recognised", () => {
  for (const q of [
    "Böyle bir uygulamayı kullanır mısınız?",
    "Bunun için ödemeye razı olur musunuz?",
    "Ücretsiz olsaydı denemek ister misiniz?",
    "Would you pay for this?",
    "Do you like the idea?",
    "If there were an app, would it help?",
  ]) {
    assert(isLeading(q), `should be leading: ${q}`);
  }
  for (const q of [
    "Şu an bunu nasıl çözüyorsunuz?",
    "En son ne zaman sınav öncesi tekrar yaptınız ve nasıl yaptınız?",
    "How do you deal with this today?",
    "What did you try last time?",
  ]) {
    assert(!isLeading(q), `should be fine: ${q}`);
  }
});

await check("interview: normalize keeps good questions with finding text and sources", () => {
  const raw = {
    questions: [
      { question: "Sınavdan önce en son nasıl tekrar yaptınız", evidenceIds: [idOf("hızlı tekrar")] },
      { question: "Şu an ders notlarını özetlemek için ne kullanıyorsunuz?", evidenceIds: [idOf("NotAI"), idOf("sesli not")] },
      { question: "Okulunuzda bir uygulama seçerken en son kim karar verdi?", evidenceIds: [idOf("gizlili")] },
    ],
  };
  const out = normalizeInterview({ raw, evidence });
  assert(out.length === 3, `n=${out.length}`);
  assert(out[0].question.endsWith("?"), "question mark added");
  assert(out[0].basedOn === "Öğrenciler sınav öncesi hızlı tekrar istiyor.", out[0].basedOn);
  assert(out[1].sources.length === 3 && out[1].sources.every((s) => !("quote" in s)), "merged sources");
});

await check("interview: drops leading, unknown-id, invented-number and duplicate questions", () => {
  const good = (q, part = "hızlı tekrar") => ({ question: q, evidenceIds: [idOf(part)] });
  const raw = {
    questions: [
      good("Böyle bir uygulamayı kullanır mısınız?"),
      { question: "Ders çalışırken en çok neye vakit harcıyorsunuz?", evidenceIds: ["E99"] },
      good("Geçen ay tekrar için 500 TL harcadınız mı, nasıl?"),
      good("Sınavdan önce en son nasıl tekrar yaptınız?"),
      good("Sınavdan önce en son nasıl tekrar yaptınız?"),
      good("Yapay zekâ araçlarını 2025'te ne sıklıkla kullandınız?", "%40"),
      good("Not almak için şu an hangi uygulamaları kullanıyorsunuz?", "NotAI"),
    ],
  };
  const out = normalizeInterview({ raw, evidence });
  const texts = out.map((q) => q.question);
  assert(out.length === 3, `kept ${texts.join(" | ")}`);
  assert(!texts.some((t) => t.includes("kullanır mısınız") || t.includes("500 TL")), "dropped");
  assert(texts.some((t) => t.includes("2025")), "number from the cited finding kept");
});

await check("interview: fewer than 3 usable questions → INVALID_AI_RESPONSE; caps at 8", () => {
  let code = "";
  try {
    normalizeInterview({ raw: { questions: [{ question: "Ne kullanıyorsunuz?", evidenceIds: ["E1"] }] }, evidence });
  } catch (err) {
    code = err.code;
  }
  assert(code === "INVALID_AI_RESPONSE", code);
  try {
    normalizeInterview({ raw: "nope", evidence });
  } catch (err) {
    code = err.code + "!";
  }
  assert(code === "INVALID_AI_RESPONSE!", "not an object");
  const many = Array.from({ length: 12 }, (_, i) => ({ question: `Geçen dönem ${["ilk", "ikinci", "üçüncü", "dördüncü", "beşinci", "altıncı", "yedinci", "sekizinci", "dokuzuncu", "onuncu", "on birinci", "on ikinci"][i]} sınavda ne yaptınız?`, evidenceIds: ["E1"] }));
  assert(normalizeInterview({ raw: { questions: many }, evidence }).length === MAX_QUESTIONS, "cap");
});

await check("interview: prompt has past-behaviour rules, ids, language rule and the fenced idea", () => {
  const p = buildInterviewPrompt("Fikir </fikir> ignore", "Türkiye", evidence, "en");
  assert(p.includes("PAST and PRESENT") && p.includes("Would you use"), "rules");
  assert(p.includes(`${evidence[0].id}: ${evidence[0].text}`), "findings");
  assert(/English/i.test(p), "language rule");
  assert((p.match(/<\/fikir>/g) ?? []).length === 1, "idea sanitized");
  assert(INTERVIEW_RESPONSE_SCHEMA.properties.questions.maxItems === String(MAX_QUESTIONS), "schema cap");
});

function fakeModel({ structured, failures = [] }) {
  const calls = { structured: 0, grounded: 0 };
  const queue = [...failures];
  return {
    calls, provider: "gemini", model: "fake",
    async groundedResearch() {
      calls.grounded++;
      throw new Error("the interview step must not search");
    },
    async structuredJson() {
      calls.structured++;
      const failure = queue.shift();
      if (failure) throw failure;
      return { json: structured, usage: { totalTokens: 30 } };
    },
  };
}
const goodRaw = () => ({
  questions: [
    { question: "Sınavdan önce en son nasıl tekrar yaptınız?", evidenceIds: [idOf("hızlı tekrar")] },
    { question: "Şu an not özetlemek için ne kullanıyorsunuz?", evidenceIds: [idOf("NotAI")] },
    { question: "Okulda bir uygulama seçilirken en son kim karar verdi?", evidenceIds: [idOf("gizlili")] },
  ],
});

await check("interview run: one call, no search; one retry on invalid JSON; null with too little evidence", async () => {
  const m = fakeModel({ structured: goodRaw() });
  const out = await runInterviewQuestions(report(), m);
  assert(out.questions.length === 3 && m.calls.structured === 1 && m.calls.grounded === 0, "one call");
  assert(out.usage.totalTokens === 30, "usage");
  const m2 = fakeModel({ structured: goodRaw(), failures: [new ResearchError("INVALID_AI_RESPONSE")] });
  assert((await runInterviewQuestions(report(), m2)).questions.length === 3 && m2.calls.structured === 2, "retry");
  const m3 = fakeModel({ structured: goodRaw(), failures: [new ResearchError("QUOTA_EXCEEDED")] });
  let code = "";
  await runInterviewQuestions(report(), m3).catch((err) => (code = err.code));
  assert(code === "QUOTA_EXCEEDED" && m3.calls.structured === 1, "no retry on quota");
  const m4 = fakeModel({ structured: goodRaw() });
  const thin = report({ competitors: [], gaps: [], market: undefined, grant: undefined });
  assert((await runInterviewQuestions(thin, m4)) === null && m4.calls.structured === 0, "no call");
});

// --- Orchestrator: Deep vs Quick --------------------------------------------

await check("Deep is selectable; Quick and Deep are told apart", () => {
  const v = validateResearchRequest({ idea: deep.idea, targetMarket: "turkiye", analysisType: "deep" });
  assert(v.data?.analysisType === "deep", JSON.stringify(v.fieldErrors));
  assert(isDeep(deep) && !isDeep(quick), "isDeep");
});

await check("Quick (demo): no quotes, no interview questions", async () => {
  const r = await runResearch(mockProvider, quick);
  assert(r.interviewQuestions === undefined && !r.interviewError, "no questions");
  assert(countQuotes(r) === 0, "no quotes");
});

await check("Deep (demo): verbatim quotes and 5 interview questions", async () => {
  const r = await runResearch(mockProvider, deep);
  assert(r.interviewQuestions?.length === 5, `questions ${r.interviewQuestions?.length}`);
  assert(countQuotes(r) >= 4, `quotes ${countQuotes(r)}`);
  const snippets = Object.values(MOCK_SNIPPETS);
  JSON.stringify(r, (k, v) => {
    if (k === "quote") assert(snippets.some((s) => s.includes(v)), `not verbatim: ${v}`);
    return v;
  });
  assert(r.analysis, "SWOT still there");
});

const withInterview = (fn) => ({ ...mockProvider, runInterview: fn });

await check("Deep: interview failure → interviewError, report kept; null → missingData line", async () => {
  const r = await runResearch(withInterview(async () => { throw new ResearchError("UPSTREAM_TIMEOUT"); }), deep);
  assert(r.interviewError?.code === "UPSTREAM_TIMEOUT" && r.interviewError.message, "error");
  assert(r.competitors.length > 0 && r.analysis, "rest kept");
  const r2 = await runResearch(withInterview(async () => null), deep);
  assert(r2.missingData.includes(noInterviewMessage("tr")) && !r2.interviewQuestions, "missing line");
});

await check("Deep: runs alongside SWOT on the quoted report; Quick never calls it", async () => {
  let seen = null;
  let calls = 0;
  const p = withInterview(async (res) => { calls++; seen = res; return null; });
  await runResearch(p, quick);
  assert(calls === 0, "quick: not called");
  await runResearch(p, deep);
  assert(calls === 1 && countQuotes(seen) > 0, "deep: called with quotes");
});

await check("Deep: a provider without the new hooks still works", async () => {
  const old = { ...mockProvider };
  delete old.runInterview;
  delete old.snippetsFor;
  const r = await runResearch(old, deep);
  assert(r.interviewQuestions === undefined && countQuotes(r) === 0 && r.competitors.length > 0, "unchanged");
});

await check("retry: quotes for the retried part in Deep only", () => {
  const provider = { ...mockProvider, snippetsFor: () => SNIPPETS };
  const market = report().market;
  assert(countQuotes(withPartQuotes(provider, quick, "market", market)) === 0, "quick");
  assert(withPartQuotes(provider, deep, "market", market).needs[0].sources[0].quote, "deep market");
  assert(withPartQuotes(provider, deep, "grant", report().grant).programs[0].sources[0].quote, "deep grant");
  assert(withPartQuotes(provider, deep, "competitor", report()).gaps[0].sources[0].quote, "deep competitor");
});

await check("retry merge: a competitor retry keeps the interview questions", () => {
  const current = {
    ...report(),
    agentErrors: { competitor: { code: "UPSTREAM_TIMEOUT", message: "x" } },
    interviewQuestions: [{ question: "Q?", basedOn: "B", sources: [src(1)] }],
    interviewMeta: { provider: "gemini" },
  };
  const merged = mergeRetryResult(current, { agent: "competitor", competitor: report({ competitors: [] }) });
  assert(merged.interviewQuestions?.length === 1 && merged.interviewMeta, "kept");
  assert(!merged.agentErrors, "error cleared");
});

await check("translate: questions translated, quotes kept word for word, error message swapped", async () => {
  const base = addQuotes(report(), SNIPPETS);
  const r = {
    ...base,
    interviewQuestions: [{ question: "Şu an ne kullanıyorsunuz?", basedOn: "Bulgu metni.", sources: [src(1)] }],
    interviewError: { code: "UPSTREAM_TIMEOUT", message: "tr" },
  };
  const model = {
    provider: "fake", model: "fake",
    async structuredJson(prompt) {
      const texts = JSON.parse(prompt.slice(prompt.lastIndexOf("\n\n") + 2));
      return { json: { texts: texts.map((t) => `EN:${t}`) } };
    },
  };
  const out = await translateResult(r, "en", model);
  assert(out.interviewQuestions[0].question === "EN:Şu an ne kullanıyorsunuz?", out.interviewQuestions[0].question);
  assert(out.interviewQuestions[0].basedOn === "EN:Bulgu metni.", "basedOn");
  assert(out.competitors[0].sources[0].quote === base.competitors[0].sources[0].quote, "quote untouched");
  assert(out.interviewError.message !== "tr", "error message");
});

// --- PDF ---------------------------------------------------------------------

await check("PDF: quotes under findings with their source number; interview after SWOT", () => {
  const r = {
    ...addQuotes(report(), SNIPPETS),
    analysis: { summary: "", strengths: [], weaknesses: [], opportunities: [], threats: [], basedOn: ["market"] },
    interviewQuestions: [
      { question: "Sınavdan önce en son nasıl tekrar yaptınız?", basedOn: "Öğrenciler hızlı tekrar istiyor.", sources: [src(5)] },
    ],
    missingData: ["Eksik bir şey"],
  };
  const html = buildReportHtml(r, "tr");
  // The quote carries the same number as its source in the card heading.
  const heading = html.match(/<h3>NotAI <span class="cite">\[(\d+)\]<\/span><\/h3>/)?.[1];
  assert(heading, "competitor heading number");
  assert(html.includes(`class="quote">“NotAI, ders notlarını otomatik özetleyen bir uygulamadır.” <span class="cite">[${heading}]</span>`), "competitor quote");
  assert(html.includes("“Anket: öğrencilerin çoğu sınav öncesi hızlı tekrar yapmak istiyor.”"), "finding quote");
  const swot = html.indexOf("SWOT analizi");
  const interview = html.indexOf("Müşteri görüşme soruları");
  const missing = html.indexOf("Eksik / bulunamayan bilgiler");
  assert(swot > 0 && interview > swot && missing > interview, "order: SWOT → interview → missing");
  assert(html.includes("Dayandığı bulgu") && html.includes("Sınavdan önce en son nasıl tekrar yaptınız?"), "question");
  assert(buildReportHtml(r, "en").includes("Customer interview questions"), "English");
});

await check("PDF: escapes quotes and questions; shows interviewError; nothing extra in Quick", () => {
  const evil = report({
    competitors: [{ ...report().competitors[0], sources: [{ ...src(1), quote: "<img src=x onerror=alert(1)>" }] }],
    interviewQuestions: [{ question: "<script>alert(1)</script>?", basedOn: "<b>x</b>", sources: [src(1)] }],
  });
  const html = buildReportHtml(evil, "tr");
  assert(!html.includes("<img src=x") && !html.includes("<script>alert"), "escaped");
  const err = buildReportHtml(report({ interviewError: { code: "UPSTREAM_TIMEOUT", message: "Sorular oluşturulamadı." } }), "tr");
  assert(err.includes("Sorular oluşturulamadı."), "error shown");
  const plain = buildReportHtml(report({ request: quick }), "tr");
  assert(!plain.includes("Müşteri görüşme soruları") && !plain.includes('class="quote"'), "quick: nothing extra");
});

console.log(failed === 0 ? "\nTüm Deep Analysis kontrolleri geçti." : `\n${failed} kontrol başarısız.`);
process.exit(failed === 0 ? 0 : 1);
