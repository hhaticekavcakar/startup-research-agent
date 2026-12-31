import { createContext, useContext, useState } from "react";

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
  ResearchStep,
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
  patent: { tr: "patent", en: "patent" },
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
        <p className="mt-2 text-center text-[11px] leading-4 text-ink-soft">
          {t(
            "Sağ üst: hemen ele al · ortası: planla · sol alt: takip et",
            "Top right: act now · middle: plan · bottom left: keep an eye",
          )}
        </p>
      </div>
    </div>
  );
}

type Tr = { tr: string; en: string };

/**
 * General next steps by kind and priority. These are guidance patterns, not
 * findings; used when the analysis returned no steps of its own (`actions`).
 */
function guidance(item: Coded): { label: Tr; steps: Tr[] } {
  const priority = matrixPriority(item);
  const band = priority >= 9 ? "now" : priority >= 4 ? "plan" : "watch";
  if (item.kind === "threat") {
    if (band === "now")
      return {
        label: { tr: "Hemen ele al", en: "Deal with it now" },
        steps: [
          { tr: "Bu riskin fikrini nasıl durdurabileceğini tek cümleyle yaz.", en: "Write in one sentence how this risk could stop your idea." },
          { tr: "Riski azaltacak bir önlem seç: farklılaş, daha dar bir kitleyle başla ya da küçük bir pilot yap.", en: "Pick a way to reduce it: stand out, start with a narrower group or run a small pilot." },
          { tr: "Müşteri görüşmelerinde bu konuyu mutlaka sor.", en: "Always ask about it in your customer interviews." },
        ],
      };
    if (band === "plan")
      return {
        label: { tr: "Planla", en: "Plan for it" },
        steps: [
          { tr: "Bu risk gerçekleşirse ne yapacağını önceden yaz (B planı).", en: "Write down what you would do if it happens (plan B)." },
          { tr: "Kaynağı oku; riskin senin pazarında ne kadar geçerli olduğunu kontrol et.", en: "Read the source and check how much it applies to your market." },
        ],
      };
    return {
      label: { tr: "Takip et", en: "Keep an eye on it" },
      steps: [
        { tr: "Şimdilik zaman harcama; ayda bir değişip değişmediğine bak.", en: "Do not spend time on it yet; check once a month whether it changes." },
      ],
    };
  }
  if (band === "now")
    return {
      label: { tr: "Hemen değerlendir", en: "Use it now" },
      steps: [
        { tr: "Bu fırsatı ürününün ana mesajına koy.", en: "Put this opportunity at the heart of your product message." },
        { tr: "Talebi küçük bir denemeyle test et: tek sayfalık bir site, bir anket ya da 5 görüşme.", en: "Test demand with a small trial: a one-page site, a survey or 5 interviews." },
        { tr: "Kaynaktaki rakamın senin pazarın için de geçerli olduğunu kontrol et.", en: "Check that the figure in the source also holds for your market." },
      ],
    };
  if (band === "plan")
    return {
      label: { tr: "Sıraya al", en: "Line it up" },
      steps: [
        { tr: "İlk sürümden sonra ekleyebileceğin bir özellik ya da kanal olarak not al.", en: "Note it as a feature or channel to add after your first version." },
        { tr: "Bu fırsattan yararlanan bir rakip var mı, rakipler sekmesinde bak.", en: "Check the competitors tab: does any rival already use it?" },
      ],
    };
  return {
    label: { tr: "Not et", en: "Note it" },
    steps: [{ tr: "Şimdilik öncelik değil; ileride tekrar bak.", en: "Not a priority yet; come back to it later." }],
  };
}

