// Checks for the "Tekrar dene" feature (re-run one agent without a new web search).
// Run: node scripts/check-retry.mjs  (no API keys, no network)
import { register } from "node:module";

register("./ts-hooks.mjs", import.meta.url);
process.env.RETRY_SIGNING_SECRET = "test-secret-1234567890-abcdef";

const { issueRetryToken, verifyRetryToken, issueStepToken, verifyStepToken } = await import("../lib/research/server/retry-token.ts");
const { mergeRetryResult, mergeStepResult } = await import("../lib/research/merge-retry.ts");
const { runMarketResearch } = await import("../lib/research/agents/market/run.ts");
const { runCompetitorResearch } = await import("../lib/research/agents/competitor/run.ts");
const { runResearch, runStep } = await import("../lib/research/orchestrator.ts");
const { mockProvider } = await import("../lib/research/providers/mock-provider.ts");
const { saveResearch } = await import("../lib/history/store.ts");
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

const request = { idea: "Yüzmeyi öğreten yapay zekâ destekli bir mobil uygulama", targetMarket: "global", analysisType: "quick" };
const sources = [
  { id: "S1", title: "Rocket", url: "https://rocket.new/", domain: "rocket.new", snippet: "Validate ideas." },
  { id: "S2", title: "Sai", url: "https://simular.ai/", domain: "simular.ai" },
];

const origWarn = console.warn;
console.warn = () => {};

await check("token: round trip returns the same request and sources", () => {
  const token = issueRetryToken("market", request, sources);
  assert(typeof token === "string" && token.includes("."), "token issued");
  const v = verifyRetryToken(token, "market");
  assert(v && v.request.idea === request.idea && v.sources.length === 2, "contents returned");
  assert(v.sources[0].snippet === "Validate ideas.", "excerpt kept for the figure check");
});

await check("token: tampered, other agent, expired, garbage → rejected", () => {
  const token = issueRetryToken("market", request, sources);
  const [body, sig] = token.split(".");
  const forged = JSON.parse(Buffer.from(body, "base64url").toString());
  forged.sources.push({ id: "S9", title: "Evil", url: "https://evil.example/", domain: "evil.example" });
  const forgedToken = `${Buffer.from(JSON.stringify(forged)).toString("base64url")}.${sig}`;
  assert(verifyRetryToken(forgedToken, "market") === null, "added source → bad signature");
  assert(verifyRetryToken(token, "competitor") === null, "token is bound to its agent");
  const old = issueRetryToken("market", request, sources, Date.now() - 11 * 60 * 1000);
  assert(verifyRetryToken(old, "market") === null, "expires after 10 minutes");
  for (const junk of [undefined, null, 5, "", "abc", "a.b", `${body}.${sig}.x`, `${body}.`]) {
    assert(verifyRetryToken(junk, "market") === null, `junk rejected: ${String(junk)}`);
  }
});

await check("token: not issued without search results", () => {
  assert(issueRetryToken("market", request, []) === null && issueRetryToken("market", request, undefined) === null, "no sources → no token");
});

await check("token: production without a configured secret → no token (no per-process key)", () => {
  const saved = { s: process.env.RETRY_SIGNING_SECRET, n: process.env.NODE_ENV };
  delete process.env.RETRY_SIGNING_SECRET;
  process.env.NODE_ENV = "production";
  const token = issueRetryToken("market", request, sources);
  process.env.RETRY_SIGNING_SECRET = saved.s;
  process.env.NODE_ENV = saved.n;
  assert(token === null, "no token in production without RETRY_SIGNING_SECRET");
});

function fakeModel({ structuredError, groundedError }) {
  const calls = { grounded: 0, presets: [] };
  return {
    calls,
    provider: "gemini+tavily",
    model: "test",
    async groundedResearch(_p, options) {
      calls.grounded++;
      calls.presets.push(options?.presetSources);
      if (groundedError) throw groundedError;
      return { text: "notlar", sources: options?.presetSources ?? sources };
    },
    async structuredJson() {
      throw structuredError;
    },
  };
}

