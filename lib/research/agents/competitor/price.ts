import { domainToUnicode } from "node:url";

import type { GroundedSource } from "../../../ai/types";
import { nameCandidates } from "../shared";

/**
 * Compares a competitor's price with the text of its sources (the search
 * excerpt the model read). Pure, no model call and no web search.
 *
 * What it proves: the same amount, in the same currency, is written as a price
 * in a source. It does not prove that the price is current, or that a page
 * listing several products gives it for this one.
 */

const NUM = String.raw`\d+(?:[.,]\d+)*`;
const RANGE = String.raw`(${NUM})(?:\s?[-–—]\s?(${NUM}))?`;
const CURRENCY = String.raw`(US\$|[$€£₺]|(?<!\p{L})(?:USD|EUR|GBP|TRY|TL)(?!\p{L})|(?<!\p{L})(?:[Dd]ol(?:lar|ar)|[Ee]uro|[Ll]ira|[Aa]vro)\p{L}*)`;
/** "19/mo", "19 per month": a price whose currency sign got lost in the excerpt. */
const PERIOD = String.raw`(?:\/\s?|per\s|a\s)(?:mo|month|yr|year|user|seat|ay|yıl)(?!\p{L})`;

const BEFORE = new RegExp(`${CURRENCY}\\s?${RANGE}`, "gu");
const AFTER = new RegExp(`(?<![\\d.,])${RANGE}\\s?${CURRENCY}`, "gu");
const PER = new RegExp(`(?<![\\d.,])${RANGE}\\s?${PERIOD}`, "gu");
const ANY_CURRENCY = "?";

/** "19.90" and "19,9" → "19.9"; "1.600", "1,600.00" and "1600" → "1600". */
export function amountKey(text: string): string {
  const decimals = /^(.*)[.,](\d{1,2})$/.exec(text);
  const whole = (decimals ? decimals[1] : text).replace(/[.,]/g, "");
  return String(Number(decimals ? `${whole}.${decimals[2]}` : whole));
}

function currencyCode(sign: string): string {
  const s = sign.toLowerCase();
  if (s.includes("$") || s === "usd" || s.startsWith("dol")) return "USD";
  if (s === "€" || s.startsWith("eur") || s.startsWith("avro")) return "EUR";
  if (s === "£" || s === "gbp") return "GBP";
  return "TRY";
}

interface Amount {
  currency: string;
  amount: string;
}

/** Every amount written as a price in `text`. */
function amountsIn(text: string): Amount[] {
  const out: Amount[] = [];
  const add = (currency: string, ...numbers: (string | undefined)[]) => {
    for (const n of numbers) if (n) out.push({ currency, amount: amountKey(n) });
  };
  for (const m of text.matchAll(BEFORE)) add(currencyCode(m[1]), m[2], m[3]);
  for (const m of text.matchAll(AFTER)) add(currencyCode(m[3]), m[1], m[2]);
  for (const m of text.matchAll(PER)) add(ANY_CURRENCY, m[1], m[2]);
  return out;
}

/**
 * True when every amount of `price` is written as a price in the excerpts of
 * `sources`. A text without a number ("Free plan") has nothing to compare.
 * A source without an excerpt cannot confirm anything.
 */
export function priceInSources(price: string, sources: GroundedSource[]): boolean {
  const numbers = price.match(new RegExp(NUM, "g")) ?? [];
  if (numbers.length === 0) return true;
  const text = sources.map((s) => s.snippet ?? "").join("\n");

  const wanted = amountsIn(price).filter((a) => a.currency !== ANY_CURRENCY);
  if (wanted.length === 0) {
    // "From 19 a month": no currency to compare, so the numbers themselves must be there.
    const stated = new Set((text.match(new RegExp(NUM, "g")) ?? []).map(amountKey));
    return numbers.every((n) => stated.has(amountKey(n)));
  }
  const stated = amountsIn(text);
  return wanted.every((w) =>
    stated.some((s) => s.amount === w.amount && (s.currency === w.currency || s.currency === ANY_CURRENCY)),
  );
}

/** Shops where the maker sets the price itself. */
const APP_STORES = new Set(["apps.apple.com", "play.google.com"]);

const plain = (text: string) =>
  text
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .normalize("NFKD")
    .replace(/[^\p{L}\p{N}]+/gu, "");

/** True when the address looks like the competitor's own site: it has the name, or one longer word of it. */
function isOwnSite(name: string, host: string): boolean {
  if (APP_STORES.has(host)) return true;
  const address = plain(domainToUnicode(host) || host);
  const words = name.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 4);
  return [...nameCandidates(name), ...words].map(plain).some((part) => address.includes(part));
}

/**
 * The site that states the amounts of `price` when none of the sources that do
 * is the competitor's own; undefined when one is, or without an amount. A guess
 * from the address: when unsure it says nothing.
 */
export function priceHost(name: string, price: string, cited: GroundedSource[]): string | undefined {
  if (!/\d/.test(price)) return undefined;
  const stating = cited.filter((s) => priceInSources(price, [s]));
  // Amounts can also come from two sources together.
  const from = (stating.length > 0 ? stating : cited).flatMap((s) => {
    try {
      return [new URL(s.url).hostname.replace(/^www\./, "")];
    } catch {
      return [];
    }
  });
  return from.some((host) => isOwnSite(name, host)) ? undefined : from[0];
}
