// Offline checks for the competitor revenue lookup (strict source checks,
// single search, never breaking the competitor result). No Gemini call, no
// Tavily call, no API key, no quota.
//
//   node scripts/check-revenue.mjs

import { register } from "node:module";

register("./ts-hooks.mjs", import.meta.url);

const { normalizeRevenue, mentionsName, findFigureWindow } = await import(
  "../lib/research/agents/revenue/normalize.ts"
);
const { buildRevenueSearchQuery, buildRevenueStructuringPrompt, revenueTargets } = await import(
  "../lib/research/agents/revenue/prompts.ts"
);
const { addRevenueToCompetitors, isRevenueLookupEnabled, REVENUE_MAX_RESULTS } = await import(
  "../lib/research/agents/revenue/run.ts"
);
const { ResearchError } = await import("../lib/research/server/errors.ts");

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

const NOW = new Date("2026-12-04T12:00:00Z");
const src = (id, url, title, snippet) => ({ id, url, title, domain: new URL(url).hostname, snippet });

/** One competitor, one source, one model answer → that competitor's revenue. */
function one(name, source, item, now = NOW) {
  return normalizeRevenue({
    raw: { revenues: [{ companyId: "R1", found: true, kind: "reported", sourceIds: [source.id], ...item }] },
    names: [name],
    sources: [source],
    now,
  });
}

await check("reported figure with its year is shown", () => {
  const s = src("S1", "https://time.com/ttg", "Too Good To Go - TIME100 Companies",
    "Too Good To Go brought in revenue of $73.6 million in 2021, the company says.");
  const { revenues } = one("Too Good To Go", s, { value: "$73.6 million", year: "2021" });
  const r = revenues[0];
  assert(r && r.kind === "reported", `expected reported, got ${JSON.stringify(r)}`);
  assert(r.year === "2021", `year ${r.year}`);
  assert(r.sourceHost === "time.com", `host ${r.sourceHost}`);
  assert(r.sources.length === 1 && r.sources[0].url === s.url, "source link");
});

await check("year not in the source → year null (shown as 'year not stated')", () => {
  const s = src("S1", "https://example.org/a", "Too Good To Go profile",
    "Too Good To Go has annual revenue of $79 million according to the article.");
  const { revenues } = one("Too Good To Go", s, { value: "$79 million", year: "2023" });
  assert(revenues[0] && revenues[0].year === null, `year should be null: ${JSON.stringify(revenues[0])}`);
});

await check("model gives no year → year null, figure still shown", () => {
  const s = src("S1", "https://example.org/a", "Too Good To Go profile",
    "Too Good To Go revenue reached $79 million.");
  const { revenues } = one("Too Good To Go", s, { value: "$79 million", year: null });
  assert(revenues[0] && revenues[0].year === null && revenues[0].value === "$79 million", JSON.stringify(revenues[0]));
});

await check("a year after next year is never kept", () => {
  const s = src("S1", "https://example.org/a", "Food To Save",
    "Food To Save aims for revenue of R$220 million by 2030.");
  const { revenues } = one("Food To Save", s, { value: "R$220 million", year: "2030" });
  assert(revenues[0] && revenues[0].year === null, JSON.stringify(revenues[0]));
});

await check("similar name (Cirkul) never passes for Cirkula", () => {
  const s = src("S1", "https://prospeo.io/c/cirkul-revenue", "Cirkul revenue",
    "Cirkul annual revenue is estimated at $37.5 million.");
  const { revenues, missingData } = one("Cirkula", s, { value: "$37.5 million", year: null });
  assert(revenues[0] === null, `should be null: ${JSON.stringify(revenues[0])}`);
  assert(missingData.some((m) => m.includes("Cirkula")), "note for the dropped figure");
});

await check("funding round is not shown as revenue", () => {
  const s = src("S1", "https://example.org/fg", "Fazla Gıda raises funding",
    "Fazla Gıda raised €8.9 million in a Series A round led by investors.");
  const { revenues } = one("Fazla Gıda", s, { value: "€8.9 million", year: null });
  assert(revenues[0] === null, JSON.stringify(revenues[0]));
});