await check("agents: a model failure after a successful search carries the search results", async () => {
  for (const run of [runMarketResearch, runCompetitorResearch]) {
    const model = fakeModel({ structuredError: new ResearchError("UPSTREAM_ERROR") });
    try {
      await run(request, model);
      throw new Error("expected a failure");
    } catch (err) {
      assert(err.code === "UPSTREAM_ERROR", `code kept (${err.code ?? err.message})`);
      assert(err.retrySources?.length === 2 && err.retrySources[0].url === sources[0].url, "results attached");
    }
  }
});

await check("agents: presetSources are handed to the model (search skipped)", async () => {
  const model = fakeModel({ structuredError: new ResearchError("UPSTREAM_ERROR") });
  await runMarketResearch(request, model, sources).catch(() => {});
  assert(model.calls.presets[0]?.length === 2, "market passes presetSources");
  const model2 = fakeModel({ structuredError: new ResearchError("UPSTREAM_ERROR") });
  await runCompetitorResearch(request, model2, sources).catch(() => {});
  assert(model2.calls.presets[0]?.length === 2, "competitor passes presetSources");
});

await check("orchestrator: failed agent gets a retryToken only when search results exist", async () => {
  const competitorResult = {
    id: "c1", request, status: "completed", dataOrigin: "ai-generated", summary: "Rakipler.",
    competitors: [], missingData: [], generatedAt: "2026-11-20T10:00:00.000Z",
  };
  const withSources = new ResearchError("UPSTREAM_ERROR", { retrySources: sources });
  const p1 = {
    name: "gemini",
    runCompetitorResearch: async () => competitorResult,
    runMarketResearch: async () => { throw withSources; },
  };
  const r1 = await runResearch(p1, request, { includeMarket: true, includeGrant: false });
  const token = r1.agentErrors?.market?.retryToken;
  assert(typeof token === "string" && verifyRetryToken(token, "market"), "market failure → valid token");

  const p2 = { ...p1, runMarketResearch: async () => { throw new ResearchError("UPSTREAM_ERROR"); } };
  const r2 = await runResearch(p2, request, { includeMarket: true, includeGrant: false });
  assert(r2.agentErrors?.market && r2.agentErrors.market.retryToken === undefined, "no search results → no token (e.g. the search itself failed)");
});

await check("merge: market retry replaces only the market and clears its error", () => {
  const current = {
    id: "c1", request, status: "completed", dataOrigin: "ai-generated", summary: "S", competitors: [{ id: "a" }],
    missingData: [], generatedAt: "t", agentErrors: { market: { code: "UPSTREAM_ERROR", message: "m", retryToken: "x" } },
  };
  const fresh = { id: "m1", status: "completed", segments: [], marketSize: [] };
  const merged = mergeRetryResult(current, { agent: "market", market: fresh });
  assert(merged.market === fresh && merged.competitors.length === 1 && merged.id === "c1", "market added, competitors untouched");
  assert(merged.agentErrors === undefined, "error removed");
});

await check("merge: competitor retry replaces competitors, keeps the market, keeps other errors", () => {
  const market = { id: "m1", status: "completed" };
  const current = {
    id: "c1", request, status: "failed", dataOrigin: "ai-generated", summary: "x", competitors: [], missingData: [], generatedAt: "t",
    market, agentErrors: { competitor: { code: "UPSTREAM_ERROR", message: "c" }, market: { code: "UPSTREAM_ERROR", message: "m" } },
  };
  const fresh = { id: "c2", request, status: "completed", dataOrigin: "ai-generated", summary: "ok", competitors: [{ id: "n" }], missingData: [], generatedAt: "t2" };
  const merged = mergeRetryResult(current, { agent: "competitor", competitor: fresh });
  assert(merged.status === "completed" && merged.competitors.length === 1 && merged.market === market, "fresh competitors, same market");
  assert(merged.agentErrors?.competitor === undefined && merged.agentErrors?.market?.message === "m", "only the competitor error is cleared");
});

// --- Model-only steps: SWOT, interview questions, feasibility
const deepRequest = { ...request, analysisType: "deep" };
const STEPS = { analysis: ["runAnalysis", "analysisError"], interview: ["runInterview", "interviewError"], feasibility: ["runFeasibility", "feasibilityError"] };
const FIELD = { analysis: "analysis", interview: "interviewQuestions", feasibility: "feasibility" };
const busy = async () => { throw new ResearchError("UPSTREAM_ERROR"); };
const report = await runResearch(mockProvider, deepRequest);

