// Offline checks: a competitor's price must be written in its sources.
//   node scripts/check-price.mjs
import { register } from "node:module";

register("./ts-hooks.mjs", import.meta.url);

const { priceHost, priceInSources, amountKey } = await import("../lib/research/agents/competitor/price.ts");
const { normalizeCompetitorResult } = await import("../lib/research/agents/competitor/normalize.ts");
const { buildReportHtml } = await import("../lib/research/print-report.ts");

let failed = 0;
function check(name, fn) {
  try {
    fn();
    console.log(`PASS  ${name}`);
  } catch (err) {
    failed++;
    console.log(`FAIL  ${name}\n      ${err.message}`);
  }
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}
const src = (snippet, id = "S1", title = "Page") => ({ id, title, url: `https://example.com/${id}`, domain: "example.com", snippet });
const inText = (price, ...texts) => priceInSources(price, texts.map((t, i) => src(t, `S${i + 1}`)));

check("amounts: separators and decimals", () => {
  assert(amountKey("1.600") === "1600" && amountKey("1,600.00") === "1600" && amountKey("1600") === "1600", "thousands");
  assert(amountKey("19.90") === "19.9" && amountKey("19,9") === "19.9", "decimals");
  assert(amountKey("19.99") !== amountKey("1,999"), "19.99 is not 1,999");
});

check("a price written in the source passes, in any common notation", () => {
  assert(inText("One-time payment; $9 for starter report, $129 for full report", "Starter $9. Entrepreneur report $129, paid once."), "$9 / $129");
  assert(inText("packs start from €19.99", "Starter 19,99 € one-time"), "€19.99 = 19,99 €");
  assert(inText("Aylık 199 TL", "Pro paket ₺199/ay"), "TL = ₺");
  assert(inText("1.600 TL", "Fiyat: 1600 TL"), "1.600 = 1600");
  assert(inText("49 dolar", "It costs USD 49 per month"), "dolar = USD");
  assert(inText("$29 per month", "Only $9-29 per month"), "range in the source");
  assert(inText("$19/month", "Pro 19/mo, billed yearly"), "currency sign lost in the excerpt");
  assert(inText("$9 and $49", "Basic $9", "Pro costs $49"), "two cited sources together");
});

check("a price that is not in the source fails", () => {
  assert(!inText("$79 per month", "Plans from $19 per month"), "other amount");
  assert(!inText("$19 or $79", "Plans from $19 per month"), "one of two amounts");
  assert(!inText("$19", "Plans from €19"), "other currency");
  assert(!inText("$19", "Used by teams in 19 countries"), "a number that is not a price");
  assert(!inText("$9", "Costs $99, or $29 a month"), "part of a longer number");
  assert(!inText("$19", undefined), "no excerpt cannot confirm");
});

check("texts without a currency or number", () => {
  assert(inText("Free plan available", "anything"), "nothing to compare");
  assert(inText("From 19 a month", "Plans from 19 monthly"), "plain number found");
  assert(!inText("From 19 a month", "Plans from 29 monthly"), "plain number missing");
});

const request = { idea: "Bir fikir metni burada", targetMarket: "global", analysisType: "quick" };
const run = (pricing, sources, extra = {}) =>
  normalizeCompetitorResult({
    raw: {
      summary: "Özet",
      competitors: [{ name: "Acme", description: "d", mainFeatures: ["x"], pricing, sourceIds: ["S1"] }],
      missingData: [],
    },
    request: { ...request, ...extra },
    sources,
  });

check("report: a confirmed price is kept as it is", () => {
  const r = run({ model: "subscription", details: "$19 per month" }, [src("Acme costs $19 per month")]);
  assert(r.competitors[0].pricing.details === "$19 per month", "kept");
  assert(!r.missingData.some((m) => m.includes("fiyat")), "no note");
});