/** "What to do?": opens on hover (mouse) or tap (touch), stays open on click. */
function WhatToDo({ item }: { item: Coded }) {
  const { lang, t } = useLang();
  const [pinned, setPinned] = useState(false);
  const [hover, setHover] = useState(false);
  const open = pinned || hover;
  const { label, steps: general } = guidance(item);
  // Steps written for this item; older saved results fall back to general advice.
  const own = item.actions?.length ? item.actions : null;
  const steps = own ?? general.map((step) => step[lang]);
  const id = `todo-${item.code}`;
  return (
    <span className="relative mt-1 inline-block" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setPinned((v) => !v)}
        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors ${
          open ? "border-brand bg-brand text-brand-ink" : "border-line-strong text-ink-soft hover:border-brand hover:text-brand"
        }`}
      >
        {t("Ne yapmalı?", "What to do?")} <span aria-hidden>{open ? "▴" : "▾"}</span>
      </button>
      {open && (
        <span
          id={id}
          role="note"
          className="absolute left-0 top-full z-30 mt-1.5 block w-[min(19rem,78vw)] rounded-card border-[1.5px] border-line-strong bg-surface p-3 text-left shadow-hard"
        >
          <span className={`block font-mono text-[11px] font-semibold tracking-wider uppercase ${KIND[item.kind].text}`}>
            {label[lang]}
          </span>
          <span className="mt-1.5 block space-y-1.5">
            {steps.map((step, i) => (
              <span key={i} className="flex gap-2 text-xs leading-5 text-ink-soft">
                <span className="font-mono font-semibold text-brand">{i + 1}.</span>
                <span>{step}</span>
              </span>
            ))}
          </span>
          <span className="mt-2 block border-t border-line pt-1.5 text-[11px] leading-4 text-ink-faint">
            {own
              ? t("Yapay zekâ önerisi; kendi durumuna göre uyarla.", "AI suggestion; adapt it to your case.")
              : t("Genel öneri; kendi durumuna göre uyarla.", "General advice; adapt it to your case.")}
          </span>
        </span>
      )}
    </span>
  );
}

function Criteria() {
  const { lang, t } = useLang();
  const block = (title: string, question: string, criteria: typeof IMPACT_CRITERIA) => (
    <div>
      <p className="font-semibold text-ink">{title}</p>
      <p className="text-ink-faint">{question}</p>
      <ul className="mt-1 space-y-1">
        {(["high", "medium", "low"] as const).map((level, i) => (
          <li key={level}>
            <span className="font-semibold text-ink-soft">
              {levelLabel(level, lang)} ({3 - i}):
            </span>{" "}
            {criteria[level][lang]}
          </li>
        ))}
      </ul>
    </div>
  );
  const steps = [
    t(
      "Yapay zekâ, her fırsat ve tehdide yukarıdaki kaynaklı bulgulara bakarak iki not verir: etki ve olasılık. Notlar aşağıdaki sabit kurallara göre verilir.",
      "The AI gives every opportunity and threat two scores from the sourced findings above: impact and likelihood. The scores follow the fixed rules below.",
    ),
    t("Notlar sayıya çevrilir: Düşük = 1, Orta = 2, Yüksek = 3.", "The scores become numbers: Low = 1, Medium = 2, High = 3."),
    t(
      "İkisi çarpılır ve 1–9 arası bir öncelik puanı çıkar. Liste bu puana göre sıralanır.",
      "The two are multiplied into a priority from 1 to 9. The list is sorted by it.",
    ),
    t(
      "9 alan maddeler (yüksek etki × yüksek olasılık) \u201cÖnce ilgilen\u201d kutusuna düşer.",
      "Items scoring 9 (high impact × high likelihood) land in the \u201cAct first\u201d cell.",
    ),
  ];
  return (
    <details className="text-xs leading-5 text-ink-soft">
      <summary className="cursor-pointer font-semibold text-brand">
        {t("Puanlar nasıl hesaplanıyor?", "How are the scores calculated?")}
      </summary>
      <ol className="mt-2 space-y-1.5">
        {steps.map((step, i) => (
          <li key={i} className="flex gap-2">
            <span className="font-mono font-semibold text-brand">{i + 1}.</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      <p className="mt-3 rounded-lg border border-line bg-surface-2 px-3 py-2">
        <span className="font-semibold text-ink">{t("Örnek: ", "Example: ")}</span>
        {t(
          "\u201cBüyük uygulamalar bu pazara hızla girebilir.\u201d Kaynaklar bunun şu an yaşandığını söylüyorsa olasılık yüksek (3); fikri tek başına durdurabileceği için etki yüksek (3). 3 × 3 = 9 → Önce ilgilen.",
          "\u201cBig apps can enter this market fast.\u201d If the sources say it is happening now, likelihood is high (3); it could stop the idea on its own, so impact is high (3). 3 × 3 = 9 → Act first.",
        )}
      </p>
      <div className="mt-3 grid gap-3 @lg:grid-cols-2">
        {block(t("Etki", "Impact"), t("Olursa fikrin başarısını ne kadar değiştirir?", "If it happens, how much does it change the idea's success?"), IMPACT_CRITERIA)}
        {block(t("Olasılık", "Likelihood"), t("Kaynaklar bunun olduğundan ne kadar emin?", "How sure are the sources that it happens?"), LIKELIHOOD_CRITERIA)}
      </div>
    </details>
  );
}

interface AnalysisSectionProps {
  /** Absent in older saved results, when SWOT was off or when it failed. */
  analysis?: SwotAnalysis;
  failure?: AgentFailure;
  /** Re-runs only this step on the same report. Omitted when a retry is not possible. */
  onRetryStep?: (step: ResearchStep) => Promise<void>;
  /** Source URL → reference number shared with the source list. */
  refNumbers: ReadonlyMap<string, number>;
  /** Source anchor prefix when the report has its own list (default "kaynak"). */
  refPrefix?: string;
  /** Hides the "built without X findings" note (reports without those parts). */
  hideInputs?: boolean;
}

export function AnalysisSection({ analysis, failure, refNumbers, refPrefix = "kaynak", hideInputs, onRetryStep }: AnalysisSectionProps) {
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
  // Patents are left out: Quick never has them, so they are not "missing" there.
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
            onRetry={failure.retryToken && onRetryStep ? () => onRetryStep("analysis") : undefined}
            detail={t(
              "Raporun geri kalanı bundan etkilenmedi.",
              "The rest of the report is not affected.",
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
                          <WhatToDo item={item} />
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
