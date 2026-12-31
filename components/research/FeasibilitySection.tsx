"use client";

import { useLang } from "@/components/i18n/Language";
import {
  FEASIBILITY_EMPTY,
  FEASIBILITY_NOTE,
  FEASIBILITY_SECTIONS,
  FEASIBILITY_VERDICTS,
} from "@/lib/research/feasibility";
import type { AgentFailure, FeasibilityReport, FeasibilityVerdict, ResearchStep, SwotItem } from "@/lib/research/types";

import { AgentFailureNotice } from "./AgentFailureNotice";
import { SourceRef } from "./CompetitorCard";

const HEADING = "font-display text-2xl font-bold tracking-tight text-ink";
const LABEL = "font-mono text-[11px] font-medium tracking-wider text-ink-faint uppercase";
const CARD = "rounded-card border border-line-strong bg-surface p-5 shadow-hard-sm";

const VERDICT_STYLES: Record<FeasibilityVerdict, string> = {
  viable: "bg-tag text-tag-ink",
  conditional: "bg-mark text-ink in-data-[theme=dark]:bg-brand in-data-[theme=dark]:text-brand-ink",
  weak: "border border-warn bg-warn-soft text-warn",
};

interface FeasibilitySectionProps {
  /** Deep Analysis only; absent in Quick and in older saved results. */
  report?: FeasibilityReport;
  failure?: AgentFailure;
  /** Re-runs only this step on the same report. Omitted when a retry is not possible. */
  onRetryStep?: (step: ResearchStep) => Promise<void>;
  refNumbers: ReadonlyMap<string, number>;
}

/** Deep Analysis: can this idea work? Built from the sourced findings. */
export function FeasibilitySection({ report, failure, refNumbers, onRetryStep }: FeasibilitySectionProps) {
  const { lang, t } = useLang();
  if (!report && !failure) return null;

  const refs = (item: SwotItem) => (
    <span className="ml-1.5 inline-flex flex-wrap gap-1">
      {item.sources.map((s) => (
        <SourceRef key={s.url} number={refNumbers.get(s.url) ?? 0} />
      ))}
    </span>
  );

  return (
    <section aria-labelledby="feasibility-heading" className="scroll-mt-6">
      <h3 id="feasibility-heading" className={HEADING}>
        {t("Fizibilite raporu", "Feasibility report")}
      </h3>

      {!report && failure && (
        <div className="mt-4">
          <AgentFailureNotice
            title={t("Fizibilite raporu hazırlanamadı", "The feasibility report could not be prepared")}
            failure={failure}
            onRetry={failure.retryToken && onRetryStep ? () => onRetryStep("feasibility") : undefined}
            detail={t("Raporun geri kalanı bundan etkilenmedi.", "The rest of the report is not affected.")}
          />
        </div>
      )}

      {report && (
        <div className="mt-4 space-y-5">
          <div className={CARD}>
            <p className={LABEL}>{t("Sonuç", "Verdict")}</p>
            <p className="mt-2">
              <span className={`inline-block rounded-full px-4 py-1 font-display text-lg font-bold ${VERDICT_STYLES[report.verdict]}`}>
                {FEASIBILITY_VERDICTS[report.verdict][lang]}
              </span>
            </p>
            <p className="mt-3 max-w-3xl font-display text-lg leading-8 text-ink">
              {report.verdictReason.text}
              {refs(report.verdictReason)}
            </p>
            {report.conditions.length > 0 && (
              <div className="mt-4 border-t border-line pt-4">
                <h4 className="text-sm font-bold text-ink">{t("Tutması için gerekenler", "What must hold for it to work")}</h4>
                <ol className="mt-2 space-y-2">
                  {report.conditions.map((item, i) => (
                    <li key={item.text} className="flex gap-2.5 text-sm leading-6 text-ink-soft">
                      <span aria-hidden className="font-mono font-semibold text-brand">{i + 1}.</span>
                      <span>
                        {item.text}
                        {refs(item)}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            )}
            <p className="mt-4 max-w-3xl text-xs leading-5 text-ink-faint">{FEASIBILITY_NOTE[lang]}</p>
          </div>

          <div className="grid gap-4 @lg:grid-cols-2">
            {FEASIBILITY_SECTIONS.map(({ key, label }) => (
              <div key={key} className={CARD}>
                <h4 className="font-display text-lg font-bold text-ink">{label[lang]}</h4>
                {report[key].length > 0 ? (
                  <ul className="mt-2 space-y-2">
                    {report[key].map((item) => (
                      <li key={item.text} className="flex gap-2.5 text-sm leading-6 text-ink-soft">
                        <span aria-hidden className="mt-[0.8em] h-px w-3 shrink-0 bg-brand" />
                        <span>
                          {item.text}
                          {refs(item)}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm italic text-ink-faint">{FEASIBILITY_EMPTY[lang]}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
