"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { useLang } from "@/components/i18n/Language";
import type { Language } from "@/lib/i18n";
import { buildApplicationText } from "@/lib/research/application-text";
import type { CompetitorResearchResult } from "@/lib/research/types";
import { track } from "@/lib/track";

/** Window event that opens the dialog from anywhere in the report. */
export const OPEN_APPLICATION_EVENT = "rivalfolio:open-application";

function CopyButton({ text, label, event }: { text: string; label: string; event: string }) {
  const { t } = useLang();
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          track(event);
          setDone(true);
          setTimeout(() => setDone(false), 1500);
        } catch {
          /* clipboard blocked: the text is still selectable */
        }
      }}
      className="shrink-0 rounded-ctl border border-line-strong bg-surface px-3 py-1 text-xs font-semibold text-ink hover:text-brand"
    >
      {done ? t("Kopyalandı ✓", "Copied ✓") : label}
    </button>
  );
}

/** "Başvuru metni": draft application paragraphs from the report, ready to copy. */
export function ApplicationDialog({
  result,
  lang,
  onClose,
}: {
  result: CompetitorResearchResult;
  lang: Language;
  onClose: () => void;
}) {
  const { t } = useLang();
  const text = useMemo(() => buildApplicationText(result, lang), [result, lang]);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    track("application_open");
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby="application-title"
      className="m-auto max-h-[90vh] w-[min(46rem,calc(100vw-2rem))] overflow-hidden rounded-card border-[1.5px] border-line-strong bg-surface p-0 text-ink shadow-hard-lg backdrop:bg-black/50"
    >
      <div className="flex max-h-[90vh] flex-col">
        <header className="flex items-start justify-between gap-4 border-b border-line p-5">
          <div>
            <h2 id="application-title" className="font-display text-2xl font-black tracking-tight">
              {t("Başvuru metni taslağı", "Application text draft")}
            </h2>
            <p className="mt-1 text-sm leading-6 text-ink-soft">
              {t(
                "TÜBİTAK BiGG, KOSGEB ve yarışma başvurularının pazar ve rakip bölümleri için. Köşeli parantezli [ ] yerleri sen doldur; metni kendi cümlelerinle düzenle.",
                "For the market and competitor parts of grant, incubator and competition applications. Fill in the [ ] parts and edit the text in your own words.",
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            aria-label={t("Kapat", "Close")}
            className="text-2xl leading-none text-ink-faint hover:text-ink"
          >
            ×
          </button>
        </header>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {text.sections.map((section) => (
            <section key={section.id} aria-labelledby={`app-${section.id}`}>
              <div className="flex items-center justify-between gap-3">
                <h3 id={`app-${section.id}`} className="text-sm font-bold uppercase tracking-wide text-ink">
                  {section.title}
                </h3>
                <CopyButton text={section.body} label={t("Kopyala", "Copy")} event="application_copy_section" />
              </div>
              <p className="mt-2 whitespace-pre-line rounded-ctl border border-line bg-surface-2 p-3 text-sm leading-6 text-ink-soft [overflow-wrap:anywhere]">
                {section.body}
              </p>
            </section>
          ))}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line p-4">
          <p className="max-w-md text-xs leading-5 text-ink-faint">
            {t(
              "Başvuru kurallarını kontrol et: bazı programlar yapay zekâ kullanımını beyan etmeni ister. Rakamlar kaynaklardan alındı; göndermeden önce kaynakları aç.",
              "Check the program's rules: some ask you to declare AI use. Figures come from the sources; open them before you submit.",
            )}
          </p>
          <CopyButton text={text.all} label={t("Tümünü kopyala", "Copy all")} event="application_copy_all" />
        </footer>
      </div>
    </dialog>
  );
}