await check("step token: round trip; tampered, other step, expired, agent token → rejected", () => {
  const token = issueStepToken("analysis", report);
  assert(JSON.stringify(verifyStepToken(token, "analysis")) === JSON.stringify(report), "same report back");
  assert(token.length < 50_000, `small enough to send (${token.length})`);
  assert(verifyStepToken(token, "feasibility") === null, "bound to its step");
  assert(verifyStepToken(issueStepToken("analysis", report, Date.now() - 11 * 60 * 1000), "analysis") === null, "expires");
  const [body, sig] = token.split(".");
  const otherBody = issueStepToken("analysis", { ...report, summary: "Changed" }).split(".")[0];
  for (const junk of [undefined, "", "a.b", `${otherBody}.${sig}`, `${body}.`, issueRetryToken("market", request, sources)]) {
    assert(verifyStepToken(junk, "analysis") === null, `rejected: ${String(junk).slice(0, 20)}`);
  }
  assert(verifyRetryToken(token, "market") === null, "a step token is no agent token");
});

await check("step: each failed step can run again alone; the rest of the report stays", async () => {
  for (const [step, [method, errorField]] of Object.entries(STEPS)) {
    const failedReport = await runResearch({ ...mockProvider, [method]: busy }, deepRequest);
    const token = failedReport[errorField]?.retryToken;
    assert(token && failedReport[FIELD[step]] === undefined, `${step}: failed with a token`);
    let searched = 0;
    const search = async () => { searched++; };
    const only = { ...mockProvider, runCompetitorResearch: search, runMarketResearch: search, runGrantResearch: search, runPatentResearch: search };
    const seen = verifyStepToken(token, step);
    assert(seen.competitors.length === failedReport.competitors.length && seen.market && seen.patent, `${step}: reads the whole report`);
    const merged = mergeStepResult(failedReport, { step, ...(await runStep(only, step, seen)) });
    assert(merged[FIELD[step]] && !(errorField in merged) && searched === 0, `${step}: added, error cleared, nothing searched`);
    assert(merged.competitors === failedReport.competitors && merged.id === failedReport.id, `${step}: rest untouched`);
    for (const other of Object.keys(STEPS)) assert(merged[FIELD[other]], `${step}: ${other} still there`);
  }
});

await check("step: too few findings on the second try → a missing-data line instead of the error", async () => {
  const failedReport = await runResearch({ ...mockProvider, runAnalysis: busy }, deepRequest);
  const out = await runStep({ ...mockProvider, runAnalysis: async () => null }, "analysis", failedReport);
  const merged = mergeStepResult(failedReport, { step: "analysis", ...out });
  assert(!merged.analysisError && !merged.analysis && merged.missingData.includes(out.missing), "line added");
  assert(!("missing" in merged) && !("step" in merged), "no helper fields in the report");
});

await check("step: an unexpected error gives no token; the token is not saved to the account", async () => {
  const origError = console.error;
  console.error = () => {}; // expected here
  const broken = await runResearch({ ...mockProvider, runAnalysis: async () => { throw new Error("bug"); } }, deepRequest);
  console.error = origError;
  assert(broken.analysisError.code === "INTERNAL_ERROR" && !broken.analysisError.retryToken, "no token");
  const failedReport = await runResearch({ ...mockProvider, runAnalysis: busy }, deepRequest);
  let row;
  const db = { from: () => ({ insert: (r) => { row = r; return { select: () => ({ single: async () => ({ data: { id: "h1" } }) }) }; } }) };
  await saveResearch(db, { id: "u1", email: "a@example.com" }, failedReport);
  assert(row.result.analysisError.code === "UPSTREAM_ERROR" && !JSON.stringify(row).includes("retryToken"), "stored without the token");
  assert(failedReport.analysisError.retryToken, "still in the answer to the browser");
});

console.warn = origWarn;
console.log(failed === 0 ? "\nTüm tekrar-dene kontrolleri geçti." : `\n${failed} kontrol başarısız.`);
process.exit(failed === 0 ? 0 : 1);
