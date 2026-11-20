/**
 * Interface and research language. Turkish is the default; English is added.
 * Pure helpers, safe on the server and in the browser.
 */
export type Language = "tr" | "en";

export const DEFAULT_LANGUAGE: Language = "tr";

export const LANGUAGE_STORAGE_KEY = "rivalfolio-lang";

export function isLanguage(value: unknown): value is Language {
  return value === "tr" || value === "en";
}

/** Picks the text for `lang`: `pick(lang, "Merhaba", "Hello")`. */
export function pick<T>(lang: Language, tr: T, en: T): T {
  return lang === "en" ? en : tr;
}

/** The locale for dates and numbers. */
export function localeFor(lang: Language): string {
  return lang === "en" ? "en-US" : "tr-TR";
}
