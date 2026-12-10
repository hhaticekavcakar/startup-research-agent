import { useLang } from "@/components/i18n/Language";
import type {
  AgentFailure,
  MarketFinding,
  MarketResearchResult,
  MarketSegment,
  MarketSizeEstimate,
  RetryAgent,
  SourceLink,
} from "@/lib/research/types";

import { AgentFailureNotice } from "./AgentFailureNotice";
import { SourceRef } from "./CompetitorCard";
import { SourceQuotes } from "./SourceQuotes";

const HEADING = "font-display text-2xl font-bold tracking-tight text-ink";
const SUBHEADING = "font-display text-xl font-bold text-ink";
const CARD = "rounded-card border border-line-strong bg-surface p-5 shadow-hard-sm";

const STATUS_STYLES: Record<
  MarketResearchResult["status"],
  { label: string; labelEn: string; className: string }
> = {
  completed: { label: "Tamamlandı", labelEn: "Completed", className: "bg-tag text-tag-ink" },
  partial: {
    label: "Kısmi sonuç",
    labelEn: "Partial result",
    className: "border border-dashed border-warn text-warn",
  },
};

/** Source references like [1] [3]; an explicit "no source" tag when there are none. */
function Refs({
  sources,
  refNumbers,
}: {
  sources: SourceLink[];
  refNumbers: ReadonlyMap<string, number>;
}) {
  const { t } = useLang();
  if (sources.length === 0) {
    return (
      <span className="whitespace-nowrap rounded-full border border-dashed border-warn px-2 py-0.5 text-[11px] font-semibold text-warn">
        {t("Kaynak bulunamadı", "No source found")}
      </span>
    );
  }
  return (
    <span className="inline-flex flex-wrap gap-1.5">
      {sources.map((source) => (
        <SourceRef key={source.url} number={refNumbers.get(source.url) ?? 0} />
      ))}
    </span>
  );
}

