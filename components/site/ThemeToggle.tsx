"use client";

import { useLayoutEffect } from "react";

import { useLang } from "@/components/i18n/Language";
import { applyTheme, readTheme, saveTheme } from "@/lib/theme";

const ICON = "h-4 w-4";

/**
 * Switches between light and dark and remembers the choice.
 *
 * The markup is identical on server and client (CSS decides which icon shows),
 * so it never causes a hydration mismatch.
 */
export function ThemeToggle({ className = "" }: { className?: string }) {
  const { t } = useLang();
  const label = t("Açık ve koyu tema arasında geçiş yap", "Switch between light and dark theme");
  // React's dev-mode remount clears the attribute the head script set; put it
  // back before paint. No-op in production.
  useLayoutEffect(() => {
    applyTheme(readTheme());
  }, []);

  function toggle() {
    const current = document.documentElement.getAttribute("data-theme");
    const next = current === "dark" ? "light" : "dark";
    applyTheme(next);
    saveTheme(next);
  }

  return (
    <button
      type="button"
      onClick={toggle}
      title={label}
      aria-label={label}
      className={`rounded-ctl border border-line-strong bg-surface px-2.5 py-1.5 text-xs font-semibold text-ink transition-colors hover:bg-surface-2 ${className}`}
    >
      <span className="when-light items-center gap-1.5">
        <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={ICON}>
          <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z" />
        </svg>
        <span className="hidden sm:inline">{t("Koyu", "Dark")}</span>
      </span>
      <span className="when-dark items-center gap-1.5">
        <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={ICON}>
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
        </svg>
        <span className="hidden sm:inline">{t("Açık", "Light")}</span>
      </span>
    </button>
  );
}
