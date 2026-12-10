import { createContext, useContext } from "react";

import { useLang } from "@/components/i18n/Language";
import {
  IMPACT_CRITERIA,
  LIKELIHOOD_CRITERIA,
  MATRIX_NOTE,
  levelLabel,
  matrixPriority,
} from "@/lib/research/analysis-criteria";
import type {
  AgentFailure,
  AnalysisInput,
  MatrixItem,
  MatrixLevel,
  SourceLink,
  SwotAnalysis,
  SwotItem,
} from "@/lib/research/types";

import { AgentFailureNotice } from "./AgentFailureNotice";
import { SourceRef } from "./CompetitorCard";

/** Anchor prefix of the source list the [n] links point to ("kaynak" → #kaynak-3). */
const RefPrefix = createContext("kaynak");

const HEADING = "font-display text-2xl font-bold tracking-tight text-ink";
const LABEL = "font-mono text-[11px] font-medium tracking-wider text-ink-faint uppercase";
const CARD = "rounded-card border border-line-strong bg-surface p-5 shadow-hard-sm";

/** Opportunities and threats keep the same colours as in the PDF report (blue / red). */
const KIND = {
  opportunity: { chip: "bg-sky-700 text-white", text: "text-sky-700 in-data-[theme=dark]:text-sky-300" },
  threat: { chip: "bg-rose-600 text-white", text: "text-rose-600 in-data-[theme=dark]:text-rose-300" },
} as const;
type Kind = keyof typeof KIND;

interface Coded extends MatrixItem {
  code: string;
  kind: Kind;
}

const INPUT_LABELS: Record<AnalysisInput, { tr: string; en: string }> = {
  competitor: { tr: "rakip", en: "competitor" },
  market: { tr: "pazar", en: "market" },
  grant: { tr: "hibe", en: "grant" },
};

/** High → low on the vertical axis, low → high on the horizontal axis. */
const IMPACT_ROWS: MatrixLevel[] = ["high", "medium", "low"];
const LIKELIHOOD_COLS: MatrixLevel[] = ["low", "medium", "high"];

function Sources({ sources, refNumbers }: { sources: SourceLink[]; refNumbers: ReadonlyMap<string, number> }) {
  const prefix = useContext(RefPrefix);
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {sources.map((source) => {
        const number = refNumbers.get(source.url);
        return number ? (
          <SourceRef key={source.url} number={number} prefix={prefix} />
        ) : (
          <a
            key={source.url}
            href={source.url}
            target="_blank"
            rel="noopener noreferrer"
            className="font-mono text-xs font-medium text-brand underline-offset-2 hover:underline"
            title={source.title}
          >
            [↗]
          </a>
        );
      })}
    </span>
  );
}

function Code({ item }: { item: Coded }) {
  return (
    <span
      className={`inline-flex min-w-8 items-center justify-center rounded-full px-1.5 py-0.5 font-mono text-[11px] font-semibold ${KIND[item.kind].chip}`}
    >
      {item.code}
    </span>
  );
}