export function FindingList({
  title,
  items,
  emptyText,
  refNumbers,
}: {
  title: string;
  items: MarketFinding[];
  emptyText: string;
  refNumbers: ReadonlyMap<string, number>;
}) {
  return (
    <section className={CARD}>
      <h4 className={SUBHEADING}>{title}</h4>
      {items.length === 0 ? (
        <p className="mt-3 text-sm italic text-ink-faint">{emptyText}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {items.map((item) => (
            <li key={item.text} className="flex gap-2.5 text-sm leading-6 text-ink-soft">
              <span aria-hidden className="mt-[0.8em] h-px w-3 shrink-0 bg-ink-faint" />
              <span className="min-w-0">
                {item.text}
                <span className="ml-2 inline-flex align-baseline">
                  <Refs sources={item.sources} refNumbers={refNumbers} />
                </span>
                <SourceQuotes sources={item.sources} refNumbers={refNumbers} />
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function SegmentCard({
  segment,
  refNumbers,
}: {
  segment: MarketSegment;
  refNumbers: ReadonlyMap<string, number>;
}) {
  return (
    <article className={`${CARD} flex flex-col`}>
      <h5 className="break-words font-display text-lg font-bold leading-snug text-ink">
        {segment.name}
      </h5>
      <p className="mt-2 text-sm leading-6 text-ink-soft">{segment.description}</p>
      <SourceQuotes sources={segment.sources} refNumbers={refNumbers} className="mt-2 mb-3" />
      <div className="mt-auto border-t border-line pt-3">
        <Refs sources={segment.sources} refNumbers={refNumbers} />
      </div>
    </article>
  );
}

function MarketSizeCard({
  estimate,
  refNumbers,
}: {
  estimate: MarketSizeEstimate;
  refNumbers: ReadonlyMap<string, number>;
}) {
  const { t } = useLang();
  const rows: [string, string][] = [
    [t("Kapsam", "Scope"), estimate.scope],
    [t("Dönem", "Period"), estimate.period],
  ];
  if (estimate.growth) rows.push([t("Büyüme", "Growth"), estimate.growth]);

  return (
    <article className={`${CARD} flex flex-col`}>
      <p className="break-words font-display text-3xl font-black leading-tight tracking-tight text-ink">
        {estimate.value}
      </p>
      <dl className="mt-3 space-y-1 text-sm">
        {rows.map(([label, value]) => (
          <div key={label} className="flex gap-2">
            <dt className="shrink-0 text-ink-faint">{label}:</dt>
            <dd className="min-w-0 text-ink-soft">{value}</dd>
          </div>
        ))}
      </dl>
      <SourceQuotes sources={estimate.sources} refNumbers={refNumbers} className="mt-3 mb-3" />
      <div className="mt-auto border-t border-line pt-3">
        <Refs sources={estimate.sources} refNumbers={refNumbers} />
      </div>
    </article>
  );
}

interface MarketSectionProps {
  /** Absent when the market agent failed (see `failure`). */
  market?: MarketResearchResult;
  failure?: AgentFailure;
  /** Source URL → reference number shared with the source list. */
  refNumbers: ReadonlyMap<string, number>;
  /** Re-runs one agent from its saved search results. */
  onRetryAgent?: (agent: RetryAgent) => Promise<void>;
}

export function MarketSection({ market, failure, refNumbers, onRetryAgent }: MarketSectionProps) {
  const { t } = useLang();
  if (!market && !failure) return null;

  return (
    <section aria-labelledby="market-heading" className="scroll-mt-6">
      <div className="flex flex-wrap items-center gap-3">
        <h3 id="market-heading" className={HEADING}>
          {t("Pazar araştırması", "Market research")}
        </h3>
        {market && (
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[market.status].className}`}
          >
            {t("Durum", "Status")}:{" "}
            {t(STATUS_STYLES[market.status].label, STATUS_STYLES[market.status].labelEn)}
          </span>
        )}
      </div>

      {!market && failure && (
        <div className="mt-4">
          <AgentFailureNotice
            title={t("Pazar araştırması tamamlanamadı", "Market research could not be completed")}
            failure={failure}
            detail={t(
              "Rakip araştırması sonuçları bundan etkilenmedi.",
              "The competitor research results were not affected.",
            )}
            onRetry={failure.retryToken && onRetryAgent ? () => onRetryAgent("market") : undefined}
          />
        </div>
      )}

      {market && (
        <div className="mt-4 space-y-8">
          <div>
            <p className="max-w-4xl font-display text-lg leading-8 text-ink">{market.summary}</p>
            <p className="mt-2 max-w-3xl text-xs leading-5 text-ink-faint">
              {t(
                "Bu bulgular web kaynaklarında bulundu ancak bağımsız olarak doğrulanmadı. [N] numaraları kaynakçadaki bağlantıları gösterir; bir kaynağın varlığı iddianın doğru olduğunu kanıtlamaz.",
                "These findings were found in web sources but not independently verified. [N] numbers point to the links in the source list; a source existing does not prove the claim is true.",
              )}
            </p>
          </div>

          <div>
            <h4 className={SUBHEADING}>{t("Hedef müşteri segmentleri", "Target customer segments")}</h4>
            {market.segments.length === 0 ? (
              <p className="mt-3 rounded-card border border-dashed border-line-strong p-5 text-sm italic text-ink-faint">
                {t("Kaynaklı müşteri segmenti bulunamadı.", "No sourced customer segment found.")}
              </p>
            ) : (
              <div className="mt-3 grid gap-4 @lg:grid-cols-2">
                {market.segments.map((segment) => (
                  <SegmentCard key={segment.name} segment={segment} refNumbers={refNumbers} />
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-4 @lg:grid-cols-2">
            <FindingList
              title={t("Müşteri ihtiyaçları", "Customer needs")}
              items={market.needs}
              emptyText={t("Kaynaklı müşteri ihtiyacı bulunamadı.", "No sourced customer need found.")}
              refNumbers={refNumbers}
            />
            <FindingList
              title={t("Pazar trendleri", "Market trends")}
              items={market.trends}
              emptyText={t("Kaynaklı pazar trendi bulunamadı.", "No sourced market trend found.")}
              refNumbers={refNumbers}
            />
            <FindingList
              title={t("Pazar fırsatları", "Market opportunities")}
              items={market.opportunities}
              emptyText={t("Kaynaklı pazar fırsatı bulunamadı.", "No sourced market opportunity found.")}
              refNumbers={refNumbers}
            />
            <FindingList
              title={t("Giriş engelleri", "Barriers to entry")}
              items={market.barriers}
              emptyText={t("Kaynaklı giriş engeli bulunamadı.", "No sourced barrier to entry found.")}
              refNumbers={refNumbers}
            />
          </div>

          {market.risks !== undefined && (
            <FindingList
              title={t("Riskler: bu fikir neden başarısız olabilir?", "Risks: why could this idea fail?")}
              items={market.risks}
              emptyText={t(
                "Kaynaklarda bu fikre özgü bir risk belirtilmemiş. Bu, risk olmadığı anlamına gelmez.",
                "The sources state no risk specific to this idea. That does not mean there is none.",
              )}
              refNumbers={refNumbers}
            />
          )}

          <div>
            <h4 className={SUBHEADING}>{t("Pazar büyüklüğü", "Market size")}</h4>
            {market.marketSize.length === 0 ? (
              <p className="mt-3 rounded-card border-[1.5px] border-dashed border-line-strong p-5 text-sm text-ink-soft">
                {t(
                  "Kaynaklı pazar büyüklüğü bulunamadı. Rakam ya da büyüme oranı tahmin edilmedi.",
                  "No sourced market size found. No figure or growth rate was estimated.",
                )}
              </p>
            ) : (
              <>
                <div className="mt-3 grid gap-4 @lg:grid-cols-2">
                  {market.marketSize.map((estimate) => (
                    <MarketSizeCard
                      key={`${estimate.value}|${estimate.scope}|${estimate.period}`}
                      estimate={estimate}
                      refNumbers={refNumbers}
                    />
                  ))}
                </div>
                <p className="mt-3 max-w-3xl text-xs leading-5 text-ink-faint">
                  {t(
                    "Her rakam kaynağında yazdığı gibi, kendi kapsamı ve dönemiyle gösterilir. Farklı kapsam veya yıllara ait rakamlar birbiriyle karşılaştırılmamalıdır.",
                    "Each figure is shown as written in its source, with its own scope and period. Figures for different scopes or years should not be compared with each other.",
                  )}
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