check("report: an unconfirmed price is not shown, and the report says so", () => {
  const pricing = { model: "subscription", details: "$79 per month" };
  const tr = run(pricing, [src("Acme costs $19 per month")]);
  assert(tr.competitors.length === 1 && tr.competitors[0].pricing.model === "subscription", "competitor and model stay");
  assert(!JSON.stringify(tr).includes("79"), "wrong amount is gone");
  assert(tr.missingData.filter((m) => m.startsWith("Acme")).length === 1, "exactly one note");
  const en = run(pricing, [src("Acme costs $19 per month")], { language: "en" });
  assert(en.competitors[0].pricing.details === "Amount not confirmed in the source", "English text");
  const none = run({ model: "unknown", details: "$79" }, [src("Acme costs $19 per month")]);
  assert(none.competitors[0].pricing === null, "nothing left to show → null");
  assert(none.missingData.filter((m) => m.startsWith("Acme")).length === 1, "one note, not two");
});

check("report: a price read in an uncited source adds that source", () => {
  const list = [src("Acme is a tool"), src("Acme review: $19 per month", "S2")];
  const r = run({ model: "subscription", details: "$19 per month" }, list);
  assert(r.competitors[0].pricing.details === "$19 per month" && r.competitors[0].sources.length === 2, "source added");
  const other = run({ model: "subscription", details: "$19 per month" }, [src("Acme is a tool"), src("Beta costs $19", "S2")]);
  assert(!JSON.stringify(other.competitors).includes("$19"), "another product's page does not count");
});

check("price from another site: its address is given; the competitor's own site needs no note", () => {
  const at = (url, snippet) => ({ id: "S1", title: "Page", url, domain: new URL(url).hostname, snippet });
  const list = at("https://www.softwareworld.co/x", "Fresha $4.40 Per month");
  assert(priceHost("Fresha", "$4.40 per month", [list]) === "softwareworld.co", "comparison site");
  assert(priceHost("Fresha", "$4.40 per month", [list, at("https://www.fresha.com/pricing", "Costs $4.40")]) === undefined, "own site states it too");
  assert(priceHost("Fresha", "$4.40 per month", [list, at("https://www.fresha.com/", "Book a salon")]) === "softwareworld.co", "own site cited, but without the price");
  assert(priceHost("Asistan Panel", "Aylık 419 TL", [at("https://www.kuaforasistan.com/x", "Aylık 419 TL")]) === undefined, "one word of the name");
  assert(priceHost("Randevu Asistanım", "1.299 ₺", [at("https://xn--randevuasistanm-llc.com/", "Aylık 1.299 ₺")]) === undefined, "Turkish letters in the address");
  assert(priceHost("Çiçek Işığı", "99 TL", [at("https://cicekisigi.com/", "99 TL")]) === undefined, "Turkish letters in the name");
  assert(priceHost("Dosecast", "2.99$", [at("https://apps.apple.com/app/1", "2.99$ a month")]) === undefined, "app store");
  assert(priceHost("Acme", "Free plan", [list]) === undefined && priceHost("Acme", "$9", []) === undefined, "nothing to say");
  assert(priceHost("Acme", "$9 and $49", [at("https://a.example/", "Basic $9"), at("https://b.example/", "Pro $49")]) === "a.example", "two sources together");
});

check("report and PDF: the note appears only for a price from another site", () => {
  const other = run({ model: "subscription", details: "$19 per month" }, [src("Acme costs $19 per month")]);
  assert(other.competitors[0].pricing.sourceHost === "example.com", "host in the report");
  assert(buildReportHtml(other, "tr").includes("example.com sitesinden") && buildReportHtml(other, "en").includes("from example.com"), "PDF");
  const own = run({ model: "subscription", details: "$19 per month" }, [{ ...src("Acme costs $19 per month"), url: "https://acme.com/pricing", domain: "acme.com" }]);
  assert(!("sourceHost" in own.competitors[0].pricing) && !buildReportHtml(own, "tr").includes("sitesinden;"), "own site: no note");
  const dropped = run({ model: "subscription", details: "$79" }, [src("Acme costs $19 per month")]);
  assert(!dropped.competitors[0].pricing.sourceHost, "unconfirmed amount: no note");
});

check("report: no excerpts at all → nothing to compare, price stays", () => {
  const r = run({ model: "subscription", details: "$19" }, [src(undefined)]);
  assert(r.competitors[0].pricing.details === "$19", "unchanged");
});

console.log(failed === 0 ? "\nTüm kontroller geçti." : `\n${failed} kontrol başarısız.`);
process.exit(failed === 0 ? 0 : 1);
