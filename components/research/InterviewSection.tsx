"use client";

import { useState } from "react";

import { useLang } from "@/components/i18n/Language";
import type { AgentFailure, InterviewQuestion, ResearchStep } from "@/lib/research/types";

import { AgentFailureNotice } from "./AgentFailureNotice";
import { SourceRef } from "./CompetitorCard";

const HEADING = "font-display text-2xl font-bold tracking-tight text-ink";
const LABEL = "font-mono text-[11px] font-medium tracking-wider text-ink-faint uppercase";
const CARD = "rounded-card border border-line-strong bg-surface p-5 shadow-hard-sm";

interface InterviewSectionProps {
  /** Deep Analysis only; absent in Quick and in older saved results. */
  questions?: InterviewQuestion[];
  failure?: AgentFailure;
  /** Re-runs only this step on the same report. Omitted when a retry is not possible. */
  onRetryStep?: (step: ResearchStep) => Promise<void>;
  refNumbers: ReadonlyMap<string, number>;
}

/** Deep Analysis: customer interview questions built from the sourced findings. */
export function InterviewSection({ questions, failure, refNumbers, onRetryStep }: InterviewSectionProps) {
  const { t } = useLang();
  const [copied, setCopied] = useState(false);
  if (!questions?.length && !failure) return null;

  async function copy() {
    if (!questions) return;
    try {
      await navigator.clipboard.writeText(questions.map((q, i) => `${i + 1}. ${q.question}`).join("\n"));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked (e.g. some in-app browsers): the questions stay on screen.
    }
  }

  return (
    <section aria-labelledby="interview-heading" className="scroll-mt-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 id="interview-heading" className={HEADING}>
          {t("Müşteri görüşme soruları", "Customer interview questions")}
        </h3>
        {questions && questions.length > 0 && (
          <button
            type="button"
            onClick={copy}
            className="rounded-ctl border border-line-strong bg-surface px-3 py-1.5 text-sm font-semibold text-ink shadow-hard-sm hover:bg-surface-2"
          >
            {copied ? t("Kopyalandı ✓", "Copied ✓") : t("Soruları kopyala", "Copy questions")}
          </button>
        )}
      </div>

      {!questions?.length && failure && (
        <div className="mt-4">
          <AgentFailureNotice
            title={t("Görüşme soruları hazırlanamadı", "The interview questions could not be prepared")}
            failure={failure}
            onRetry={failure.retryToken && onRetryStep ? () => onRetryStep("interview") : undefined}
            detail={t("Raporun geri kalanı bundan etkilenmedi.", "The rest of the report is not affected.")}
          />
        </div>
      )}

      {questions && questions.length > 0 && (
        <div className={`${CARD} mt-4`}>
          <p className="max-w-3xl text-xs leading-5 text-ink-faint">
            {t(
              "Fikrini müşterilerle konuşarak sına. Sorular bugün ne yaptıklarını soruyor, \"kullanır mısınız?\" gibi yönlendiren sorular yok. Her soru bu rapordaki kaynaklı bir bulguya dayanıyor.",
              "Test your idea by talking to customers. The questions ask what they do today; there are no leading questions like \"would you use it?\". Each question rests on a sourced finding in this report.",
            )}
          </p>
          <ol className="mt-4 space-y-4">
            {questions.map((q, i) => (
              <li key={q.question} className="flex gap-3">
                <span
                  aria-hidden
                  className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand font-display text-sm font-bold text-brand-ink"
                >
                  {i + 1}
                </span>
                <div className="min-w-0">
                  <p className="font-display text-lg font-semibold leading-snug text-ink">{q.question}</p>
                  <p className="mt-1 text-xs leading-5 text-ink-soft">
                    <span className={`${LABEL} mr-1.5`}>{t("Dayandığı bulgu", "Based on")}</span>
                    {q.basedOn}
                    <span className="ml-1.5 inline-flex flex-wrap gap-1 not-italic">
                      {q.sources.map((s) => (
                        <SourceRef key={s.url} number={refNumbers.get(s.url) ?? 0} />
                      ))}
                    </span>
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </section>
  );
}
