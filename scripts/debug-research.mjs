// Runs ONE research directly (no Next.js server) and prints the result or the
// classified error with its server-side note. Uses real API quota.
//
//   node --env-file=.env.local scripts/debug-research.mjs "fikir metni" [turkiye|europe|usa|global]

import { register } from "node:module";

register("./ts-hooks.mjs", import.meta.url);

const idea = process.argv[2];
const targetMarket = process.argv[3] ?? "turkiye";
if (!idea) {
  console.error('Kullanım: node --env-file=.env.local scripts/debug-research.mjs "fikir" [pazar]');
  process.exit(1);
}

const { geminiProvider } = await import("../lib/research/providers/gemini-provider.ts");

const started = Date.now();
try {
  const result = await geminiProvider.runCompetitorResearch({ idea, targetMarket, analysisType: "quick" });
  console.log(JSON.stringify({ ...result, meta: { ...result.meta, searchEntryPointHtml: undefined } }, null, 2));
} catch (err) {
  console.log("ERROR code:", err.code ?? "-", "| note:", err.logNote ?? "-");
  const cause = err.cause ?? err;
  console.log("cause:", String(cause?.message ?? cause).slice(0, 500));
}
console.log(`\n${((Date.now() - started) / 1000).toFixed(1)} sn`);