await check("'Salesforce' does not count as the revenue word 'sales'", () => {
  const s = src("S1", "https://techcrunch.com/rocket", "Rocket.new snags $15M",
    "Rocket.new raised $15M from Accel and Salesforce Ventures.");
  const { revenues } = one("Rocket.new", s, { value: "$15M", year: "2025" });
  assert(revenues[0] === null, JSON.stringify(revenues[0]));
});

await check("ARR next to the name is shown; Turkish/accents/dots in names match", () => {
  const s = src("S1", "https://techcrunch.com/rocket", "Vibe coding startup snags $15M",
    "Rocket.new, which says it has $4.5 million in ARR, raised $15M from Accel.");
  const { revenues } = one("Rocket.new", s, { value: "$4.5 million ARR", year: null });
  assert(revenues[0] && revenues[0].kind === "reported", JSON.stringify(revenues[0]));
  assert(mentionsName("Fazla Gıda", "FAZLA GIDA cirosu"), "Turkish dotless i / case");
  assert(mentionsName("Fazla Gıda", "fazla gida revenue"), "ascii spelling");
  assert(!mentionsName("Cirkul", "Cirkula revenue"), "whole-word match only");
});

await check("third-party estimator site → estimate with its host", () => {
  const s = src("S1", "https://www.zoominfo.com/c/fazla-gda/541611649", "Fazla Gıda - Overview",
    "Fazla Gıda has 120 employees and $14.3 million in revenue.");
  const { revenues } = one("Fazla Gıda", s, { value: "$14.3 million", year: null });
  assert(revenues[0] && revenues[0].kind === "estimate", JSON.stringify(revenues[0]));
  assert(revenues[0].sourceHost === "zoominfo.com", revenues[0].sourceHost);
});

await check("'expected to' in the source → estimate even if the model says reported", () => {
  const s = src("S1", "https://www.deseret.com/x", "Food To Save makes millions in Brazil",
    "Food To Save revenue is expected to pass $13 million in 2024.");
  const { revenues } = one("Food To Save", s, { value: "$13 million", year: "2024" });
  assert(revenues[0] && revenues[0].kind === "estimate" && revenues[0].year === "2024", JSON.stringify(revenues[0]));
});

await check("figure not in the excerpt → not shown", () => {
  const s = src("S1", "https://example.org/a", "Too Good To Go", "Too Good To Go revenue grew strongly.");
  const { revenues } = one("Too Good To Go", s, { value: "$162 million", year: null });
  assert(revenues[0] === null, JSON.stringify(revenues[0]));
});

await check("bare number without currency/unit → not shown", () => {
  const s = src("S1", "https://example.org/a", "Too Good To Go", "Too Good To Go revenue: 79 million.");
  const { revenues } = one("Too Good To Go", s, { value: "79 million", year: null });
  assert(revenues[0] === null, JSON.stringify(revenues[0]));
});

await check("no excerpt (Google grounding) → nothing can be checked, nothing shown", () => {
  const s = { id: "S1", url: "https://toogoodtogo.com/a", title: "Too Good To Go revenue $79 million", domain: "toogoodtogo.com" };
  const { revenues } = one("Too Good To Go", s, { value: "$79 million", year: null });
  assert(revenues[0] === null, JSON.stringify(revenues[0]));
});

await check("invented source id / found=false / missing entry → null", () => {
  const s = src("S1", "https://example.org/a", "Too Good To Go", "Too Good To Go revenue was $79 million.");
  const out = normalizeRevenue({
    raw: {
      revenues: [
        { companyId: "R1", found: true, value: "$79 million", year: null, kind: "reported", sourceIds: ["S9"] },
        { companyId: "R2", found: false, value: null, year: null, kind: "reported", sourceIds: [] },
      ],
    },
    names: ["Too Good To Go", "Other", "Third"],
    sources: [s],
    now: NOW,
  });
  assert(out.revenues.length === 3 && out.revenues.every((r) => r === null), JSON.stringify(out.revenues));
});

