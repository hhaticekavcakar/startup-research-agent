"use client";

import { useEffect, useSyncExternalStore, type ReactNode } from "react";

import {
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  isLanguage,
  pick,
  type Language,
} from "@/lib/i18n";

/**
 * Client-side language switch (Turkish / English), remembered in localStorage.
 *
 * The server always renders the default language; the browser then switches to
 * the saved choice right after hydration (`useSyncExternalStore` makes that safe
 * for hydration). There is no flicker for Turkish visitors.
 */

const listeners = new Set<() => void>();

function readLanguage(): Language {
  try {
    const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return isLanguage(saved) ? saved : DEFAULT_LANGUAGE;
  } catch {
    return DEFAULT_LANGUAGE;
  }
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function setLanguage(lang: Language) {
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Storage can be blocked; the choice then lasts only until reload.
    memoryLanguage = lang;
  }
  document.documentElement.lang = lang;
  listeners.forEach((listener) => listener());
}

let memoryLanguage: Language | null = null;

function snapshot(): Language {
  return memoryLanguage ?? readLanguage();
}

/** Current language and a text picker: `const { lang, t } = useLang(); t("Merhaba", "Hello")`. */
export function useLang() {
  const lang = useSyncExternalStore(subscribe, snapshot, () => DEFAULT_LANGUAGE);
  return { lang, t: <T,>(tr: T, en: T): T => pick(lang, tr, en) };
}

/** Inline text for server components: `<L tr="Merhaba" en="Hello" />`. */
export function L({ tr, en }: { tr: ReactNode; en: ReactNode }) {
  const { lang } = useLang();
  return <>{lang === "en" ? en : tr}</>;
}

/** Top-right language button. Shows the language it switches TO. */
export function LanguageToggle({ className = "" }: { className?: string }) {
  const { lang } = useLang();
  const next: Language = lang === "en" ? "tr" : "en";
  // Keep <html lang> in step with the visible language (screen readers, hyphenation).
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const label = lang === "en" ? "Switch to Turkish" : "İngilizceye geç";
  return (
    <button
      type="button"
      onClick={() => setLanguage(next)}
      title={label}
      aria-label={label}
      className={`rounded-ctl border border-line-strong bg-surface px-2.5 py-1.5 font-mono text-xs font-semibold text-ink transition-colors hover:bg-surface-2 ${className}`}
    >
      {next.toUpperCase()}
    </button>
  );
}
