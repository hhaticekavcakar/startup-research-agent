import { useLang } from "@/components/i18n/Language";
import { localeFor, type Language } from "@/lib/i18n";
import { ANALYSIS_TYPES, getMarketLabel } from "@/lib/research/options";
import { CAUTION_KINDS, classifySource, sourceKindLabel } from "@/lib/research/source-kind";
import type {
  Competitor,
  CompetitorResearchResult,
  GrantResearchResult,
  MarketFinding,
  MarketResearchResult,
  ResearchStatus,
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
import { InterviewSection } from "./InterviewSection";
import { GrantSection } from "./GrantSection";
import { FindingList, MarketSection } from "./MarketSection";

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
 * results; market sources continue the numbering, then grant sources.
 */
function buildSourceIndex(
  competitors: Competitor[],
  market: MarketResearchResult | undefined,
  marketCitedBy: string,
  gaps: MarketFinding[] = [],
  gapsCitedBy = "",
  grant?: GrantResearchResult,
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
}

export function ResearchResults({ result, onNewResearch, onRetryAgent }: ResearchResultsProps) {
  const { lang, t } = useLang();
  const status = STATUS_STYLES[result.status];
  const analysisLabel =
    ANALYSIS_TYPES.find((a) => a.value === result.request.analysisType)?.label ??
    result.request.analysisType;
  const generatedAt = new Date(result.generatedAt).toLocaleString(localeFor(lang));
  const dataOriginLabel =
    result.dataOrigin === "mock"
      ? t("Demo (kurgusal)", "Demo (fictional)")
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

  const sources = buildSourceIndex(
    result.competitors,
    market,
    t("Pazar araştırması", "Market research"),
    result.gaps,
    t("Rakiplerin eksikleri", "Competitor gaps"),
    grant,
  );
  const refNumbers = new Map(sources.map((source) => [source.url, source.number]));
  const pricedCount = result.competitors.filter((c) => c.pricing !== null).length;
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

  const stats: { label: string; value: string }[] = [
    { label: t("Rakip", "Competitors"), value: String(result.competitors.length) },
    { label: t("Kaynak", "Sources"), value: String(sources.length) },
    { label: t("Fiyatı bulunan", "Priced"), value: `${pricedCount}/${result.competitors.length}` },
    {
      label: t("Eksik bilgi", "Missing info"),
      value: String(result.missingData.length + marketMissing.length + grantMissing.length),
    },
  ];

  /** In-page links; the market and grant links only exist when that agent returned something. */
  const sections: { href: string; label: string }[] = [
    { href: "#competitors-heading", label: t("Rakipler", "Competitors") },
    ...(market || marketFailure
      ? [{ href: "#market-heading", label: t("Pazar araştırması", "Market research") }]
      : []),
    ...(grant || grantFailure
      ? [{ href: "#grants-heading", label: t("Hibeler", "Grants") }]
      : []),
    ...(result.analysis || result.analysisError
      ? [{ href: "#analysis-heading", label: "SWOT" }]
      : []),
    ...(result.interviewQuestions?.length || result.interviewError
      ? [{ href: "#interview-heading", label: t("Görüşme soruları", "Interview questions") }]
      : []),
    ...(sources.length > 0 ? [{ href: "#sources-heading", label: t("Kaynakça", "Sources") }] : []),
  ];

  return (
    // `@container`: the layout follows the width of this area, not of the window,
    // because the workspace sidebar takes space from it.
    <div className="@container animate-rise space-y-8">
      {result.dataOrigin === "mock" && (
        <div
          role="note"
          className="rounded-card border-[1.5px] border-dashed border-warn bg-warn-soft px-4 py-3 text-sm text-ink"
        >
          <p className="font-semibold text-warn">
            {t("Demo verisi — gerçek araştırma değildir", "Demo data — not real research")}
          </p>
          <p className="mt-0.5 text-ink-soft">
            {t(
              "Bu sonuçlar arayüzü göstermek için hazırlanmış kurgusal örneklerdir. Rakip adları, özellikler, fiyatlar, pazar bulguları, rakamlar ve kaynak bağlantıları doğrulanmış bilgi içermez.",
              "These results are fictional samples made to show the interface. Competitor names, features, prices, market findings, figures and source links are not verified information.",
            )}
          </p>
        </div>
      )}

      {result.dataOrigin === "ai-generated" && (
        <div
          role="note"
          className="rounded-card border border-line-strong bg-surface px-4 py-3 text-sm text-ink-soft"
        >
          <p className="font-semibold text-ink">
            {t("Yapay zekâ destekli web araştırması", "AI-assisted web research")}
          </p>
          <p className="mt-0.5">
            {t(
              "Bu sonuçlar yapay zekâ destekli web araştırmasıyla oluşturulmuştur. Önemli bilgileri kaynaklarından kontrol et.",
              "These results were produced by AI-assisted web research. Check important information against its sources.",
            )}
          </p>
        </div>
      )}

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
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.className}`}>
                {t("Durum", "Status")}: {t(status.label, status.labelEn)}
              </span>
              {onNewResearch && (
                <button
                  type="button"
                  onClick={onNewResearch}
                  className="rounded-ctl border border-line-strong bg-surface px-3 py-1 text-xs font-semibold text-ink-soft transition-colors hover:border-brand hover:text-brand"
                >
                  {t("Yeni araştırma", "New research")}
                </button>
              )}
            </div>
          </div>

          <figure className="mt-5 border-l-2 border-brand pl-4">
            <figcaption className={LABEL}>{t("Araştırılan fikir", "Researched idea")}</figcaption>
            <blockquote className="mt-1 text-sm leading-6 text-ink-soft">
              {result.request.idea}
            </blockquote>
          </figure>

          <p className="mt-5 max-w-4xl font-display text-lg leading-8 text-ink sm:text-xl sm:leading-9">
            {result.summary}
          </p>

          <dl className="mt-6 flex flex-wrap gap-x-8 gap-y-2 border-t border-line pt-4 text-xs">
            {meta.map((item) => (
              <div key={item.label} className="flex gap-1.5">
                <dt className="text-ink-faint">{item.label}:</dt>
                <dd className="font-medium text-ink-soft">{item.value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <dl className="grid grid-cols-2 divide-line border-t border-line bg-surface-2 sm:grid-cols-4 sm:divide-x">
          {stats.map((stat) => (
            <div key={stat.label} className="px-5 py-4 sm:px-6">
              <dt className={LABEL}>{stat.label}</dt>
              <dd className="mt-1 font-display text-3xl font-black tabular-nums text-ink">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {sections.length > 1 && (
        <nav aria-label={t("Sonuç bölümleri", "Result sections")} className="flex flex-wrap items-center gap-2 text-sm">
          <span className={LABEL}>{t("Bölümler", "Sections")}</span>
          {sections.map((section) => (
            <a
              key={section.href}
              href={section.href}
              className="rounded-full border border-line-strong bg-surface px-3 py-1 font-medium text-ink-soft transition-colors hover:border-brand hover:text-brand"
            >
              {section.label} <span aria-hidden>↓</span>
            </a>
          ))}
        </nav>
      )}

      <div className="grid gap-8 @4xl:grid-cols-[minmax(0,1fr)_19rem] @4xl:items-start">
        <div className="@container min-w-0 space-y-10">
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
                  "“Doğrulanmadı”: Bilgiler web kaynaklarında bulundu ancak bağımsız olarak doğrulanmadı. Kaynak bağlantıları yalnızca web araması sonuçlarından alınır.",
                  "“Not verified”: The information was found in web sources but not independently verified. Source links come only from web search results.",
                )}
              </p>
            )}

            {competitorFailure ? (
              <div className="mt-4">
                <AgentFailureNotice
                  title={t("Rakip araştırması tamamlanamadı", "Competitor research could not be completed")}
                  failure={competitorFailure}
                  detail={
                    market || grant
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

          {/* Market research */}
          <MarketSection
            market={market}
            failure={marketFailure}
            refNumbers={refNumbers}
            onRetryAgent={onRetryAgent}
          />

          {/* Grants and support programs */}
          <GrantSection
            grant={grant}
            failure={grantFailure}
            refNumbers={refNumbers}
            onRetryAgent={onRetryAgent}
          />

          {/* SWOT and opportunity & risk matrix (built from the sourced findings above) */}
          <AnalysisSection
            analysis={result.analysis}
            failure={result.analysisError}
            refNumbers={refNumbers}
          />

          {/* Deep Analysis: customer interview questions (after the SWOT, like the PDF) */}
          <InterviewSection
            questions={result.interviewQuestions}
            failure={result.interviewError}
            refNumbers={refNumbers}
          />
        </div>

        <div className="min-w-0 space-y-6">
          {/* Missing data */}
          {(result.missingData.length > 0 || marketMissing.length > 0 || grantMissing.length > 0) && (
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
                  label: market || grant ? t("Rakipler", "Competitors") : undefined,
                  items: result.missingData,
                },
                { label: t("Pazar araştırması", "Market research"), items: marketMissing },
                { label: t("Hibe ve destek programları", "Grants & support programs"), items: grantMissing },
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
      </div>
    </div>
  );
}