await check("figures go to the right competitor by R-id (not by array order)", () => {
  const a = src("S1", "https://example.org/a", "A", "Alpha Foods revenue was $5 million in 2024.");
  const b = src("S2", "https://example.org/b", "B", "Beta Books annual revenue of $2 million.");
  const out = normalizeRevenue({
    raw: {
      revenues: [
        { companyId: "R2", found: true, value: "$2 million", year: null, kind: "reported", sourceIds: ["S2"] },
        { companyId: "R1", found: true, value: "$5 million", year: "2024", kind: "reported", sourceIds: ["S1"] },
      ],
    },
    names: ["Alpha Foods", "Beta Books"],
    sources: [a, b],
    now: NOW,
  });
  assert(out.revenues[0]?.value === "$5 million" && out.revenues[1]?.value === "$2 million", JSON.stringify(out.revenues));
});

await check("name far from the figure in a list page → not shown", () => {
  const filler = " lorem ipsum".repeat(40);
  const s = src("S1", "https://example.org/list", "Top food apps",
    `Alpha Foods is a great app.${filler} Gamma Eats reported revenue of $9 million.`);
  const { revenues } = one("Alpha Foods", s, { value: "$9 million", year: null });
  assert(revenues[0] === null, JSON.stringify(revenues[0]));
});

await check("broken JSON shape → INVALID_AI_RESPONSE", () => {
  let code;
  try {
    normalizeRevenue({ raw: { foo: 1 }, names: ["A"], sources: [], now: NOW });
  } catch (err) {
    code = err.code;
  }
  assert(code === "INVALID_AI_RESPONSE", `code ${code}`);
});

await check("scale must match: $4.5 billion never backs $45 million (and the other way)", () => {
  const s = src("S1", "https://example.org/acme", "Acme profile", "Acme reported annual revenue of $4.5 billion in 2025.");
  assert(one("Acme", s, { value: "$45 million", year: "2025" }).revenues[0] === null, "45 million vs 4.5 billion");
  assert(one("Acme", s, { value: "$4.5 million", year: "2025" }).revenues[0] === null, "4.5 million vs 4.5 billion");
  assert(one("Acme", s, { value: "$4.5 billion", year: "2025" }).revenues[0] !== null, "exact figure passes");
  const t = src("S1", "https://example.org/acme", "Acme profile", "Acme revenue was $45 million last year.");
  assert(one("Acme", t, { value: "$4.5 million" }).revenues[0] === null, "4.5 vs 45 million");
});

await check("same amount written differently still matches", () => {
  const s = src("S1", "https://example.org/acme", "Acme profile", "Acme revenue: $73,600,000 (2021).");
  assert(one("Acme", s, { value: "$73.6 million", year: "2021" }).revenues[0] !== null, "73,600,000 = 73.6 million");
  const tr = src("S1", "https://example.org/acme", "Acme profili", "Acme'nin 2024 cirosu 1,2 milyar TL oldu.");
  assert(one("Acme", tr, { value: "1.2 billion TL", year: "2024" }).revenues[0] !== null, "1,2 milyar = 1.2 billion");
});

await check("funding round with 'sales' further away is not revenue (Mustafa Emir's case)", () => {
  const s = src("S1", "https://example.org/acme", "Acme raises Series B",
    "Acme raised $45 million in a Series B round led by Big Ventures, after two years of strong sales growth.");
  assert(one("Acme", s, { value: "$45 million" }).revenues[0] === null, "Series B");
  const v = src("S1", "https://example.org/acme", "Acme", "Acme sales team grew; the company is now valued at $45 million.");
  assert(one("Acme", v, { value: "$45 million" }).revenues[0] === null, "valuation closer than 'sales'");
  const y = src("S1", "https://example.org/acme", "Acme", "Acme 45 milyon TL yatırım aldı; satışları artıyor.");
  assert(one("Acme", y, { value: "45 milyon TL" }).revenues[0] === null, "Turkish yatırım");
});

