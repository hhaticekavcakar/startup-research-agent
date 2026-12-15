"use client";

import { useEffect, useState } from "react";

import { useLang } from "@/components/i18n/Language";

const ITEMS = [
  { id: "top", tr: "Fikrini araştır", en: "Research your idea" },
  { id: "neden", tr: "Neden Rivalfolio", en: "Why Rivalfolio" },
  { id: "planlar", tr: "Quick, Deep ve fiyat", en: "Quick, Deep, pricing" },
  { id: "nasil-calisir", tr: "Nasıl çalışır", en: "How it works" },
] as const;

/**
 * Landing page contents: a sticky list on the left (wide screens) or a strip
 * fixed to the top once the first screen is passed (phones and tablets). Clicking scrolls smoothly; the section being read
 * is highlighted.
 */
export function LandingNav() {
  const { lang, t } = useLang();
  const [active, setActive] = useState<string>("top");
  // Phones and tablets: the strip appears only after the first screen, so it
  // does not take room above the idea box.
  const [pastHero, setPastHero] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setPastHero(window.scrollY > window.innerHeight * 0.9);
      // The section being read: the last one whose top has passed the upper third of the screen.
      let current: string = ITEMS[0].id;
      for (const item of ITEMS) {
        const section = document.getElementById(item.id);
        if (section && section.getBoundingClientRect().top < window.innerHeight * 0.3) current = item.id;
      }
      setActive(current);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  function go(id: string) {
    const target = document.getElementById(id);
    if (!target) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
    history.replaceState(null, "", id === "top" ? location.pathname : `#${id}`);
    setActive(id);
  }

  return (
    <nav
      aria-label={t("Sayfa içeriği", "On this page")}
      className={`fixed inset-x-0 top-0 z-30 border-b border-line bg-[var(--c-base)]/95 backdrop-blur transition-transform duration-200 motion-reduce:transition-none xl:static xl:translate-y-0 xl:border-0 xl:bg-transparent xl:backdrop-blur-none xl:visible ${
        pastHero ? "translate-y-0" : "invisible -translate-y-full"
      }`}
    >
      <p className="hidden px-3 pb-2 font-mono text-[11px] tracking-wider text-ink-faint xl:block">
        {t("İÇERİK", "CONTENTS")}
      </p>
      <ul className="flex gap-1 overflow-x-auto px-4 py-2 [scrollbar-width:none] xl:flex-col xl:overflow-visible xl:px-0 xl:py-0">
        {ITEMS.map((item) => {
          const current = active === item.id;
          return (
            <li key={item.id} className="shrink-0">
              <a
                href={`#${item.id}`}
                aria-current={current ? "location" : undefined}
                onClick={(event) => {
                  event.preventDefault();
                  go(item.id);
                }}
                className={`block whitespace-nowrap rounded-ctl px-3 py-1.5 text-sm ${
                  current ? "bg-ink font-semibold text-surface" : "text-ink-soft hover:bg-surface hover:text-ink"
                }`}
              >
                {lang === "en" ? item.en : item.tr}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
