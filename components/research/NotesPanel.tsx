"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";

import { useLang } from "@/components/i18n/Language";
import { saveHistoryNote } from "@/lib/auth/client";
import {
  readNotes,
  readNotesPosition,
  writeNotes,
  writeNotesPosition,
  type NotesPosition,
} from "@/lib/research/notes";

const WIDTH = 340;
const HEIGHT = 300;
const MARGIN = 16;
/** Same limit as the server (lib/history/store.ts). */
const MAX_SYNCED_CHARS = 1000;
const SYNC_DELAY_MS = 1200;

/** Phones get a bottom sheet instead of a draggable window. */
function useIsSmall(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia("(max-width: 639px)");
      query.addEventListener("change", onChange);
      return () => query.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(max-width: 639px)").matches,
    () => false,
  );
}

function clampPosition({ x, y }: NotesPosition): NotesPosition {
  const maxX = Math.max(MARGIN, window.innerWidth - WIDTH - MARGIN);
  const maxY = Math.max(MARGIN, window.innerHeight - HEIGHT - MARGIN);
  return { x: Math.min(Math.max(MARGIN, x), maxX), y: Math.min(Math.max(MARGIN, y), maxY) };
}

/**
 * "My notes": a small window that stays on screen while the user scrolls the
 * report. It can be dragged anywhere (position is remembered), saves as you
 * type and is added to the PDF. Notes are kept in this browser; when the
 * research is saved to the signed-in user's account (`historyId`), they are
 * also stored with it, so they show up on other devices and in the history.
 */