await check("revenue word must be close to the figure (60 chars)", () => {
  const far = src("S1", "https://example.org/acme", "Acme",
    "Acme revenue details are in the annual filing published by the company for its shareholders, which lists $45 million.");
  assert(one("Acme", far, { value: "$45 million" }).revenues[0] === null, "far revenue word");
  const both = src("S1", "https://example.org/acme", "Acme",
    "Acme raised $20 million in 2023. Its annual revenue reached $45 million in 2025.");
  const r = one("Acme", both, { value: "$45 million", year: "2025" }).revenues[0];
  assert(r && r.kind === "reported" && r.year === "2025", JSON.stringify(r));
});

await check("company's own report is preferred over an estimator site (Otter case)", () => {
  const est = src("S1", "https://getlatka.com/companies/otter", "Otter revenue", "Otter.ai hit $100M ARR in 2025.");
  const own = src("S2", "https://otter.ai/blog/100m", "Otter.ai reaches $100M ARR", "Otter.ai today announced it has surpassed $100M in ARR in 2025.");
  const { revenues } = normalizeRevenue({
    raw: { revenues: [{ companyId: "R1", found: true, kind: "reported", value: "$100M ARR", year: "2025", sourceIds: ["S1", "S2"] }] },
    names: ["Otter.ai"], sources: [est, own], now: NOW,
  });
  const r = revenues[0];
  assert(r && r.kind === "reported" && r.sourceHost === "otter.ai", JSON.stringify(r));
  assert(r.sources[0].url === own.url && r.sources.length === 2, "own source first, both kept");
});

await check("findFigureWindow matches '4.5' with '$4.5M'", () => {
  assert(findFigureWindow("$4.5 million", "It has $4.5M ARR") !== null, "window");
});

await check("ONE search query with all names quoted; 'ciro' only for Türkiye", () => {
  const q = buildRevenueSearchQuery(["Too Good To Go", "Fazla Gıda", "Cirkula"], "turkiye");
  assert(q.includes('"Too Good To Go"') && q.includes('"Fazla Gıda"') && q.includes('"Cirkula"'), q);
  assert(q.includes("revenue") && q.includes("ciro"), q);
  assert(!buildRevenueSearchQuery(["A1"], "usa").includes("ciro"), "no ciro for usa");
});

await check("structuring prompt carries excerpts and ids, never URLs", () => {
  const p = buildRevenueStructuringPrompt(
    "notes",
    [src("S1", "https://secret.example/path", "T", "Alpha revenue $1 million")],
    revenueTargets(["Alpha"]),
  );
  assert(p.includes("S1:") && p.includes("R1: Alpha") && p.includes("Alpha revenue $1 million"), "content");
  assert(!p.includes("https://secret.example/path"), "URL leaked into prompt");
});

// --- run pipeline with a fake model ------------------------------------------

const baseResult = () => ({
  id: "x",
  request: { idea: "Gıda israfı uygulaması", targetMarket: "turkiye", analysisType: "quick" },
  status: "completed",
  dataOrigin: "ai-generated",
  summary: "s",
  competitors: [
    { id: "a", name: "Too Good To Go", description: "d", mainFeatures: [], pricing: null, sources: [], verification: "unverified" },
    { id: "b", name: "Cirkula", description: "d", mainFeatures: [], pricing: null, sources: [], verification: "unverified" },
  ],
  missingData: [],
  generatedAt: NOW.toISOString(),
  meta: { provider: "fake", searchQueries: ["q1", "q2"], tokenUsage: { totalTokens: 100 } },
});

function fakeModel({ json, structuredFails = 0, groundedError } = {}) {
  const calls = { grounded: [], structured: 0 };
  return {
    calls,
    provider: "fake",
    model: "fake",
    async groundedResearch(prompt, options) {
      calls.grounded.push(options);
      if (groundedError) throw groundedError;
      return {
        text: "notes",
        sources: [src("S1", "https://time.com/ttg", "Too Good To Go", "Too Good To Go revenue of $73.6 million in 2021.")],
        searchQueries: options.searchQueries,
        usage: { totalTokens: 10 },
      };
    },
    async structuredJson() {
      calls.structured++;
      if (calls.structured <= structuredFails) throw new ResearchError("INVALID_AI_RESPONSE", { logNote: "bad" });
      return { json, usage: { totalTokens: 5 } };
    },
  };
}

