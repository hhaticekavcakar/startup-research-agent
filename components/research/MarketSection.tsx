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

const HEADING = "font-display text-2xl font-bold tracking-tight text-ink";
const SUBHEADING = "font-display text-xl font-bold text-ink";
const CARD = "rounded-card border border-line-strong bg-surface p-5 shadow-hard-sm";

const STATUS_STYLES: Record<MarketResearchResult["status"], { label: string; className: string }> = {
  completed: { label: "Tamamlandı", className: "bg-tag text-tag-ink" },
  partial: { label: "Kısmi sonuç", className: "border border-dashed border-warn text-warn" },
};

/** Source references like [1] [3]; an explicit "no source" tag when there are none. */
function Refs({
  sources,
  refNumbers,
}: {
  sources: SourceLink[];
  refNumbers: ReadonlyMap<string, number>;
}) {
  if (sources.length === 0) {
    return (
      <span className="whitespace-nowrap rounded-full border border-dashed border-warn px-2 py-0.5 text-[11px] font-semibold text-warn">
        Kaynak bulunamadı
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

function FindingList({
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
  const rows: [string, string][] = [
    ["Kapsam", estimate.scope],
    ["Dönem", estimate.period],
  ];
  if (estimate.growth) rows.push(["Büyüme", estimate.growth]);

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
  if (!market && !failure) return null;

  return (
    <section aria-labelledby="market-heading" className="scroll-mt-6">
      <div className="flex flex-wrap items-center gap-3">
        <h3 id="market-heading" className={HEADING}>
          Pazar araştırması
        </h3>
        {market && (
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[market.status].className}`}
          >
            Durum: {STATUS_STYLES[market.status].label}
          </span>
        )}
      </div>

      {!market && failure && (
        <div className="mt-4">
          <AgentFailureNotice
            title="Pazar araştırması tamamlanamadı"
            failure={failure}
            detail="Rakip araştırması sonuçları bundan etkilenmedi."
            onRetry={failure.retryToken && onRetryAgent ? () => onRetryAgent("market") : undefined}
          />
        </div>
      )}

      {market && (
        <div className="mt-4 space-y-8">
          <div>
            <p className="max-w-4xl font-display text-lg leading-8 text-ink">{market.summary}</p>
            <p className="mt-2 max-w-3xl text-xs leading-5 text-ink-faint">
              Bu bulgular web kaynaklarında bulundu ancak bağımsız olarak doğrulanmadı. [N]
              numaraları kaynakçadaki bağlantıları gösterir; bir kaynağın varlığı iddianın doğru
              olduğunu kanıtlamaz.
            </p>
          </div>

          <div>
            <h4 className={SUBHEADING}>Hedef müşteri segmentleri</h4>
            {market.segments.length === 0 ? (
              <p className="mt-3 rounded-card border border-dashed border-line-strong p-5 text-sm italic text-ink-faint">
                Kaynaklı müşteri segmenti bulunamadı.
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
              title="Müşteri ihtiyaçları"
              items={market.needs}
              emptyText="Kaynaklı müşteri ihtiyacı bulunamadı."
              refNumbers={refNumbers}
            />
            <FindingList
              title="Pazar trendleri"
              items={market.trends}
              emptyText="Kaynaklı pazar trendi bulunamadı."
              refNumbers={refNumbers}
            />
            <FindingList
              title="Pazar fırsatları"
              items={market.opportunities}
              emptyText="Kaynaklı pazar fırsatı bulunamadı."
              refNumbers={refNumbers}
            />
            <FindingList
              title="Giriş engelleri"
              items={market.barriers}
              emptyText="Kaynaklı giriş engeli bulunamadı."
              refNumbers={refNumbers}
            />
          </div>

          <div>
            <h4 className={SUBHEADING}>Pazar büyüklüğü</h4>
            {market.marketSize.length === 0 ? (
              <p className="mt-3 rounded-card border-[1.5px] border-dashed border-line-strong p-5 text-sm text-ink-soft">
                Kaynaklı pazar büyüklüğü bulunamadı. Rakam ya da büyüme oranı tahmin edilmedi.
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
                  Her rakam kaynağında yazdığı gibi, kendi kapsamı ve dönemiyle gösterilir. Farklı
                  kapsam veya yıllara ait rakamlar birbiriyle karşılaştırılmamalıdır.
                </p>
              </>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
