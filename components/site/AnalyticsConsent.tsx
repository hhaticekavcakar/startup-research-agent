"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";

import { useLang } from "@/components/i18n/Language";
import { ROUTES } from "@/lib/site";

/**
 * Microsoft Clarity (free heatmaps and session recordings), loaded only after
 * the visitor says yes. Off unless NEXT_PUBLIC_CLARITY_ID is set (in .env.local
 * or Vercel, never in GitHub). Idea texts, notes and reports are masked with
 * data-clarity-mask, so recordings never show what someone researched.
 */
const CLARITY_ID = process.env.NEXT_PUBLIC_CLARITY_ID ?? "";
const KEY = "rivalfolio:analytics-consent";
type Choice = "yes" | "no" | null;

const listeners = new Set<() => void>();
function read(): Choice {
  try {
    const v = window.localStorage.getItem(KEY);
    return v === "yes" || v === "no" ? v : null;
  } catch {
    return "no";
  }
}
function save(choice: "yes" | "no") {
  try {
    window.localStorage.setItem(KEY, choice);
  } catch {
    /* storage blocked: the banner comes back next visit */
  }
  listeners.forEach((l) => l());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function loadClarity(id: string) {
  if (document.getElementById("clarity-script")) return;
  const w = window as unknown as { clarity?: ((...args: unknown[]) => void) & { q?: unknown[] } };
  w.clarity =
    w.clarity ||
    function (...args: unknown[]) {
      (w.clarity!.q = w.clarity!.q || []).push(args);
    };
  const script = document.createElement("script");
  script.id = "clarity-script";
  script.async = true;
  script.src = `https://www.clarity.ms/tag/${encodeURIComponent(id)}`;
  document.head.appendChild(script);
}

export function AnalyticsConsent() {
  const { t } = useLang();
  // Server and first paint: "no" (nothing shown, nothing loaded).
  const choice = useSyncExternalStore(subscribe, read, () => "no" as Choice);

  useEffect(() => {
    if (CLARITY_ID && choice === "yes") loadClarity(CLARITY_ID);
  }, [choice]);

  const showing = Boolean(CLARITY_ID) && choice === null;
  // While the banner is up, floating buttons (Notlarım) move above it.
  useEffect(() => {
    if (!showing) return;
    document.documentElement.dataset.consent = "open";
    return () => {
      delete document.documentElement.dataset.consent;
    };
  }, [showing]);

  if (!showing) return null;

  return (
    <div
      role="dialog"
      aria-labelledby="consent-title"
      className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-card border-[1.5px] border-line-strong bg-surface p-4 text-ink shadow-hard-lg sm:bottom-5"
    >
      <p id="consent-title" className="text-sm font-bold">
        {t("Siteyi birlikte geliştirelim mi?", "Help us improve the site?")}
      </p>
      <p className="mt-1 text-xs leading-5 text-ink-soft">
        {t(
          "İzin verirsen Microsoft Clarity ile hangi butonlara tıklandığını ve nerede takılındığını anonim olarak görürüz. Fikrin ve raporların kayıtlarda gizlenir. ",
          "With your OK, Microsoft Clarity shows us anonymously where people click and get stuck. Your idea and reports are hidden in the recordings. ",
        )}
        <Link href={ROUTES.privacy} className="underline underline-offset-4">
          {t("Gizlilik", "Privacy")}
        </Link>
      </p>
      <div className="mt-3 flex gap-2">
        <button
          type="button"
          onClick={() => save("yes")}
          className="rounded-ctl border border-line-strong bg-brand px-4 py-1.5 text-sm font-bold text-brand-ink shadow-hard-sm"
        >
          {t("İzin ver", "Allow")}
        </button>
        <button
          type="button"
          onClick={() => save("no")}
          className="rounded-ctl border border-line-strong bg-surface px-4 py-1.5 text-sm font-semibold text-ink"
        >
          {t("Hayır, teşekkürler", "No, thanks")}
        </button>
      </div>
    </div>
  );
}
