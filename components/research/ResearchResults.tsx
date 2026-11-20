import { ANALYSIS_TYPES, getMarketLabel } from "@/lib/research/options";
import type {
  Competitor,
  CompetitorResearchResult,
  MarketResearchResult,
  ResearchStatus,
  RetryAgent,
  SourceLink,
} from "@/lib/research/types";

import { AgentFailureNotice } from "./AgentFailureNotice";
import {
  CompetitorCard,
  PRICING_MODEL_LABELS,
  SourceRef,
  VerificationBadge,
  sourceHost,
} from "./CompetitorCard";
import { MarketSection } from "./MarketSection";

const STATUS_STYLES: Record<ResearchStatus, { label: string; className: string }> = {
  completed: { label: "Tamamlandı", className: "bg-tag text-tag-ink" },
  partial: { label: "Kısmi sonuç", className: "border border-dashed border-warn text-warn" },
  failed: { label: "Başarısız", className: "bg-warn-soft text-warn" },
};

/** "gemini+tavily" → "Yapay zekâ (Gemini) + web araması (Tavily)". */
function formatProvider(provider?: string): string {
  if (!provider) return "Yapay zekâ araştırması";
  const [ai, search] = provider.split("+");
  const name = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  return search
    ? `Yapay zekâ (${name(ai)}) + web araması (${name(search)})`
    : `Yapay zekâ (${name(ai)})`;
}

interface IndexedSource {
  number: number;
  title: string;
  url: string;
  /** Names of the competitors that cite this source. */
  citedBy: string[];
}

const MARKET_CITED_BY = "Pazar araştırması";

/**
 * Numbers every unique source URL once, in order of first appearance.
 * Competitor sources come first, so their numbers do not depend on the market
 * results; market sources continue the numbering.
 */
function buildSourceIndex(
  competitors: Competitor[],
  market?: MarketResearchResult,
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
  }
  if (market) {
    const marketEntries = [
      ...market.segments,
      ...market.needs,
      ...market.trends,
      ...market.opportunities,
      ...market.barriers,
      ...market.marketSize,
    ];
    for (const entry of marketEntries) {
      for (const source of entry.sources) add(source, MARKET_CITED_BY);
    }
  }
  return [...byUrl.values()];
}

const HEADING = "font-display text-2xl font-bold tracking-tight text-ink";
const LABEL = "font-mono text-[11px] font-medium tracking-wider text-ink-faint uppercase";
const NOT_FOUND = <span className="font-semibold text-warn">Bulunamadı</span>;

interface ResearchResultsProps {
  result: CompetitorResearchResult;
  /** Takes the user back to the idea field. */
  onNewResearch?: () => void;
  /** Re-runs one failed agent from its saved search results (no new search). */
  onRetryAgent?: (agent: RetryAgent) => Promise<void>;
}

