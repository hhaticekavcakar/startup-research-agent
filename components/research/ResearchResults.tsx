"use client";

import { useState } from "react";

import { useLang } from "@/components/i18n/Language";
import { localeFor, type Language } from "@/lib/i18n";
import { FEASIBILITY_VERDICTS } from "@/lib/research/feasibility";
import { bestOpening, topThreat } from "@/lib/research/opening";
import { ANALYSIS_TYPES, getMarketLabel } from "@/lib/research/options";
import { CAUTION_KINDS, classifySource, sourceKindLabel } from "@/lib/research/source-kind";
import type {
  Competitor,
  CompetitorResearchResult,
  FeasibilityReport,
  GrantResearchResult,
  PatentResearchResult,
  MarketFinding,
  MarketResearchResult,
  ResearchStatus,
  ResearchStep,
  RetryAgent,
  SourceLink,
} from "@/lib/research/types";

import { AgentFailureNotice } from "./AgentFailureNotice";
import { CitationExport } from "./CitationExport";
import {
  CompetitorCard,
  PRICING_MODEL_LABELS,
  SourceRef,
  VerificationBadge,
  sourceHost,
} from "./CompetitorCard";
import { AnalysisSection } from "./AnalysisSection";
import { FeasibilitySection } from "./FeasibilitySection";
import { InterviewSection } from "./InterviewSection";
import { GrantSection } from "./GrantSection";
import { PatentSection } from "./PatentSection";
import { FindingList, MarketSection } from "./MarketSection";
import { ReportTabs, type ReportTab } from "./ReportTabs";
import { OPEN_APPLICATION_EVENT } from "./ApplicationDialog";
import { track } from "@/lib/track";

const STATUS_STYLES: Record<ResearchStatus, { label: string; labelEn: string; className: string }> = {
  completed: { label: "Tamamlandı", labelEn: "Completed", className: "bg-tag text-tag-ink" },
  partial: {
    label: "Kısmi sonuç",
    labelEn: "Partial result",
    className: "border border-dashed border-warn text-warn",
  },
  failed: { label: "Başarısız", labelEn: "Failed", className: "bg-warn-soft text-warn" },
};

/** "gemini+tavily" → "Yapay zekâ (Gemini) + web araması (Tavily)". */
function formatProvider(lang: Language, provider?: string): string {
  const ai = lang === "en" ? "AI" : "Yapay zekâ";
  if (!provider) return lang === "en" ? "AI research" : "Yapay zekâ araştırması";
  const [model, search] = provider.split("+");
  const name = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  return search
    ? lang === "en"
      ? `${ai} (${name(model)}) + web search (${name(search)})`
      : `${ai} (${name(model)}) + web araması (${name(search)})`
    : `${ai} (${name(model)})`;
}

interface IndexedSource {
  number: number;
  title: string;
  url: string;
  /** Names of the competitors that cite this source. */
  citedBy: string[];
}

/**
 * Numbers every unique source URL once, in order of first appearance.
 * Competitor sources come first, so their numbers do not depend on the market
 * results; market sources continue the numbering, then grant and patent sources.
 */
function buildSourceIndex(
  competitors: Competitor[],
  market: MarketResearchResult | undefined,
  marketCitedBy: string,
  gaps: MarketFinding[] = [],
  gapsCitedBy = "",
  grant?: GrantResearchResult,
  patent?: PatentResearchResult,
): IndexedSource[] {
  const byUrl = new Map<string, IndexedSource>();
  const add = (source: SourceLink, citedBy: string) => {
    let entry = byUrl.get(source.url);
    if (!entry) {
      entry = { number: byUrl.size + 1, title: source.title, url: source.url, citedBy: [] };
      byUrl.set(source.url, entry);
    }
    if (!entry.citedBy.includes(citedBy)) entry.citedBy.push(citedBy);
  };

  for (const competitor of competitors) {
    for (const source of competitor.sources) add(source, competitor.name);
    for (const source of competitor.revenue?.sources ?? []) add(source, competitor.name);
  }
  for (const gap of gaps) {
    for (const source of gap.sources) add(source, gapsCitedBy);
  }
  if (market) {
    const marketEntries = [
      ...market.segments,
      ...market.needs,
      ...market.trends,
      ...market.opportunities,
      ...market.barriers,
      ...(market.risks ?? []),
      ...market.marketSize,
    ];
    for (const entry of marketEntries) {
      for (const source of entry.sources) add(source, marketCitedBy);
    }
  }
  for (const program of grant?.programs ?? []) {
    for (const source of program.sources) add(source, program.name);
  }
  for (const item of patent?.patents ?? []) {
    for (const source of item.sources) add(source, item.number);
  }
  return [...byUrl.values()];
}

