"use client";

import { useState } from "react";

import { useLang } from "@/components/i18n/Language";
import { saveHistoryNote } from "@/lib/auth/client";

/** Same limit as the server (lib/history/store.ts MAX_NOTE_CHARS). */
const MAX_NOTE_CHARS = 1000;

type SaveState = { kind: "idle" } | { kind: "saving" } | { kind: "saved" } | { kind: "error"; message: string };

/**
 * The user's own note on a saved research. Shown only for results in the
 * signed-in user's history; the note is private (RLS) and never sent to the AI.
 */
export function HistoryNote({
  historyId,
  initialNote,
  onSaved,
}: {
  historyId: string;
  initialNote: string;
  onSaved?: (note: string) => void;
}) {
  const { lang, t } = useLang();
  const [note, setNote] = useState(initialNote);
  const [saved, setSaved] = useState(initialNote);
  const [state, setState] = useState<SaveState>({ kind: "idle" });
  const changed = note.trim() !== saved.trim();

  async function save() {
    setState({ kind: "saving" });
    try {
      const stored = await saveHistoryNote(historyId, note, lang);
      setSaved(stored);
      setNote(stored);
      setState({ kind: "saved" });
      onSaved?.(stored);
    } catch (err) {
      setState({
        kind: "error",
        message:
          err instanceof Error
            ? err.message
            : t("Not kaydedilemedi. Lütfen tekrar dene.", "The note could not be saved. Please try again."),
      });
    }
  }

  return (
    <section
      aria-labelledby={`note-heading-${historyId}`}
      className="mb-6 rounded-card border-[1.5px] border-line bg-surface px-4 py-4"
    >
      <label
        id={`note-heading-${historyId}`}
        htmlFor={`note-${historyId}`}
        className="block text-sm font-bold text-ink"
      >
        📝 {t("Notların", "Your notes")}
      </label>
      <p className="mt-1 text-xs leading-5 text-ink-faint">
        {t(
          "Bu araştırmayla ilgili aklına gelenleri yaz: kiminle görüşeceksin, neyi kontrol edeceksin… Notu sadece sen görürsün.",
          "Write down what comes to mind about this research: who to talk to, what to check… Only you can see this note.",
        )}
      </p>
      <textarea
        id={`note-${historyId}`}
        rows={3}
        value={note}
        maxLength={MAX_NOTE_CHARS}
        onChange={(e) => {
          setNote(e.target.value);
          if (state.kind !== "saving") setState({ kind: "idle" });
        }}
        placeholder={t(
          "Örn: Demo Rakip A'nın fiyatını mağazadan kontrol et; 3 çiftçiyle görüşme ayarla.",
          "E.g. Check Competitor A's price in the store; set up interviews with 3 farmers.",
        )}
        disabled={state.kind === "saving"}
        className="mt-3 block w-full resize-y rounded-ctl border border-line-strong bg-surface-2 px-3 py-2.5 text-sm leading-6 text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-brand focus:ring-4 focus:ring-brand-soft disabled:opacity-70"
      />
      <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
        <span
          role="status"
          className={`text-xs ${state.kind === "error" ? "font-medium text-warn" : "text-ink-faint"}`}
        >
          {state.kind === "saving"
            ? t("Kaydediliyor…", "Saving…")
            : state.kind === "saved" && !changed
              ? t("Not kaydedildi ✓", "Note saved ✓")
              : state.kind === "error"
                ? state.message
                : changed
                  ? t("Kaydedilmemiş değişiklik var.", "You have unsaved changes.")
                  : ""}
        </span>
        <div className="flex items-center gap-3">
          <span className="font-mono text-xs tabular-nums text-ink-faint">
            {note.length}/{MAX_NOTE_CHARS}
          </span>
          <button
            type="button"
            onClick={save}
            disabled={!changed || state.kind === "saving"}
            className="rounded-ctl border border-line-strong bg-brand px-4 py-2 text-sm font-bold text-brand-ink shadow-hard-sm transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0"
          >
            {t("Notu kaydet", "Save note")}
          </button>
        </div>
      </div>
    </section>
  );
}