function SwotBox({
  title,
  letter,
  items,
  refNumbers,
  codes,
}: {
  title: string;
  letter: string;
  items: SwotItem[];
  refNumbers: ReadonlyMap<string, number>;
  /** Matrix codes (F1, T2…) for opportunities and threats. */
  codes?: Coded[];
}) {
  const { t } = useLang();
  return (
    <div className={CARD}>
      <div className="flex items-center gap-2">
        <span className="grid size-7 place-items-center rounded-full bg-tag font-display text-sm font-bold text-tag-ink">
          {letter}
        </span>
        <h4 className="font-display text-lg font-bold text-ink">{title}</h4>
      </div>
      {items.length === 0 ? (
        <p className="mt-3 text-sm text-ink-faint">{t("Kaynaklı madde yok.", "No sourced item.")}</p>
      ) : (
        <ul className="mt-3 space-y-2.5">
          {items.map((item, index) => (
            <li key={item.text} className="flex gap-2 text-sm leading-6 text-ink-soft">
              {codes ? (
                <span className="mt-0.5 shrink-0">
                  <Code item={codes[index]} />
                </span>
              ) : (
                <span aria-hidden className="mt-2.5 size-1.5 shrink-0 rounded-full bg-ink-faint" />
              )}
              <span className="min-w-0">
                {item.text} <Sources sources={item.sources} refNumbers={refNumbers} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RiskMatrix({ items }: { items: Coded[] }) {
  const { lang, t } = useLang();
  return (
    <div className="flex gap-2">
      {/* Vertical axis: impact */}
      <div className="flex w-5 shrink-0 items-center justify-center">
        <span className={`${LABEL} -rotate-90 whitespace-nowrap`}>{t("Etki →", "Impact →")}</span>
      </div>
      <div className="min-w-0 flex-1">
        <div className="grid grid-cols-[auto_repeat(3,minmax(0,1fr))] gap-1.5">
          {IMPACT_ROWS.map((impact) => (
            <div key={impact} className="contents">
              <span className="flex items-center pr-1 text-xs font-semibold text-ink-faint">
                {levelLabel(impact, lang)}
              </span>
              {LIKELIHOOD_COLS.map((likelihood) => {
                const here = items.filter((i) => i.impact === impact && i.likelihood === likelihood);
                const first = impact === "high" && likelihood === "high";
                return (
                  <div
                    key={likelihood}
                    className={`relative flex min-h-20 flex-wrap content-start gap-1 rounded-lg border p-2 ${
                      first ? "border-brand bg-brand-soft" : "border-line bg-surface"
                    }`}
                  >
                    {first && (
                      <span className="w-full font-mono text-[10px] font-semibold tracking-wider text-brand uppercase">
                        {t("Önce ilgilen", "Act first")}
                      </span>
                    )}
                    {here.map((item) => (
                      <Code key={item.code} item={item} />
                    ))}
                  </div>
                );
              })}
            </div>
          ))}
          <span />
          {LIKELIHOOD_COLS.map((likelihood) => (
            <span key={likelihood} className="text-center text-xs font-semibold text-ink-faint">
              {levelLabel(likelihood, lang)}
            </span>
          ))}
        </div>
        <p className={`${LABEL} mt-1.5 text-center`}>{t("Olasılık →", "Likelihood →")}</p>
      </div>
    </div>
  );
}

function Criteria() {
  const { lang, t } = useLang();
  const block = (title: string, criteria: typeof IMPACT_CRITERIA) => (
    <div>
      <p className="font-semibold text-ink">{title}</p>
      <ul className="mt-1 space-y-1">
        {(["high", "medium", "low"] as const).map((level) => (
          <li key={level}>
            <span className="font-semibold text-ink-soft">{levelLabel(level, lang)}:</span>{" "}
            {criteria[level][lang]}
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <details className="text-xs leading-5 text-ink-soft">
      <summary className="cursor-pointer font-semibold text-brand">
        {t("Puanlar nasıl veriliyor?", "How are the scores given?")}
      </summary>
      <div className="mt-2 grid gap-3 @lg:grid-cols-2">
        {block(t("Etki", "Impact"), IMPACT_CRITERIA)}
        {block(t("Olasılık", "Likelihood"), LIKELIHOOD_CRITERIA)}
      </div>
    </details>
  );
}

interface AnalysisSectionProps {
  /** Absent in older saved results, when SWOT was off or when it failed. */
  analysis?: SwotAnalysis;
  failure?: AgentFailure;
  /** Source URL → reference number shared with the source list. */
  refNumbers: ReadonlyMap<string, number>;
  /** Source anchor prefix when the report has its own list (default "kaynak"). */
  refPrefix?: string;
  /** Hides the "built without X findings" note (reports without those parts). */
  hideInputs?: boolean;
}

export function AnalysisSection({ analysis, failure, refNumbers, refPrefix = "kaynak", hideInputs }: AnalysisSectionProps) {
  const { lang, t } = useLang();
  if (!analysis && !failure) return null;

  const opportunities: Coded[] = (analysis?.opportunities ?? []).map((item, i) => ({
    ...item,
    code: `${lang === "en" ? "O" : "F"}${i + 1}`,
    kind: "opportunity",
  }));
  const threats: Coded[] = (analysis?.threats ?? []).map((item, i) => ({
    ...item,
    code: `T${i + 1}`,
    kind: "threat",
  }));
  const ranked = [...opportunities, ...threats].sort((a, b) => matrixPriority(b) - matrixPriority(a));
  const missingInputs = (["competitor", "market", "grant"] as const).filter(
    (input) => !hideInputs && analysis && !analysis.basedOn.includes(input),
  );

  // The main report links to #analysis-heading; other reports get their own id.
  const headingId = refPrefix === "kaynak" ? "analysis-heading" : `${refPrefix}-swot-heading`;

  return (
    <RefPrefix.Provider value={refPrefix}>
    <section aria-labelledby={headingId} className="scroll-mt-6">
      <h3 id={headingId} className={HEADING}>
        {t("SWOT ve Fırsat & Risk Matrisi", "SWOT and Opportunity & Risk Matrix")}
      </h3>

      {!analysis && failure && (
        <div className="mt-4">
          <AgentFailureNotice
            title={t("SWOT analizi hazırlanamadı", "The SWOT analysis could not be prepared")}
            failure={failure}
            detail={t(
              "Raporun geri kalanı bundan etkilenmedi. SWOT, yeni bir araştırmada yeniden hazırlanır.",
              "The rest of the report is not affected. The SWOT is prepared again in a new research.",
            )}
          />
        </div>
      )}

      {analysis && (
        <div className="mt-4 space-y-5">
          {analysis.summary && (
            <p className="max-w-4xl font-display text-lg leading-8 text-ink">{analysis.summary}</p>
          )}
          <p className="max-w-3xl text-xs leading-5 text-ink-faint">
            {t(
              "Yalnızca bu rapordaki kaynaklı bulgulardan hazırlandı; yeni web araması yapılmadı. Her maddenin yanında dayandığı kaynak var.",
              "Prepared only from the sourced findings in this report; no new web search was made. Every item shows the source it rests on.",
            )}
            {missingInputs.length > 0 &&
              ` ${t(
                `Bu analiz ${missingInputs.map((i) => INPUT_LABELS[i].tr).join(" ve ")} bulguları olmadan hazırlandı.`,
                `This analysis was prepared without the ${missingInputs.map((i) => INPUT_LABELS[i].en).join(" and ")} findings.`,
              )}`}
          </p>

          {/* SWOT: 2 × 2 */}
          <div className="grid gap-4 @lg:grid-cols-2">
            <SwotBox title={t("Güçlü yönler", "Strengths")} letter={t("G", "S")} items={analysis.strengths} refNumbers={refNumbers} />
            <SwotBox title={t("Zayıf yönler", "Weaknesses")} letter={t("Z", "W")} items={analysis.weaknesses} refNumbers={refNumbers} />
            <SwotBox
              title={t("Fırsatlar", "Opportunities")}
              letter={t("F", "O")}
              items={analysis.opportunities}
              refNumbers={refNumbers}
              codes={opportunities}
            />
            <SwotBox
              title={t("Tehditler", "Threats")}
              letter="T"
              items={analysis.threats}
              refNumbers={refNumbers}
              codes={threats}
            />
          </div>

          {/* Opportunity & risk matrix: 3 × 3 */}
          {ranked.length > 0 && (
            <div className={`${CARD} space-y-4`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="font-display text-lg font-bold text-ink">
                  {t("Fırsat & Risk Matrisi", "Opportunity & Risk Matrix")}
                </h4>
                <span className="flex flex-wrap gap-3 text-xs text-ink-soft">
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`size-2.5 rounded-full ${KIND.opportunity.chip}`} />
                    {t("Fırsat", "Opportunity")}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className={`size-2.5 rounded-full ${KIND.threat.chip}`} />
                    {t("Tehdit", "Threat")}
                  </span>
                </span>
              </div>

              <div className="grid gap-5 @3xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
                <RiskMatrix items={ranked} />

                <div>
                  <p className={LABEL}>{t("Önem sırasına göre", "By priority")}</p>
                  <ol className="mt-2 space-y-3">
                    {ranked.map((item) => (
                      <li key={item.code} className="flex gap-2 text-sm leading-6">
                        <span className="mt-0.5 shrink-0">
                          <Code item={item} />
                        </span>
                        <span className="min-w-0">
                          <span className="text-ink-soft">{item.text}</span>
                          <span className={`block text-xs font-semibold ${KIND[item.kind].text}`}>
                            {t("Etki", "Impact")}: {levelLabel(item.impact, lang)} ·{" "}
                            {t("Olasılık", "Likelihood")}: {levelLabel(item.likelihood, lang)}
                          </span>
                          {item.reason && <span className="block text-xs leading-5 text-ink-faint">{item.reason}</span>}
                        </span>
                      </li>
                    ))}
                  </ol>
                </div>
              </div>

              <p className="rounded-lg bg-warn-soft px-3 py-2 text-xs leading-5 text-ink-soft">{MATRIX_NOTE[lang]}</p>
              <Criteria />
            </div>
          )}
        </div>
      )}
    </section>
    </RefPrefix.Provider>
  );
}
