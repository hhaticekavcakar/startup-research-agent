// Offline checks for notes on saved research: cleaning, the store (with a fake
// Supabase client), the "migration not run yet" fallback, and the PDF.
// No network, no database.
//
//   node scripts/check-history-note.mjs

import { register } from "node:module";

register("./ts-hooks.mjs", import.meta.url);

const { cleanNote, MAX_NOTE_CHARS, listHistory, getHistoryEntry, updateHistoryNote, saveResearch } = await import(
  "../lib/history/store.ts"
);
const { buildReportHtml } = await import("../lib/research/print-report.ts");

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

/**
 * Minimal stand-in for the Supabase query builder. `hasNote` = migration 005
 * has run. Records the last select / update so the checks can look at them.
 */
function fakeSupabase({ hasNote = true, rows = [] } = {}) {
  const calls = [];
  const missing = { data: null, error: { code: "42703", message: 'column "note" does not exist' } };
  const pick = (row, cols) => Object.fromEntries(cols.split(",").map((c) => c.trim()).map((c) => [c, row[c]]));
  return {
    calls,
    from() {
      const q = { filters: {}, cols: "", patch: null, inserted: null };
      const run = () => {
        if ((q.cols.includes("note") || (q.patch && "note" in q.patch)) && !hasNote) return missing;
        if (q.inserted) return { data: { id: "new-id" }, error: null };
        let found = rows.filter((r) => !q.filters.id || r.id === q.filters.id);
        if (q.patch) {
          found.forEach((r) => Object.assign(r, q.patch));
          return { data: found.map((r) => pick(r, q.cols || "note")), error: null };
        }
        return { data: found.map((r) => pick(r, q.cols)), error: null };
      };
      const builder = {
        select(cols) { q.cols = cols ?? ""; calls.push({ op: q.patch ? "update" : q.inserted ? "insert" : "select", cols: q.cols, patch: q.patch, inserted: q.inserted }); return builder; },
        update(patch) { q.patch = patch; return builder; },
        insert(row) { q.inserted = row; return builder; },
        delete() { return builder; },
        eq(k, v) { q.filters[k] = v; return builder; },
        order() { return builder; },
        limit() { return Promise.resolve(run()); },
        maybeSingle() { const r = run(); return Promise.resolve(r.error ? r : { data: r.data[0] ?? null, error: null }); },
        single() { return Promise.resolve(run()); },
        then(ok, bad) { return Promise.resolve(run()).then(ok, bad); },
      };
      return builder;
    },
  };
}

const ID = "11111111-2222-3333-4444-555555555555";
const row = (over = {}) => ({
  id: ID, idea: "Fikir metni burada", target_market: "turkiye", language: "tr", status: "completed",
  competitor_count: 2, created_at: "2026-12-10T10:00:00Z", note: "", result: { request: { idea: "x" } }, ...over,
});

await check("cleanNote: trims, unifies line breaks, drops control characters, keeps Turkish", () => {
  assert(cleanNote("  Merhaba\r\nçiftçi\rgörüşmesi \u0000\u0007 ") === "Merhaba\nçiftçi\ngörüşmesi", JSON.stringify(cleanNote("  Merhaba\r\nçiftçi\rgörüşmesi \u0000\u0007 ")));
  assert(cleanNote("a\tb") === "a\tb", "tab kept");
  assert(cleanNote("") === "", "empty clears");
});

await check("cleanNote: rejects non-strings and notes over the limit", () => {
  assert(cleanNote(undefined) === null && cleanNote(42) === null && cleanNote({}) === null, "types");
  assert(cleanNote("x".repeat(MAX_NOTE_CHARS)) !== null, "limit ok");
  assert(cleanNote("x".repeat(MAX_NOTE_CHARS + 1)) === null, "too long");
});

await check("list and entry include the note", async () => {
  const sb = fakeSupabase({ rows: [row({ note: "Görüşme ayarla" })] });
  const list = await listHistory(sb);
  assert(list[0].note === "Görüşme ayarla", "list note");
  const entry = await getHistoryEntry(sb, ID);
  assert(entry.historyId === ID && entry.historyNote === "Görüşme ayarla", "entry note");
});

await check("before migration 005: history still lists and opens (no note)", async () => {
  const sb = fakeSupabase({ hasNote: false, rows: [row()] });
  const list = await listHistory(sb);
  assert(list.length === 1 && list[0].note === "", "list works");
  const entry = await getHistoryEntry(sb, ID);
  assert(entry && entry.historyNote === "", "entry works");
  assert((await updateHistoryNote(sb, ID, "x")) === "unavailable", "update says unavailable");
});

await check("update: only the note column is sent; unknown id → null", async () => {
  const sb = fakeSupabase({ rows: [row()] });
  assert((await updateHistoryNote(sb, ID, "Yeni not")) === "Yeni not", "saved");
  const upd = sb.calls.find((c) => c.op === "update");
  assert(JSON.stringify(Object.keys(upd.patch)) === '["note"]', "only note");
  assert((await updateHistoryNote(sb, "99999999-2222-3333-4444-555555555555", "x")) === null, "not found");
});

await check("saveResearch never stores the note inside the result", async () => {
  const sb = fakeSupabase();
  await saveResearch(sb, { id: "u1", email: "a@b.c" }, {
    request: { idea: "Fikir", targetMarket: "turkiye", analysisType: "quick" }, status: "completed",
    competitors: [], historyId: "old", historyNote: "gizli not",
  });
  const ins = sb.calls.find((c) => c.op === "insert");
  assert(!("historyNote" in ins.inserted.result) && !("historyId" in ins.inserted.result), "stripped");
});

const report = (over = {}) => ({
  id: "r", request: { idea: "Fikir", targetMarket: "turkiye", analysisType: "quick" }, status: "completed",
  dataOrigin: "ai-generated", summary: "Özet.", competitors: [], missingData: [], generatedAt: "2026-12-10T10:00:00Z", ...over,
});

await check("PDF: shows the notes once (escaped); no section without notes", () => {
  const html = buildReportHtml(report({ historyNote: "eski" }), "tr", "1. satır\n<script>alert(1)</script>");
  assert(html.includes("Notlarım") && html.includes("1. satır"), "note shown");
  assert(!html.includes("<script>alert"), "escaped");
  assert(html.split("Notlarım").length === 2, "only one notes section");
  assert(buildReportHtml(report(), "en", "x").includes("My notes"), "English");
  assert(!buildReportHtml(report({ historyNote: "x" }), "tr").includes("Notlarım"), "no section without notes");
});

console.log(failed === 0 ? "\nTüm not kontrolleri geçti." : `\n${failed} kontrol başarısız.`);
process.exit(failed === 0 ? 0 : 1);