export function ResearchResults({ result, onNewResearch, onRetryAgent }: ResearchResultsProps) {
  const status = STATUS_STYLES[result.status];
  const analysisLabel =
    ANALYSIS_TYPES.find((a) => a.value === result.request.analysisType)?.label ??
    result.request.analysisType;
  const generatedAt = new Date(result.generatedAt).toLocaleString("tr-TR");
  const dataOriginLabel =
    result.dataOrigin === "mock" ? "Demo (kurgusal)" : formatProvider(result.meta?.provider);
  const durationMs = result.meta?.durationMs;
  const durationSeconds =
    durationMs !== undefined && !result.meta?.cached ? Math.round(durationMs / 1000) : undefined;

  const market = result.market;
  const competitorFailure = result.agentErrors?.competitor;
  const marketFailure = result.agentErrors?.market;
  const marketMissing = market?.missingData ?? [];

  const sources = buildSourceIndex(result.competitors, market);
  const refNumbers = new Map(sources.map((source) => [source.url, source.number]));
  const pricedCount = result.competitors.filter((c) => c.pricing !== null).length;

  const meta: { label: string; value: string }[] = [
    { label: "Pazar", value: getMarketLabel(result.request.targetMarket) },
    { label: "Analiz", value: analysisLabel },
    { label: "Oluşturulma", value: generatedAt },
    { label: "Veri", value: dataOriginLabel },
  ];
  if (durationSeconds !== undefined) meta.push({ label: "Süre", value: `${durationSeconds} sn` });
  if (result.meta?.cached) meta.push({ label: "Önbellek", value: "Önbellekten getirildi" });

  const stats: { label: string; value: string }[] = [
    { label: "Rakip", value: String(result.competitors.length) },
    { label: "Kaynak", value: String(sources.length) },
    { label: "Fiyatı bulunan", value: `${pricedCount}/${result.competitors.length}` },
    { label: "Eksik bilgi", value: String(result.missingData.length + marketMissing.length) },
  ];

  /** In-page links; the market link only exists when that agent returned something. */
  const sections: { href: string; label: string }[] = [
    { href: "#competitors-heading", label: "Rakipler" },
    ...(market || marketFailure ? [{ href: "#market-heading", label: "Pazar araştırması" }] : []),
    ...(sources.length > 0 ? [{ href: "#sources-heading", label: "Kaynakça" }] : []),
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
          <p className="font-semibold text-warn">Demo verisi — gerçek araştırma değildir</p>
          <p className="mt-0.5 text-ink-soft">
            Bu sonuçlar arayüzü göstermek için hazırlanmış kurgusal örneklerdir. Rakip adları,
            özellikler, fiyatlar, pazar bulguları, rakamlar ve kaynak bağlantıları doğrulanmış bilgi
            içermez.
          </p>
        </div>
      )}

      {result.dataOrigin === "ai-generated" && (
        <div
          role="note"
          className="rounded-card border border-line-strong bg-surface px-4 py-3 text-sm text-ink-soft"
        >
          <p className="font-semibold text-ink">Yapay zekâ destekli web araştırması</p>
          <p className="mt-0.5">
            Bu sonuçlar yapay zekâ destekli web araştırmasıyla oluşturulmuştur. Önemli bilgileri
            kaynaklarından kontrol et.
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
              Araştırma özeti
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${status.className}`}>
                Durum: {status.label}
              </span>
              {onNewResearch && (
                <button
                  type="button"
                  onClick={onNewResearch}
                  className="rounded-ctl border border-line-strong bg-surface px-3 py-1 text-xs font-semibold text-ink-soft transition-colors hover:border-brand hover:text-brand"
                >
                  Yeni araştırma
                </button>
              )}
            </div>
          </div>

          <figure className="mt-5 border-l-2 border-brand pl-4">
            <figcaption className={LABEL}>Araştırılan fikir</figcaption>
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
        <nav aria-label="Sonuç bölümleri" className="flex flex-wrap items-center gap-2 text-sm">
          <span className={LABEL}>Bölümler</span>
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
              Rakipler{" "}
              <span className="font-mono text-base font-normal text-ink-faint">
                {result.competitors.length}
              </span>
            </h3>
            {result.dataOrigin === "ai-generated" && result.competitors.length > 0 && (
              <p className="mt-1 max-w-2xl text-xs leading-5 text-ink-faint">
                “Doğrulanmadı”: Bilgiler web kaynaklarında bulundu ancak bağımsız olarak
                doğrulanmadı. Kaynak bağlantıları yalnızca web araması sonuçlarından alınır.
              </p>
            )}

            {competitorFailure ? (
              <div className="mt-4">
                <AgentFailureNotice
                  title="Rakip araştırması tamamlanamadı"
                  failure={competitorFailure}
                  detail={market ? "Pazar araştırması sonuçları bundan etkilenmedi." : undefined}
                  onRetry={
                    competitorFailure.retryToken && onRetryAgent
                      ? () => onRetryAgent("competitor")
                      : undefined
                  }
                />
              </div>
            ) : result.competitors.length === 0 ? (
              <p className="mt-4 rounded-card border border-dashed border-line-strong p-8 text-center text-sm text-ink-soft">
                Bu fikir için rakip bulunamadı.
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

          {/* Side-by-side comparison */}
          {result.competitors.length > 1 && (
            <section aria-labelledby="compare-heading">
              <h3 id="compare-heading" className={HEADING}>
                Yan yana karşılaştırma
              </h3>
              <div className="mt-4 overflow-x-auto rounded-card border border-line-strong bg-surface shadow-hard-sm">
                <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="bg-head text-head-ink">
                      <th scope="col" className="px-4 py-3 font-semibold">Rakip</th>
                      <th scope="col" className="px-4 py-3 font-semibold">Fiyatlandırma</th>
                      <th scope="col" className="px-4 py-3 font-semibold">Ana özellikler</th>
                      <th scope="col" className="px-4 py-3 font-semibold">Kaynak</th>
                      <th scope="col" className="px-4 py-3 font-semibold">Durum</th>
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
                                {PRICING_MODEL_LABELS[competitor.pricing.model]}
                              </span>
                              <span className="mt-0.5 block text-xs leading-5">
                                {competitor.pricing.details}
                              </span>
                            </>
                          ) : (
                            NOT_FOUND
                          )}
                        </td>
                        <td className="px-4 py-4 text-ink-soft">
                          {competitor.mainFeatures.length > 0 ? (
                            <ul className="space-y-1">
                              {competitor.mainFeatures.map((feature) => (
                                <li key={feature}>{feature}</li>
                              ))}
                            </ul>
                          ) : (
                            NOT_FOUND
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
                            <span className="italic text-ink-faint">Yok</span>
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
        </div>

        <div className="min-w-0 space-y-6">
          {/* Missing data */}
          {(result.missingData.length > 0 || marketMissing.length > 0) && (
            <section
              aria-labelledby="missing-heading"
              className="rounded-card border-[1.5px] border-dashed border-line-strong bg-surface/70 p-5"
            >
              <h3 id="missing-heading" className="font-display text-xl font-bold text-ink">
                Bulunamayan bilgiler
              </h3>
              <p className="mt-1 text-xs leading-5 text-ink-faint">
                Bu başlıklar için bilgi bulunamadı veya araştırılmadı.
              </p>
              {[
                { label: market ? "Rakipler" : undefined, items: result.missingData },
                { label: "Pazar araştırması", items: marketMissing },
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
                Kaynakça{" "}
                <span className="font-mono text-sm font-normal text-ink-faint">{sources.length}</span>
              </h3>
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
