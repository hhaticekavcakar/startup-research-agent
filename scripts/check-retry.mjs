// Checks for the "Tekrar dene" feature (re-run one agent without a new web search).
// Run: node scripts/check-retry.mjs  (no API keys, no network)
import { register } from "node:module";

register("./ts-hooks.mjs", import.meta.url);
process.env.RETRY_SIGNING_SECRET = "test-secret-1234567890-abcdef";

const { issueRetryToken, verifyRetryToken } = await import("../lib/research/server/retry-token.ts");
const { mergeRetryResult } = await import("../lib/research/merge-retry.ts");
const { runMarketResearch } = await import("../lib/research/agents/market/run.ts");
const { runCompetitorResearch } = await import("../lib/research/agents/competitor/run.ts");
const { runResearch } = await import("../lib/research/orchestrator.ts");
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

console.warn = origWarn;
console.log(failed === 0 ? "\nTüm tekrar-dene kontrolleri geçti." : `\n${failed} kontrol başarısız.`);
process.exit(failed === 0 ? 0 : 1);
