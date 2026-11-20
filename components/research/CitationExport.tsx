"use client";

import { useState } from "react";

import { useLang } from "@/components/i18n/Language";
import { formatCitations, type CitableSource, type CitationFormat } from "@/lib/research/citations";

type CopyState = "idle" | "copied" | "failed";

/** Older or restricted browsers (no clipboard permission): copy through a hidden textarea. */
function legacyCopy(text: string): boolean {
  const area = document.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  area.style.position = "fixed";
  area.style.opacity = "0";
  document.body.appendChild(area);
  area.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(area);
  }
}

/** Copies the whole source list as APA or BibTeX text (for reports and theses). */
export function CitationExport({ sources }: { sources: CitableSource[] }) {
  const { lang, t } = useLang();
  const [state, setState] = useState<{ format: CitationFormat; status: CopyState } | null>(null);

  async function copy(format: CitationFormat) {
    const text = formatCitations(sources, format, { accessed: new Date(), lang });
    let copied = false;
    try {
      await navigator.clipboard.writeText(text);
      copied = true;
    } catch {
      copied = legacyCopy(text);
    }
    setState({ format, status: copied ? "copied" : "failed" });
    setTimeout(() => setState(null), 2500);
  }

  const button =
    "rounded-ctl border border-line-strong bg-surface px-2.5 py-1 text-xs font-semibold text-ink-soft transition-colors hover:border-brand hover:text-brand";

  const label = (format: CitationFormat, name: string) => {
    if (state?.format !== format) return t(`${name} olarak kopyala`, `Copy as ${name}`);
    return state.status === "copied"
      ? t("Kopyalandı ✓", "Copied ✓")
      : t("Kopyalanamadı", "Could not copy");
  };

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="font-mono text-[11px] tracking-wider text-ink-faint uppercase">
        {t("Kaynakçayı aktar", "Export sources")}
      </span>
      <button type="button" onClick={() => copy("apa")} className={button}>
        {label("apa", "APA")}
      </button>
      <button type="button" onClick={() => copy("bibtex")} className={button}>
        {label("bibtex", "BibTeX")}
      </button>
    </div>
  );
}