export function NotesPanel({
  reportId,
  historyId,
  initialNote,
  onSynced,
}: {
  reportId: string;
  historyId?: string;
  initialNote?: string;
  onSynced?: (note: string) => void;
}) {
  const { lang, t } = useLang();
  const small = useIsSmall();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(() => (initialNote?.trim() ? initialNote : readNotes(reportId)));
  const [saved, setSaved] = useState(true);
  // Account copy: "dirty" = changed since the last successful save.
  const [sync, setSync] = useState<"idle" | "dirty" | "saving" | "error">("idle");
  const onSyncedRef = useRef(onSynced);
  useEffect(() => {
    onSyncedRef.current = onSynced;
  });
  const [position, setPosition] = useState<NotesPosition | null>(() => readNotesPosition());
  const drag = useRef<{ dx: number; dy: number } | null>(null);
  const areaRef = useRef<HTMLTextAreaElement>(null);

  // Save shortly after typing stops.
  useEffect(() => {
    if (saved) return;
    const id = window.setTimeout(() => {
      writeNotes(reportId, text);
      setSaved(true);
    }, 400);
    return () => window.clearTimeout(id);
  }, [text, saved, reportId]);

  // Also save to the account a little later (fewer requests while typing).
  useEffect(() => {
    if (!historyId || sync !== "dirty") return;
    const id = window.setTimeout(() => {
      setSync("saving");
      saveHistoryNote(historyId, text.slice(0, MAX_SYNCED_CHARS), lang)
        .then((note) => {
          // Typing during the request marks it dirty again; keep that.
          setSync((current) => (current === "saving" ? "idle" : current));
          onSyncedRef.current?.(note);
        })
        .catch(() => setSync((current) => (current === "saving" ? "error" : current)));
    }, SYNC_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [historyId, sync, text, lang]);

  // Keep the window inside the screen when the window size changes.
  useEffect(() => {
    const onResize = () => setPosition((p) => (p ? clampPosition(p) : p));
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  function show() {
    setOpen(true);
    requestAnimationFrame(() => areaRef.current?.focus());
  }

  function startDrag(event: PointerEvent<HTMLDivElement>) {
    if (small || (event.target as HTMLElement).closest("button")) return;
    const box = event.currentTarget.parentElement!.getBoundingClientRect();
    drag.current = { dx: event.clientX - box.left, dy: event.clientY - box.top };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function moveDrag(event: PointerEvent<HTMLDivElement>) {
    if (!drag.current) return;
    setPosition(clampPosition({ x: event.clientX - drag.current.dx, y: event.clientY - drag.current.dy }));
  }

  function endDrag() {
    if (!drag.current) return;
    drag.current = null;
    if (position) writeNotesPosition(position);
  }

  const hasNotes = text.trim().length > 0;

  if (!open) {
    return (
      <button
        type="button"
        onClick={show}
        aria-label={t("Notlarım", "My notes")}
        className="fixed bottom-4 right-4 z-40 in-data-[consent=open]:bottom-52 sm:in-data-[consent=open]:bottom-44 flex items-center gap-2 rounded-full border-[1.5px] border-line-strong bg-mark p-3 text-sm font-bold text-ink in-data-[theme=dark]:bg-brand in-data-[theme=dark]:text-brand-ink shadow-hard transition-transform hover:-translate-y-0.5 sm:bottom-5 sm:right-5 sm:px-4 sm:py-2.5"
      >
        <span aria-hidden className="text-base leading-none sm:text-sm">✎</span>
        {/* Phones: icon only, so the button covers less of the report. */}
        <span className="hidden sm:inline">{t("Notlarım", "My notes")}</span>
        {hasNotes && <span aria-label={t("not var", "has notes")} className="h-2 w-2 rounded-full bg-brand in-data-[theme=dark]:bg-brand-ink" />}
      </button>
    );
  }

  const place = position ?? {
    x: window.innerWidth - WIDTH - MARGIN - 8,
    y: window.innerHeight - HEIGHT - MARGIN - 8,
  };

  return (
    <section
      role="dialog"
      aria-label={t("Notlarım", "My notes")}
      onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
      style={small ? undefined : { left: place.x, top: place.y, width: WIDTH, height: HEIGHT }}
      className={`fixed z-50 flex flex-col overflow-hidden border-[1.5px] border-line-strong bg-surface shadow-hard-lg ${
        small ? "inset-x-0 bottom-0 h-[55vh] rounded-t-card" : "rounded-card"
      }`}
    >
      <div
        onPointerDown={startDrag}
        onPointerMove={moveDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className={`flex items-center justify-between gap-2 border-b border-line bg-mark px-3 py-2 text-ink in-data-[theme=dark]:bg-brand in-data-[theme=dark]:text-brand-ink ${
          small ? "" : "cursor-grab touch-none select-none active:cursor-grabbing"
        }`}
        title={small ? undefined : t("Taşımak için sürükle", "Drag to move")}
      >
        <p className="flex items-center gap-2 text-sm font-bold">
          {!small && <span aria-hidden className="tracking-tighter opacity-60">⋮⋮</span>}
          {t("Notlarım", "My notes")}
        </p>
        <div className="flex items-center gap-2">
          <span aria-live="polite" className="text-xs">
            {sync === "error"
              ? t("Hesaba kaydedilemedi", "Not saved to account")
              : !saved || sync === "dirty" || sync === "saving"
                ? t("Kaydediliyor…", "Saving…")
                : hasNotes
                  ? t("Kaydedildi ✓", "Saved ✓")
                  : ""}
          </span>
          <button
            type="button"
            onClick={() => setOpen(false)}
            aria-label={t("Notları küçült", "Minimise notes")}
            className="flex h-7 w-7 items-center justify-center rounded-ctl text-lg font-bold leading-none hover:bg-ink/10"
          >
            –
          </button>
        </div>
      </div>
      <label htmlFor="report-notes" className="sr-only">
        {t("Bu rapor için notların", "Your notes for this report")}
      </label>
      <textarea
        data-clarity-mask="true"
        id="report-notes"
        ref={areaRef}
        value={text}
        maxLength={historyId ? MAX_SYNCED_CHARS : undefined}
        onChange={(event) => {
          setText(event.target.value);
          setSaved(false);
          if (historyId) setSync("dirty");
        }}
        placeholder={t(
          "Aklına gelenleri yaz: denemek istediğin fikirler, konuşacağın kişiler, sorular…",
          "Write what comes to mind: ideas to try, people to talk to, questions…",
        )}
        className="min-h-0 flex-1 resize-none bg-surface px-3 py-2.5 text-sm leading-6 text-ink placeholder:text-ink-faint focus:outline-none"
      />
      <p className="border-t border-line px-3 py-1.5 text-[11px] leading-4 text-ink-faint">
        {historyId
          ? t(
              "Bu araştırmayla birlikte hesabına kaydedilir ve PDF'e eklenir.",
              "Saved to your account with this research and added to the PDF.",
            )
          : t(
              "Yalnızca bu tarayıcıda saklanır ve PDF'e eklenir.",
              "Kept only in this browser and added to the PDF.",
            )}
      </p>
    </section>
  );
}
