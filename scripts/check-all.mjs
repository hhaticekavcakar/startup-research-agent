// Runs every offline check (scripts/check-*.mjs) at the same time.
// Run: npm run check  (no API keys, no network, no credits)
import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL(".", import.meta.url));
const files = readdirSync(dir).filter((f) => /^check-.*\.mjs$/.test(f) && f !== "check-all.mjs");

function run(file) {
  return new Promise((resolve) => {
    let output = "";
    const child = spawn(process.execPath, ["--no-warnings", dir + file]);
    child.stdout.on("data", (d) => (output += d));
    child.stderr.on("data", (d) => (output += d));
    child.on("error", (err) => resolve({ file, ok: false, output: err.message }));
    child.on("close", (code) => resolve({ file, ok: code === 0, output }));
  });
}

const results = await Promise.all(files.map(run));
for (const { file, ok, output } of results) {
  console.log(`${ok ? "PASS" : "FAIL"}  ${file}`);
  if (!ok) console.log(output);
}
const failed = results.filter((r) => !r.ok).length;
console.log(failed ? `\n${failed} of ${results.length} files failed.` : `\nAll ${results.length} check files passed.`);
process.exit(failed ? 1 : 0);