const goodJson = {
  revenues: [
    { companyId: "R1", found: true, value: "$73.6 million", year: "2021", kind: "reported", sourceIds: ["S1"] },
    { companyId: "R2", found: false, value: null, year: null, kind: "reported", sourceIds: [] },
  ],
};

await check("run: exactly ONE search, global (no country), 10 results; revenue attached", async () => {
  const model = fakeModel({ json: goodJson });
  const out = await addRevenueToCompetitors(baseResult(), model, NOW);
  assert(model.calls.grounded.length === 1, `grounded calls ${model.calls.grounded.length}`);
  const opts = model.calls.grounded[0];
  assert(opts.searchQueries.length === 1, `queries ${opts.searchQueries.length}`);
  assert(opts.country === undefined, "no country hint");
  assert(opts.maxResults === REVENUE_MAX_RESULTS, "max results");
  assert(out.competitors[0].revenue?.value === "$73.6 million", JSON.stringify(out.competitors[0].revenue));
  assert(out.competitors[1].revenue === null, "Cirkula → null (searched, not found)");
  assert(out.meta.searchQueries.length === 3, "revenue query added to meta");
  assert(out.meta.tokenUsage.totalTokens === 115, `tokens ${out.meta.tokenUsage.totalTokens}`);
});

await check("run: invalid JSON once → retried (no new search)", async () => {
  const model = fakeModel({ json: goodJson, structuredFails: 1 });
  const out = await addRevenueToCompetitors(baseResult(), model, NOW);
  assert(model.calls.grounded.length === 1 && model.calls.structured === 2, JSON.stringify(model.calls));
  assert(out.competitors[0].revenue, "revenue after retry");
});

await check("run: any failure keeps competitors (no revenue field) and adds a note", async () => {
  for (const model of [
    fakeModel({ groundedError: new ResearchError("QUOTA_EXCEEDED", { logNote: "432" }) }),
    fakeModel({ json: goodJson, structuredFails: 2 }),
  ]) {
    const out = await addRevenueToCompetitors(baseResult(), model, NOW);
    assert(out.competitors.length === 2, "competitors kept");
    assert(out.competitors.every((c) => !("revenue" in c)), "no revenue field when not searched");
    assert(out.missingData.some((m) => m.includes("ciro araması tamamlanamadı")), JSON.stringify(out.missingData));
  }
});

await check("run: all null → one 'not found' note; no competitors → no search", async () => {
  const out = await addRevenueToCompetitors(
    baseResult(),
    fakeModel({ json: { revenues: [] } }),
    NOW,
  );
  assert(out.competitors.every((c) => c.revenue === null), "all null");
  assert(out.missingData.some((m) => m.includes("cirosu web aramasında bulunamadı")), JSON.stringify(out.missingData));

  const empty = { ...baseResult(), competitors: [] };
  const model = fakeModel({ json: goodJson });
  await addRevenueToCompetitors(empty, model, NOW);
  assert(model.calls.grounded.length === 0, "no search without competitors");
});

await check("RESEARCH_REVENUE_LOOKUP=off turns it off; default on", () => {
  const before = process.env.RESEARCH_REVENUE_LOOKUP;
  delete process.env.RESEARCH_REVENUE_LOOKUP;
  assert(isRevenueLookupEnabled(), "default on");
  process.env.RESEARCH_REVENUE_LOOKUP = "off";
  assert(!isRevenueLookupEnabled(), "off");
  if (before === undefined) delete process.env.RESEARCH_REVENUE_LOOKUP;
  else process.env.RESEARCH_REVENUE_LOOKUP = before;
});

console.log(failed === 0 ? "\nTüm ciro kontrolleri geçti." : `\n${failed} ciro kontrolü BAŞARISIZ.`);
process.exit(failed === 0 ? 0 : 1);