const HEADING = "font-display text-2xl font-bold tracking-tight text-ink";
const LABEL = "font-mono text-[11px] font-medium tracking-wider text-ink-faint uppercase";
function NotFound() {
  const { t } = useLang();
  return <span className="font-semibold text-warn">{t("Bulunamadı", "Not found")}</span>;
}

/** Guessed page type of a source; caution kinds (marketing, opinion) get a warning style. */
function SourceKindBadge({ source }: { source: IndexedSource }) {
  const { lang } = useLang();
  const kind = classifySource(source);
  const caution = CAUTION_KINDS.has(kind);
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        caution ? "border border-dashed border-warn text-warn" : "bg-tag text-tag-ink"
      }`}
    >
      {sourceKindLabel(kind, lang)}
    </span>
  );
}

interface ResearchResultsProps {
  result: CompetitorResearchResult;
  /** Takes the user back to the idea field. */
  onNewResearch?: () => void;
  /** Re-runs one failed agent from its saved search results (no new search). */
  onRetryAgent?: (agent: RetryAgent) => Promise<void>;
  /** Re-runs one failed step (SWOT, interview questions, feasibility) on this report. */
  onRetryStep?: (step: ResearchStep) => Promise<void>;
}

export function ResearchResults({ result, onNewResearch, onRetryAgent, onRetryStep }: ResearchResultsProps) {
  const { lang, t } = useLang();
  const [tab, setTab] = useState("overview");
  const status = STATUS_STYLES[result.status];
  const analysisLabel =
    ANALYSIS_TYPES.find((a) => a.value === result.request.analysisType)?.label ??
    result.request.analysisType;
  const generatedAt = new Date(result.generatedAt).toLocaleString(localeFor(lang));
  const dataOriginLabel =
    result.dataOrigin === "mock"
      ? t("Demo rapor", "Demo report")
      : formatProvider(lang, result.meta?.provider);
  const durationMs = result.meta?.durationMs;
  const durationSeconds =
    durationMs !== undefined && !result.meta?.cached ? Math.round(durationMs / 1000) : undefined;

  const market = result.market;
  const competitorFailure = result.agentErrors?.competitor;
  const marketFailure = result.agentErrors?.market;
  const marketMissing = market?.missingData ?? [];
  const grant = result.grant;
  const grantFailure = result.agentErrors?.grant;
  const grantMissing = grant?.missingData ?? [];
  const patent = result.patent;
  const patentFailure = result.agentErrors?.patent;
  const patentMissing = patent?.missingData ?? [];

  const sources = buildSourceIndex(
    result.competitors,
    market,
    t("Pazar araştırması", "Market research"),
    result.gaps,
    t("Rakiplerin eksikleri", "Competitor gaps"),
    grant,
    patent,
  );
  const refNumbers = new Map(sources.map((source) => [source.url, source.number]));
  /** The revenue column only exists when the revenue lookup ran. */
  const hasRevenue = result.competitors.some((c) => c.revenue !== undefined);

  const meta: { label: string; value: string }[] = [
    { label: t("Pazar", "Market"), value: getMarketLabel(result.request.targetMarket, lang) },
    { label: t("Analiz", "Analysis"), value: analysisLabel },
    { label: t("Oluşturulma", "Created"), value: generatedAt },
    { label: t("Veri", "Data"), value: dataOriginLabel },
  ];
  if (durationSeconds !== undefined) {
    meta.push({ label: t("Süre", "Duration"), value: `${durationSeconds} ${t("sn", "s")}` });
  }
  if (result.meta?.cached) {
    meta.push({
      label: t("Önbellek", "Cache"),
      value: t("Önbellekten getirildi", "Served from cache"),
    });
  }


  const isDeep = result.request.analysisType === "deep";
  const analysis = result.analysis;
  const missingCount = result.missingData.length + marketMissing.length + grantMissing.length + patentMissing.length;

  const go = (id: string) => setTab(id);

  const overview = (
    <>
      {/* Summary */}
      <section
        aria-labelledby="summary-heading"
        className="overflow-hidden rounded-card border-[1.5px] border-line-strong bg-surface shadow-hard"
      >
        <div className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 id="summary-heading" className={HEADING}>
              {t("Araştırma özeti", "Research summary")}
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-line-strong px-2.5 py-0.5 text-xs font-bold text-ink">
                {isDeep ? "Deep" : "Quick"}
              </span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.className}`}>
                {t(status.label, status.labelEn)}
              </span>
              {onNewResearch && (
                <button
                  type="button"
                  onClick={onNewResearch}
                  className="rounded-ctl border border-line-strong bg-surface px-3 py-1 text-xs font-semibold text-ink-soft transition-colors hover:border-brand hover:text-brand in-data-[report=open]:hidden"
                >
                  {t("Yeni araştırma", "New research")}
                </button>
              )}
            </div>
          </div>

          {/* Hidden when the workspace already shows the idea above the report (ResearchWorkspace). */}
          <figure className="mt-5 border-l-2 border-brand pl-4 in-data-[report=open]:hidden">
            <figcaption className={LABEL}>{t("Araştırılan fikir", "Researched idea")}</figcaption>
            <blockquote className="mt-1 text-sm leading-6 text-ink-soft">
              {result.request.idea}
            </blockquote>
          </figure>

          <Verdict
            competitorCount={result.competitors.length}
            crowdedAt={isDeep ? 7 : 5}
            hasGap={Boolean(result.gaps?.length)}
            feasibility={result.feasibility}
            opportunity={bestOpening(result)?.text}
            threat={topThreat(result)?.text}
            onFeasibility={() => go("feasibility")}
          />

          <p className="mt-5 max-w-4xl text-base leading-7 text-ink-soft">
            {result.summary}
          </p>
        </div>

      </section>

      <button
        type="button"
        onClick={() => go("plan")}
        className="flex w-full items-center justify-between gap-3 rounded-card border-[1.5px] border-line-strong bg-tag px-5 py-4 text-left font-display text-xl font-bold text-tag-ink shadow-hard-sm transition-transform hover:-translate-y-0.5"
      >
        {t("Sırada ne var?", "What next?")}
        <span aria-hidden>→</span>
      </button>

      {!isDeep && (
      <DeepCompare
        isDeep={isDeep}
        competitorCount={result.competitors.length}
        quoteCount={result.competitors.reduce((n, c) => n + c.sources.filter((src) => src.quote).length, 0)}
        questionCount={result.interviewQuestions?.length ?? 0}
        hasFeasibility={Boolean(result.feasibility)}
        patentCount={patent?.patents.length ?? 0}
        onDeep={onNewResearch}
      />
      )}

      {/* Technical details, out of the way */}
      <details className="group rounded-card border border-line bg-surface/60 px-4 py-3 text-xs">
        <summary className="cursor-pointer list-none font-semibold text-ink-soft marker:hidden">
          <span aria-hidden className="mr-1.5 inline-block transition-transform group-open:rotate-90">›</span>
          {t("Araştırma bilgileri", "Research details")}
        </summary>
        <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2">
          {meta.map((item) => (
            <div key={item.label} className="flex gap-1.5">
              <dt className="text-ink-faint">{item.label}:</dt>
              <dd className="font-medium text-ink-soft">{item.value}</dd>
            </div>
          ))}
        </dl>
      </details>
    </>
  );

  /* What to do next: a short guided path for first-time founders. */
  const plan = (
    <section
      aria-labelledby="next-heading"
      className="rounded-card border-[1.5px] border-line-strong bg-tag p-5 text-tag-ink sm:p-6"
    >
      <h3 id="next-heading" className="font-display text-2xl font-bold tracking-tight">
        {t("Sırada ne var?", "What next?")}
      </h3>
      <ol className="mt-4 space-y-3">
        {[
          {
            text: t("Rakipleri incele: ne sunuyorlar, ne kadar istiyorlar?", "Study the competitors: what they offer and what they charge."),
            tab: "competitors",
            show: result.competitors.length > 0,
          },
          {
            text: t("Başvuru metnini hazırla: pazar ve rakip bölümü kopyalanmaya hazır.", "Prepare the application text: the market and competitor part, ready to copy."),
            tab: "application",
            show: result.competitors.length > 0 || Boolean(result.market),
          },
          {
            text: t("Risk matrisinde \u201cÖnce ilgilen\u201d kutusuna bak: ilk işin bunlar.", "Check the \u201cAct first\u201d cell of the risk matrix: these come first."),
            tab: "swot",
            show: Boolean(analysis),
          },
          {
            text: isDeep
              ? t("Görüşme sorularıyla en az 5 olası müşteriyle konuş.", "Talk to at least 5 possible customers with the interview questions.")
              : t("Müşterilerle konuşmaya hazır sorular için Deep analiz yap.", "Run a Deep analysis to get ready-made customer interview questions."),
            tab: "interview",
            show: true,
          },
          {
            text: t("Uygun destek programlarının son tarihlerini not al.", "Note the deadlines of the support programs that fit."),
            tab: "grants",
            show: Boolean(grant?.programs.length),
          },
          {
            text: t("Aklına gelenleri sağ alttaki \u201cNotlarım\u201d kutusuna yaz; PDF'e eklenir.", "Jot your thoughts in \u201cMy notes\u201d at the bottom right; they go into the PDF."),
            tab: "",
            show: true,
          },
        ]
          .filter((step) => step.show)
          .map((step, i) => (
            <li key={step.tab || "notes"} className="flex items-start gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-[1.5px] border-current font-mono text-sm font-bold">
                {i + 1}
              </span>
              {step.tab ? (
                <button
                  type="button"
                  onClick={() =>
                    step.tab === "application"
                      ? window.dispatchEvent(new Event(OPEN_APPLICATION_EVENT))
                      : go(step.tab)
                  }
                  className="pt-0.5 text-left text-sm font-semibold leading-6 underline decoration-current/30 underline-offset-4 hover:decoration-current"
                >
                  {step.text} <span aria-hidden>→</span>
                </button>
              ) : (
                <p className="pt-0.5 text-sm font-semibold leading-6">{step.text}</p>
              )}
            </li>
          ))}
      </ol>
    </section>
  );

  const deepLocked = (
    <section aria-labelledby="interview-heading" className="rounded-card border-[1.5px] border-dashed border-line-strong bg-surface p-6">
      <h3 id="interview-heading" className={HEADING}>
        {t("Görüşme soruları Deep analizde", "Interview questions come with Deep analysis")}
      </h3>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-ink-soft">
        {t(
          "Deep, bulgularına dayanarak olası müşterilerine sorabileceğin 5 görüşme sorusu hazırlar. Örnek:",
          "Deep prepares 5 interview questions for possible customers, based on your findings. For example:",
        )}
      </p>
      <ol className="mt-4 max-w-2xl space-y-2 text-sm">
        <li className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-ink">
          1. {t("Bu sorunu en son ne zaman yaşadın ve nasıl çözdün?", "When did you last have this problem, and how did you solve it?")}
        </li>
        {[2, 3, 4, 5].map((n) => (
          <li key={n} aria-hidden className="select-none rounded-lg border border-line bg-surface-2 px-3 py-2 text-ink blur-[5px]">
            {n}. {t("Bu soru Deep raporunda, senin fikrine göre hazırlanır.", "This question is written for your idea in the Deep report.")}
          </li>
        ))}
      </ol>
      {onNewResearch && (
        <button
          type="button"
          onClick={onNewResearch}
          className="mt-4 rounded-ctl border border-line-strong bg-brand px-4 py-2 text-sm font-bold text-brand-ink shadow-hard-sm transition-transform hover:-translate-y-0.5"
        >
          {t("Deep ile yeniden araştır", "Research again with Deep")}
        </button>
      )}
    </section>
  );

  const tabs: ReportTab[] = [
    { id: "overview", label: t("Genel bakış", "Overview"), panel: overview },
    { id: "plan", label: t("Yapılacaklar", "To do"), panel: plan },
    {
      id: "competitors",
      label: t("Rakipler", "Competitors"),
      count: competitorFailure ? undefined : result.competitors.length,
      warn: Boolean(competitorFailure),
      panel: (
        <>
      {/* Competitors */}
      <section aria-labelledby="competitors-heading">
        <h3 id="competitors-heading" className={HEADING}>
          {t("Rakipler", "Competitors")}{" "}
          <span className="font-mono text-base font-normal text-ink-faint">
            {result.competitors.length}
          </span>
        </h3>
        {result.dataOrigin === "ai-generated" && result.competitors.length > 0 && (
          <p className="mt-1 max-w-2xl text-xs leading-5 text-ink-faint">
            {t(
              "“Kaynaktan”: Bilgiler web kaynaklarında bulundu ancak bağımsız olarak doğrulanmadı. Kaynak bağlantıları yalnızca web araması sonuçlarından alınır.",
              "“From sources”: The information was found in web sources but not independently verified. Source links come only from web search results.",
            )}
          </p>
        )}

        {competitorFailure ? (
          <div className="mt-4">
            <AgentFailureNotice
              title={t("Rakip araştırması tamamlanamadı", "Competitor research could not be completed")}
              failure={competitorFailure}
              detail={
                market || grant || patent
                  ? t(
                      "Diğer araştırma sonuçları bundan etkilenmedi.",
                      "The other research results were not affected.",
                    )
                  : undefined
              }
              onRetry={
                competitorFailure.retryToken && onRetryAgent
                  ? () => onRetryAgent("competitor")
                  : undefined
              }
            />
          </div>
        ) : result.competitors.length === 0 ? (
          <p className="mt-4 rounded-card border border-dashed border-line-strong p-8 text-center text-sm text-ink-soft">
            {t("Bu fikir için rakip bulunamadı.", "No competitors were found for this idea.")}
          </p>
        ) : (
          <div className="mt-4 grid gap-4 @lg:grid-cols-2 @4xl:grid-cols-3">
            {result.competitors.map((competitor, index) => (
              <CompetitorCard
                key={competitor.id}
                competitor={competitor}
                position={index + 1}
                refNumbers={refNumbers}
              />
            ))}
          </div>
        )}
      </section>

      {/* Weaknesses the sources state themselves: where an idea could differ */}
      {!competitorFailure && result.competitors.length > 0 && result.gaps !== undefined && (
        <FindingList
          title={t("Rakiplerin eksik bıraktığı yönler", "What the competitors leave open")}
          items={result.gaps}
          emptyText={t(
            "Kaynaklarda rakiplerin eksiği açıkça belirtilmemiş. Bunu kendin araştırman gerekir.",
            "The sources do not state any competitor weakness. You would have to research this yourself.",
          )}
          refNumbers={refNumbers}
        />
      )}

      {/* Side-by-side comparison */}
      {result.competitors.length > 1 && (
        <section aria-labelledby="compare-heading">
          <h3 id="compare-heading" className={HEADING}>
            {t("Yan yana karşılaştırma", "Side-by-side comparison")}
          </h3>
          <div className="mt-4 overflow-x-auto rounded-card border border-line-strong bg-surface shadow-hard-sm">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="bg-head text-head-ink">
                  <th scope="col" className="px-4 py-3 font-semibold">{t("Rakip", "Competitor")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{t("Fiyatlandırma", "Pricing")}</th>
                  {hasRevenue && (
                    <th scope="col" className="px-4 py-3 font-semibold">{t("Ciro", "Revenue")}</th>
                  )}
                  <th scope="col" className="px-4 py-3 font-semibold">{t("Ana özellikler", "Main features")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{t("Kaynak", "Source")}</th>
                  <th scope="col" className="px-4 py-3 font-semibold">{t("Durum", "Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line align-top">
                {result.competitors.map((competitor) => (
                  <tr key={competitor.id}>
                    <th
                      scope="row"
                      className="px-4 py-4 font-display text-lg font-bold text-ink"
                    >
                      {competitor.name}
                    </th>
                    <td className="max-w-56 px-4 py-4 text-ink-soft">
                      {competitor.pricing ? (
                        <>
                          <span className="font-semibold text-ink">
                            {t(
                              PRICING_MODEL_LABELS[competitor.pricing.model].tr,
                              PRICING_MODEL_LABELS[competitor.pricing.model].en,
                            )}
                          </span>
                          <span className="mt-0.5 block text-xs leading-5">
                            {competitor.pricing.details}
                          </span>
                        </>
                      ) : (
                        <NotFound />
                      )}
                    </td>
                    {hasRevenue && (
                      <td className="max-w-48 px-4 py-4 text-ink-soft">
                        {competitor.revenue ? (
                          <>
                            <span className="break-words font-semibold text-ink">
                              {competitor.revenue.value}
                            </span>
                            <span className="mt-0.5 block text-xs leading-5">
                              {competitor.revenue.kind === "reported"
                                ? t("Açıklanmış", "Reported")
                                : t("Tahmini", "Estimate")}
                              {" · "}
                              {competitor.revenue.year ?? t("Yılı belirtilmemiş", "Year not stated")}
                            </span>
                          </>
                        ) : competitor.revenue === null ? (
                          <NotFound />
                        ) : (
                          <span className="italic text-ink-faint">{t("Aranmadı", "Not searched")}</span>
                        )}
                      </td>
                    )}
                    <td className="px-4 py-4 text-ink-soft">
                      {competitor.mainFeatures.length > 0 ? (
                        <ul className="space-y-1">
                          {competitor.mainFeatures.map((feature) => (
                            <li key={feature}>{feature}</li>
                          ))}
                        </ul>
                      ) : (
                        <NotFound />
                      )}
                    </td>
                    <td className="px-4 py-4">
                      {competitor.sources.length > 0 ? (
                        <span className="flex flex-wrap gap-1.5">
                          {competitor.sources.map((source) => (
                            <SourceRef
                              key={source.url}
                              number={refNumbers.get(source.url) ?? 0}
                            />
                          ))}
                        </span>
                      ) : (
                        <span className="italic text-ink-faint">{t("Yok", "None")}</span>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <VerificationBadge status={competitor.verification} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
        </>
      ),
    },
    ...(market || marketFailure
      ? [{
          id: "market",
          label: t("Pazar", "Market"),
          warn: Boolean(marketFailure),
          panel: <MarketSection market={market} failure={marketFailure} refNumbers={refNumbers} onRetryAgent={onRetryAgent} />,
        }]
      : []),
    ...(grant || grantFailure
      ? [{
          id: "grants",
          label: t("Hibeler", "Grants"),
          count: grant?.programs.length,
          warn: Boolean(grantFailure),
          panel: <GrantSection grant={grant} failure={grantFailure} refNumbers={refNumbers} onRetryAgent={onRetryAgent} />,
        }]
      : []),
    ...(result.analysis || result.analysisError
      ? [{
          id: "swot",
          label: t("SWOT ve risk", "SWOT & risk"),
          warn: Boolean(result.analysisError),
          panel: <AnalysisSection analysis={result.analysis} failure={result.analysisError} refNumbers={refNumbers} onRetryStep={onRetryStep} />,
        }]
      : []),
    ...(result.feasibility || result.feasibilityError
      ? [{
          id: "feasibility",
          label: t("Fizibilite", "Feasibility"),
          warn: Boolean(result.feasibilityError),
          panel: <FeasibilitySection report={result.feasibility} failure={result.feasibilityError} refNumbers={refNumbers} onRetryStep={onRetryStep} />,
        }]
      : []),
    ...(patent || patentFailure
      ? [{
          id: "patents",
          label: t("Patentler", "Patents"),
          count: patent?.patents.length,
          warn: Boolean(patentFailure),
          panel: <PatentSection patent={patent} failure={patentFailure} refNumbers={refNumbers} onRetryAgent={onRetryAgent} />,
        }]
      : []),
    result.interviewQuestions?.length || result.interviewError
      ? {
          id: "interview",
          label: t("Görüşme soruları", "Interview questions"),
          count: result.interviewQuestions?.length,
          warn: Boolean(result.interviewError),
          panel: <InterviewSection questions={result.interviewQuestions} failure={result.interviewError} refNumbers={refNumbers} onRetryStep={onRetryStep} />,
        }
      : { id: "interview", label: t("Görüşme soruları", "Interview questions"), tag: "Deep", panel: deepLocked },
    ...(sources.length > 0 || missingCount > 0
      ? [{
          id: "sources",
          label: t("Kaynaklar", "Sources"),
          count: sources.length,
          panel: (
            <div className="grid gap-6 @4xl:grid-cols-[minmax(0,1fr)_19rem] @4xl:items-start">
              {/* Missing data */}
              {missingCount > 0 && (
                <section
                  aria-labelledby="missing-heading"
                  className="rounded-card border-[1.5px] border-dashed border-line-strong bg-surface/70 p-5"
                >
                  <h3 id="missing-heading" className="font-display text-xl font-bold text-ink">
                    {t("Bulunamayan bilgiler", "Information not found")}
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-ink-faint">
                    {t(
                      "Bu başlıklar için bilgi bulunamadı veya araştırılmadı.",
                      "No information was found, or none was researched, for these topics.",
                    )}
                  </p>
                  {[
                    {
                      label: market || grant || patent ? t("Rakipler", "Competitors") : undefined,
                      items: result.missingData,
                    },
                    { label: t("Pazar araştırması", "Market research"), items: marketMissing },
                    { label: t("Hibe ve destek programları", "Grants & support programs"), items: grantMissing },
                    { label: t("Patentler", "Patents"), items: patentMissing },
                  ]
                    .filter((group) => group.items.length > 0)
                    .map((group) => (
                      <div key={group.label ?? "competitors"} className="mt-3">
                        {group.label && <p className={LABEL}>{group.label}</p>}
                        <ul className="mt-2 space-y-2">
                          {group.items.map((item) => (
                            <li key={item} className="flex gap-2.5 text-sm leading-6 text-ink-soft">
                              <span aria-hidden className="mt-[0.8em] h-px w-3 shrink-0 bg-warn" />
                              {item}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                </section>
              )}
    
              {/* Source list */}
              {sources.length > 0 && (
                <section
                  aria-labelledby="sources-heading"
                  className="rounded-card border border-line-strong bg-surface p-5 shadow-hard-sm"
                >
                  <h3 id="sources-heading" className="font-display text-xl font-bold text-ink">
                    {t("Kaynakça", "Sources")}{" "}
                    <span className="font-mono text-sm font-normal text-ink-faint">{sources.length}</span>
                  </h3>
                  <p className="mt-1 text-xs leading-5 text-ink-faint">
                    {t(
                      "Etiket, sayfanın türünü adresinden ve başlığından tahmin eder; bir hüküm değildir. Şirket blogları, liste yazıları ve topluluk yazıları pazarlama veya görüş içerebilir.",
                      "The label is a guess of the page type from its address and title, not a verdict. Company blogs, list articles and community posts may contain marketing or opinion.",
                    )}
                  </p>
                  <CitationExport sources={sources} />
                  <ol className="mt-3 border-t border-line">
                    {sources.map((source) => (
                      <li
                        key={source.url}
                        id={`kaynak-${source.number}`}
                        className="flex scroll-mt-6 gap-3 border-b border-line py-3 text-sm target:bg-tag"
                      >
                        <span className="font-mono text-xs leading-6 font-medium text-brand">
                          [{source.number}]
                        </span>
                        <div className="min-w-0">
                          <a
                            href={source.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="break-words text-ink underline decoration-ink-faint underline-offset-4 hover:decoration-brand"
                          >
                            {source.title}
                          </a>
                          <p className="mt-0.5 break-words text-xs text-ink-faint">
                            <span className="font-mono">{sourceHost(source.url)} ↗</span>
                            <span className="mx-1.5">·</span>
                            {source.citedBy.join(", ")}
                          </p>
                          <p className="mt-1">
                            <SourceKindBadge source={source} />
                          </p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
            </div>
          ),
        }]
      : []),
  ];

  /** Decide → check the evidence → act. A part that is not in this report is simply left out. */
  const groups = [
    { id: "decision", label: t("Karar", "Decision"), tabs: ["overview", "feasibility", "swot"] },
    { id: "evidence", label: t("Kanıt", "Evidence"), tabs: ["competitors", "market", "patents", "sources"] },
    { id: "next", label: t("Sıradaki adım", "Next step"), tabs: ["plan", "interview", "grants"] },
  ];

  return (
    <div className="animate-rise space-y-6">
      {result.dataOrigin === "mock" && (
        <p
          role="note"
          className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-ctl border border-dashed border-warn bg-warn-soft px-3 py-2 text-xs leading-5 text-ink-soft"
        >
          <span className="rounded-full bg-warn px-2 py-px font-mono text-[10px] font-bold tracking-wider text-white">
            {t("DEMO", "DEMO")}
          </span>
          {/* Phones: the idea card right above already says "sample idea". */}
          <span className="hidden sm:inline">
            {t(
              "İkinci el ders kitabı uygulaması fikri için demo rapor.",
              "Demo report for a second-hand textbook app idea.",
            )}
          </span>
          {onNewResearch && (
            <button
              type="button"
              onClick={onNewResearch}
              className="font-semibold text-brand underline underline-offset-4"
            >
              {t("Kendi fikrini araştır", "Research your own idea")}
            </button>
          )}
        </p>
      )}

      {result.dataOrigin === "ai-generated" && (
        <p role="note" className="text-xs leading-5 text-ink-faint">
          {t(
            "Yapay zekâ destekli web araştırması. Önemli bilgileri kaynaklarından kontrol et.",
            "AI-assisted web research. Check important information against its sources.",
          )}
        </p>
      )}

      <ReportTabs tabs={tabs} groups={groups} sourcesTab="sources" active={tab} onChange={setTab} />
    </div>
  );
}


/** Quick vs Deep at a glance: what this report has, and what Deep adds. */
function DeepCompare({
  isDeep,
  competitorCount,
  quoteCount,
  questionCount,
  hasFeasibility,
  patentCount,
  onDeep,
}: {
  isDeep: boolean;
  competitorCount: number;
  quoteCount: number;
  questionCount: number;
  hasFeasibility: boolean;
  patentCount: number;
  onDeep?: () => void;
}) {
  const { t } = useLang();
  const rows = [
    {
      label: t("Rakip", "Competitors"),
      quick: t("en fazla 5", "up to 5"),
      deep: t("en fazla 8", "up to 8"),
      yours: String(competitorCount),
    },
    {
      label: t("Kaynakta yazan cümle", "Exact source sentence"),
      quick: "—",
      deep: "✓",
      yours: isDeep ? String(quoteCount) : "—",
    },
    {
      label: t("Müşteri görüşme soruları", "Customer interview questions"),
      quick: "—",
      deep: "✓",
      yours: isDeep ? String(questionCount) : "—",
    },
    {
      label: t("Fizibilite raporu", "Feasibility report"),
      quick: "—",
      deep: "✓",
      yours: hasFeasibility ? "✓" : "—",
    },
    {
      label: t("Benzer patentler", "Similar patents"),
      quick: "—",
      deep: t("en fazla 5", "up to 5"),
      yours: isDeep ? String(patentCount) : "—",
    },
  ];
  return (
    <section
      aria-labelledby="deep-compare-heading"
      className={`rounded-card border-[1.5px] p-5 sm:p-6 ${isDeep ? "border-line bg-surface" : "border-brand bg-brand-soft"}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id="deep-compare-heading" className="font-display text-xl font-bold text-ink">
          {isDeep ? t("Deep raporunda neler var?", "What your Deep report has") : t("Deep ile neler eklenir?", "What Deep adds")}
        </h3>
        {!isDeep && onDeep && (
          <button
            type="button"
            onClick={() => {
              track("deep_upsell_click");
              onDeep?.();
            }}
            className="rounded-ctl border border-line-strong bg-brand px-4 py-2 text-sm font-bold text-brand-ink shadow-hard-sm transition-transform hover:-translate-y-0.5"
          >
            {t("Deep ile yeniden araştır", "Research again with Deep")} →
          </button>
        )}
      </div>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[22rem] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs text-ink-faint">
              <th className="py-2 pr-3 font-semibold" />
              <th className={`px-3 py-2 font-semibold ${!isDeep ? "text-ink" : ""}`}>Quick</th>
              <th className={`px-3 py-2 font-semibold ${isDeep ? "text-ink" : ""}`}>Deep</th>
              <th className="px-3 py-2 font-semibold">{t("Bu raporda", "This report")}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label} className="border-b border-line last:border-b-0">
                <th scope="row" className="py-2 pr-3 font-medium text-ink-soft">{row.label}</th>
                <td className="px-3 py-2 text-ink-soft">{row.quick}</td>
                <td className="px-3 py-2 font-semibold text-ink">{row.deep}</td>
                <td className="px-3 py-2 font-mono font-semibold text-brand">{row.yours}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** The feasibility verdict as an answer to "does this idea hold?". */
const VERDICT_HEADLINES: Record<FeasibilityReport["verdict"], { tr: string; en: string; tone: string }> = {
  viable: { tr: "ilk adımı atabilirsin", en: "you can take the first step", tone: "bg-sky-700" },
  conditional: { tr: "önce birkaç şeyi kanıtla", en: "prove a few things first", tone: "bg-mark" },
  weak: { tr: "bu haliyle zor görünüyor", en: "it looks hard as it stands", tone: "bg-brand" },
};

/**
 * The answer first. Deep: the feasibility verdict and what to prove first.
 * Quick: how crowded the market is and whether the competitors leave a gap (a
 * count alone says little: many competitors also mean there is demand). Built
 * from the report's own findings by fixed rules (no extra AI call).
 */
function Verdict({
  competitorCount,
  crowdedAt,
  hasGap,
  feasibility,
  opportunity,
  threat,
  onFeasibility,
}: {
  competitorCount: number;
  /** Reaching the search limit (5 in Quick, 7+ in Deep) means there are probably more. */
  crowdedAt: number;
  /** The sources state something the competitors leave open. */
  hasGap: boolean;
  feasibility?: FeasibilityReport;
  opportunity?: string;
  threat?: string;
  onFeasibility: () => void;
}) {
  const { lang, t } = useLang();
  const level =
    competitorCount === 0
      ? { label: t("Doğrudan rakip bulunamadı", "No direct competitor found"), tone: "bg-sky-700" }
      : competitorCount <= 2
        ? { label: t("Az rakip var", "Few competitors"), tone: "bg-sky-700" }
        : competitorCount < crowdedAt
          ? { label: t("Rekabet orta düzeyde", "Moderate competition"), tone: "bg-mark" }
          : hasGap
            ? { label: t("Kalabalık pazar, ama boşluk var", "Crowded market, but there is a gap"), tone: "bg-mark" }
            : { label: t("Kalabalık pazar", "Crowded market"), tone: "bg-brand" };
  const headline = feasibility && VERDICT_HEADLINES[feasibility.verdict];
  const firstCondition = feasibility?.conditions[0]?.text;
  return (
    <div className="mt-5 rounded-card border-[1.5px] border-line-strong bg-surface-2 p-4 sm:p-5">
      <p className={LABEL}>
        {feasibility ? t("Bu fikir tutar mı?", "Does this idea hold?") : t("Kısa hüküm", "In short")}
      </p>
      <p className="mt-2 flex flex-wrap items-center gap-2 font-display text-xl font-bold text-ink sm:text-2xl">
        <span className="flex min-w-0 items-baseline gap-2">
          <span aria-hidden className={`size-3 shrink-0 rounded-full ${headline?.tone ?? level.tone}`} />
          <span>{feasibility && headline ? `${FEASIBILITY_VERDICTS[feasibility.verdict][lang]}: ${headline[lang]}` : level.label}</span>
        </span>
        <span className="font-sans text-sm font-medium text-ink-soft">
          · {t(`${competitorCount} rakip bulundu`, `${competitorCount} competitors found`)}
        </span>
      </p>
      {feasibility && <p className="mt-2 text-sm leading-6 text-ink-soft">{feasibility.verdictReason.text}</p>}
      {firstCondition && (
        <p className="mt-3 rounded-ctl bg-tag px-4 py-3 text-sm leading-6 text-tag-ink">
          <strong className="block font-bold">{t("Önce bunu kanıtla", "Prove this first")}</strong>
          {firstCondition}
        </p>
      )}
      <dl className="mt-3 grid gap-3 text-sm leading-6 @2xl:grid-cols-2">
        {opportunity && (
          <div className="border-l-2 border-sky-700 pl-3">
            <dt className="font-semibold text-ink">{t("Fırsatın", "Your opening")}</dt>
            <dd className="text-ink-soft">{opportunity}</dd>
          </div>
        )}
        {threat && (
          <div className="border-l-2 border-warn pl-3">
            <dt className="font-semibold text-ink">{t("Dikkat et", "Watch out for")}</dt>
            <dd className="text-ink-soft">{threat}</dd>
          </div>
        )}
      </dl>
      {feasibility && (
        <button
          type="button"
          onClick={onFeasibility}
          className="mt-4 text-sm font-semibold text-brand underline underline-offset-4"
        >
          {t("Fizibilite raporunun tamamı", "Full feasibility report")} <span aria-hidden>→</span>
        </button>
      )}
      <p className="mt-3 text-[11px] leading-4 text-ink-faint">
        {t("Bu rapordaki bulgulardan çıkarıldı; son karar senin.", "Drawn from this report's findings; the final call is yours.")}
      </p>
    </div>
  );
}
