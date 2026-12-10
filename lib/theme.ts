/**
 * Light/dark theme helpers.
 *
 * The theme lives in a `data-theme` attribute on <html> and in localStorage.
 * With no saved choice the system preference wins. The inline script runs while
 * the HTML is parsed (before first paint), so there is no flash of the wrong
 * theme — see node_modules/next/dist/docs/01-app/02-guides/preventing-flash-before-hydration.md
 */
export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "theme";

export function systemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Saved choice if there is one, otherwise the system preference. */
export function readTheme(): Theme {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === "light" || saved === "dark") return saved;
  } catch {
    // Storage can be blocked (private mode, strict settings).
  }
  return systemTheme();
}

export function applyTheme(theme: Theme): void {
  document.documentElement.setAttribute("data-theme", theme);
}

export function saveTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // The choice still applies for this page view.
  }
}

/** Same logic as `readTheme` + `applyTheme`, as a string for the <head> script. */
export const THEME_INIT_SCRIPT = `(function(){var d=document.documentElement;try{var t=localStorage.getItem("${THEME_STORAGE_KEY}");if(t!=="light"&&t!=="dark"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}d.setAttribute("data-theme",t)}catch(e){d.setAttribute("data-theme","light")}})()`;
