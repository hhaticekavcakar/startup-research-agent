"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";

import { useLang } from "@/components/i18n/Language";

export interface ReportTab {
  id: string;
  label: string;
  /** Small number next to the label (competitors, sources …). */
  count?: number;
  /** Short tag instead of a count, e.g. "Deep" on a locked part. */
  tag?: string;
  /** The part failed: shows a warning dot. */
  warn?: boolean;
  panel: ReactNode;
}

export interface ReportTabGroup {
  id: string;
  label: string;
  /** Tab ids in reading order; ids without a tab are skipped. */
  tabs: string[];
}

/**
 * Report with a content menu in groups: one part is shown at a time. Wide: the
 * groups are headings and every part is visible. Narrow: a row of group buttons
 * and, under it, only the parts of the open group, so nothing is hidden sideways. All panels stay in
 * the page (only hidden), so source links like `#kaynak-3` keep working:
 * clicking one opens the sources tab first.
 */
export function ReportTabs({
  tabs: allTabs,
  groups,
  sourcesTab,
  active,
  onChange,
}: {
  tabs: ReportTab[];
  groups: ReportTabGroup[];
  /** Tab that holds the `#kaynak-N` targets. */
  sourcesTab?: string;
  active: string;
  onChange: (id: string) => void;
}) {
  const { t } = useLang();
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  /** Phones: the tab strip scrolls sideways; show a hint while more tabs are hidden. */
  const [moreRight, setMoreRight] = useState(false);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const update = () => setMoreRight(list.scrollWidth - list.clientWidth - list.scrollLeft > 4);
    const observer = new ResizeObserver(update);
    observer.observe(list);
    list.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      list.removeEventListener("scroll", update);
    };
  }, []);
  const menu = groups
    .map((group) => ({
      ...group,
      tabs: group.tabs.flatMap((id) => allTabs.find((tab) => tab.id === id) ?? []),
    }))
    .filter((group) => group.tabs.length > 0);
  const tabs = menu.flatMap((group) => group.tabs);
  const current = tabs.some((tab) => tab.id === active) ? active : tabs[0]?.id;

  const currentGroup = menu.find((group) => group.tabs.some((tab) => tab.id === current))?.id;

  function select(id: string, focus = false) {
    onChange(id);
    // Keep the chosen tab visible in the sideways strip on phones.
    document.getElementById(`tab-${id}`)?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    const top = rootRef.current?.getBoundingClientRect().top ?? 0;
    // Only scroll up when the start of the report is out of view.
    if (top < 0) rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    if (focus) requestAnimationFrame(() => document.getElementById(`tab-${id}`)?.focus());
  }

  /** Scroll to a source once the sources tab has been painted. */
  function jumpTo(id: string) {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const el = document.getElementById(id);
        if (!el) return;
        history.replaceState(null, '', '#' + id);
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        el.classList.add('bg-tag');
        window.setTimeout(() => el.classList.remove('bg-tag'), 1600);
      }),
    );
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    const keys = ["ArrowDown", "ArrowRight", "ArrowUp", "ArrowLeft", "Home", "End"];
    if (!keys.includes(event.key)) return;
    event.preventDefault();
    const i = tabs.findIndex((tab) => tab.id === current);
    const next =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? tabs.length - 1
          : (i + (event.key === "ArrowDown" || event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    select(tabs[next].id, true);
  }

  return (
    <div
      ref={rootRef}
      className="@container scroll-mt-4"
      onClickCapture={(event) => {
        const link = (event.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#kaynak-"]');
        if (!link || !sourcesTab) return;
        event.preventDefault();
        onChange(sourcesTab);
        jumpTo(link.getAttribute("href")!.slice(1));
      }}
    >
      <div className="grid gap-6 @3xl:grid-cols-[12.5rem_minmax(0,1fr)] @3xl:gap-8">
        <nav aria-label={t("Rapor içeriği", "Report contents")} className="sticky top-0 z-20 -mx-4 min-w-0 border-b border-line bg-[var(--c-base)]/95 px-4 py-2 backdrop-blur @3xl:top-4 @3xl:mx-0 @3xl:self-start @3xl:border-0 @3xl:bg-transparent @3xl:p-0 @3xl:backdrop-blur-none">
          <div role="group" aria-label={t("Rapor bölümleri", "Report sections")} className="mb-2 grid grid-cols-3 gap-1 rounded-ctl border border-line-strong bg-surface p-1 @3xl:hidden">
            {menu.map((group) => {
              const open = group.id === currentGroup;
              return (
                <button
                  key={group.id}
                  type="button"
                  aria-pressed={open}
                  onClick={() => !open && select(group.tabs[0].id)}
                  className={`flex min-h-10 items-center justify-center gap-1.5 rounded-[calc(var(--radius-ctl)-2px)] px-1 text-center text-[13px] font-bold leading-4 ${
                    open ? "bg-ink text-surface" : "text-ink-soft hover:text-ink"
                  }`}
                >
                  {group.tabs.some((tab) => tab.warn) && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-warn" />}
                  {group.label}
                </button>
              );
            })}
          </div>
          <div className="relative">
          <div
            ref={listRef}
            role="tablist"
            aria-orientation="vertical"
            className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] @3xl:mx-0 @3xl:flex-col @3xl:overflow-visible @3xl:px-0 @3xl:pb-0"
          >
            {menu.map((group, groupIndex) => (
              <div key={group.id} role="presentation" className="contents">
              <p className={`hidden font-mono text-[11px] font-medium tracking-wider text-ink-faint uppercase @3xl:block ${groupIndex > 0 ? "@3xl:mt-4" : ""}`}>
                {group.label}
              </p>
            {group.tabs.map((tab) => {
              const selected = tab.id === current;
              return (
                <button
                  key={tab.id}
                  id={`tab-${tab.id}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls={`panel-${tab.id}`}
                  tabIndex={selected ? 0 : -1}
                  onClick={() => select(tab.id)}
                  onKeyDown={onKeyDown}
                  className={`shrink-0 items-center justify-between gap-3 rounded-ctl border px-2 py-2 text-left text-[13px] @3xl:flex @3xl:w-full @3xl:px-3 @3xl:text-sm ${
                    group.id === currentGroup ? "flex" : "hidden"
                  } ${
                    selected
                      ? "border-brand font-bold text-brand @3xl:border-line-strong @3xl:bg-ink @3xl:font-semibold @3xl:text-surface @3xl:shadow-hard-sm"
                      : "border-transparent text-ink-soft hover:border-line-strong hover:bg-surface hover:text-ink"
                  }`}
                >
                  <span className="flex items-center gap-2 whitespace-nowrap">
                    {tab.warn && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-warn" />}
                    {tab.label}
                  </span>
                  {tab.tag ? (
                    <span className="rounded-full bg-brand px-1.5 py-px text-[10px] font-bold text-brand-ink">{tab.tag}</span>
                  ) : tab.count !== undefined ? (
                    <span className={`hidden font-mono text-xs tabular-nums @3xl:inline ${selected ? "text-surface/70" : "text-ink-faint"}`}>
                      {tab.count}
                    </span>
                  ) : null}
                </button>
              );
            })}
              </div>
            ))}
          </div>
          {moreRight && (
            <span
              aria-hidden
              className="pointer-events-none absolute inset-y-0 right-0 flex w-12 items-center justify-end bg-gradient-to-l from-[var(--c-base)] via-[var(--c-base)]/80 to-transparent pr-0.5 text-lg font-bold text-ink-soft @3xl:hidden"
            >
              ›
            </span>
          )}
          </div>
        </nav>

        <div className="min-w-0">
          {tabs.map((tab) => (
            <div
              key={tab.id}
              id={`panel-${tab.id}`}
              role="tabpanel"
              aria-labelledby={`tab-${tab.id}`}
              hidden={tab.id !== current}
              className="animate-rise space-y-10"
            >
              {tab.panel}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
