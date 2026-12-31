"use client";

import { useLang } from "@/components/i18n/Language";
import type { Competitor, PricingModel, RevenueInfo, VerificationStatus } from "@/lib/research/types";

export const PRICING_MODEL_LABELS: Record<PricingModel, { tr: string; en: string }> = {
  free: { tr: "Ücretsiz", en: "Free" },
  freemium: { tr: "Freemium", en: "Freemium" },
  subscription: { tr: "Abonelik", en: "Subscription" },
  "one-time": { tr: "Tek seferlik", en: "One-time" },
  enterprise: { tr: "Kurumsal", en: "Enterprise" },
  unknown: { tr: "Bilinmiyor", en: "Unknown" },
};

const VERIFICATION_STYLES: Record<
  VerificationStatus,
  { label: string; labelEn: string; className: string; dotClassName: string }
> = {
  verified: {
    label: "Doğrulandı",
    labelEn: "Verified",
    className: "bg-chip text-chip-ink",
    dotClassName: "bg-chip-ink",
  },
  unverified: {
    label: "Kaynaktan",
    labelEn: "From sources",
    className: "border border-line text-ink-soft",
    dotClassName: "border border-ink-faint",
  },
  conflicting: {
    label: "Çelişkili kaynak",
    labelEn: "Conflicting sources",
    className: "bg-tag text-tag-ink",
    dotClassName: "bg-warn",
  },
};

export function VerificationBadge({ status }: { status: VerificationStatus }) {
  const { t } = useLang();
  const style = VERIFICATION_STYLES[status];
  return (
    <span
      title={
        status === "unverified"
          ? t(
              "Web kaynaklarında bulundu; bağımsız olarak doğrulanmadı. Önemli bilgiyi kaynağından kontrol et.",
              "Found in web sources; not independently verified. Check important details at the source.",
            )
          : undefined
      }
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ${style.className}`}
    >
      <span aria-hidden className={`h-1.5 w-1.5 rounded-full ${style.dotClassName}`} />
      {t(style.label, style.labelEn)}
    </span>
  );
}

/** "https://www.example.com/a" → "example.com". Falls back to the raw text. */
export function sourceHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** Reference marker such as [3], linking to the entry in the source list. */
export function SourceRef({ number, prefix = "kaynak" }: { number: number; prefix?: string }) {
  const { t } = useLang();
  return (
    <a
      href={`#${prefix}-${number}`}
      className="rounded font-mono text-xs font-medium text-brand underline-offset-2 hover:underline"
      aria-label={t(`Kaynak ${number}`, `Source ${number}`)}
    >
      [{number}]
    </a>
  );
}

const SECTION_LABEL = "font-mono text-[11px] font-medium tracking-wider text-ink-faint uppercase";
const WARN_CHIP =
  "rounded-full border border-dashed border-warn px-2.5 py-0.5 text-xs font-semibold text-warn";

/**
 * Revenue as one search result states it: "reported" or "estimate" (with the
 * site that states it), and the year only when the source gives one.
 */
function RevenueBlock({
  revenue,
  refNumbers,
}: {
  revenue: RevenueInfo | null;
  refNumbers: ReadonlyMap<string, number>;
}) {
  const { t } = useLang();
  return (
    <section className="mb-5">
      <h5 className={SECTION_LABEL}>{t("Ciro", "Revenue")}</h5>
      {revenue === null ? (
        <p className="mt-2">
          <span className={WARN_CHIP}>{t("Ciro bulunamadı", "Revenue not found")}</span>
        </p>
      ) : (
        <div className="mt-2 space-y-2 text-sm">
          <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="break-words font-semibold text-ink">{revenue.value}</span>
            {revenue.year && <span className="text-ink-soft">({revenue.year})</span>}
            <span className="inline-flex flex-wrap gap-1">
              {revenue.sources.map((source) => (
                <SourceRef key={source.url} number={refNumbers.get(source.url) ?? 0} />
              ))}
            </span>
          </p>
          {revenue.sources.filter((s) => s.quote).map((s) => (
            <blockquote key={s.url} cite={s.url} className="border-l-2 border-brand pl-3 text-xs italic leading-5 text-ink-soft">
              “{s.quote}” <SourceRef number={refNumbers.get(s.url) ?? 0} />
            </blockquote>
          ))}
          <p className="flex flex-wrap gap-1.5">
            {revenue.kind === "reported" ? (
              <span className="rounded-full bg-tag px-2.5 py-0.5 text-xs font-semibold text-tag-ink">
                {t("Açıklanmış", "Reported")} · {t("kaynak", "source")}: {revenue.sourceHost}
              </span>
            ) : (
              <span className={WARN_CHIP}>
                {t("Tahmini", "Estimate")} · {t("kaynak", "source")}: {revenue.sourceHost}
              </span>
            )}
            {!revenue.year && (
              <span className={WARN_CHIP}>{t("Yılı belirtilmemiş", "Year not stated")}</span>
            )}
          </p>
          {!revenue.year && (
            <p className="text-xs leading-5 text-ink-faint">
              {t(
                "Kaynak bu rakamın hangi yıla ait olduğunu belirtmiyor; zamanı belirlenemedi.",
                "The source does not say which year this figure is for; its date is unknown.",
              )}
            </p>
          )}
        </div>
      )}
    </section>
  );
}

interface CompetitorCardProps {
  competitor: Competitor;
  /** 1-based position in the result list. */
  position: number;
  /** Source URL → reference number shared with the source list. */
  refNumbers: ReadonlyMap<string, number>;
}

export function CompetitorCard({ competitor, position, refNumbers }: CompetitorCardProps) {
  const { t } = useLang();
  return (
    <article className="flex h-full flex-col rounded-card border border-line-strong bg-surface p-5 shadow-hard-sm">
      <header>
        <div className="flex items-center justify-between gap-3">
          <span className="font-mono text-xs text-ink-faint">{String(position).padStart(2, "0")}</span>
          <VerificationBadge status={competitor.verification} />
        </div>
        <h4 className="mt-1 break-words font-display text-2xl font-bold leading-tight tracking-tight text-ink">
          {competitor.name}
        </h4>
      </header>

      <p className="mt-3 text-sm leading-6 text-ink-soft">{competitor.description}</p>


      <section className="mb-5 mt-5">
        <h5 className={SECTION_LABEL}>{t("Fiyatlandırma", "Pricing")}</h5>
        {competitor.pricing ? (
          <p className="mt-2 text-sm leading-6 text-ink-soft">
            {/* "Unknown" next to a known price detail would only confuse. */}
            {(competitor.pricing.model !== "unknown" || !competitor.pricing.details.trim()) && (
              <span className="mr-2 rounded-full bg-tag px-2.5 py-0.5 text-xs font-semibold text-tag-ink">
                {t(
                  PRICING_MODEL_LABELS[competitor.pricing.model].tr,
                  PRICING_MODEL_LABELS[competitor.pricing.model].en,
                )}
              </span>
            )}
            {![
              PRICING_MODEL_LABELS[competitor.pricing.model].tr,
              PRICING_MODEL_LABELS[competitor.pricing.model].en,
            ].some(
              (label) =>
                competitor.pricing?.details.trim().toLocaleLowerCase("tr-TR") ===
                label.toLocaleLowerCase("tr-TR"),
            ) && competitor.pricing.details}
            {competitor.pricing.sourceHost && (
              <span className="mt-1 block break-words text-xs leading-5 text-ink-faint">
                {t(
                  `Fiyat ${competitor.pricing.sourceHost} sitesinden alındı; güncel fiyatı rakibin kendi sitesinden kontrol et.`,
                  `Price taken from ${competitor.pricing.sourceHost}; check the current price on the competitor's own site.`,
                )}
              </span>
            )}
          </p>
        ) : (
          <p className="mt-2">
            <span className="rounded-full border border-dashed border-warn px-2.5 py-0.5 text-xs font-semibold text-warn">
              {t("Fiyat bilgisi bulunamadı", "Price not found")}
            </span>
          </p>
        )}
      </section>

      {competitor.revenue !== undefined && (
        <RevenueBlock revenue={competitor.revenue} refNumbers={refNumbers} />
      )}

      {competitor.sources.length > 0 && (
        <p className="flex flex-wrap items-center gap-1.5 text-xs text-ink-faint">
          {t("Kaynak", "Sources")}:
          {competitor.sources.map((source) => {
            const number = refNumbers.get(source.url);
            return number !== undefined ? <SourceRef key={source.url} number={number} /> : null;
          })}
        </p>
      )}

      <details className="group mt-auto border-t border-line pt-3">
        <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-ink-soft hover:text-brand [&::-webkit-details-marker]:hidden">
          {t("Özellikler ve kaynaklar", "Features and sources")}
          <span aria-hidden className="transition-transform group-open:rotate-180">⌄</span>
        </summary>
        <section className="mt-3">
          <h5 className={SECTION_LABEL}>{t("Ana özellikler", "Main features")}</h5>
          {competitor.mainFeatures.length > 0 ? (
            <ul className="mt-2 space-y-1.5">
              {competitor.mainFeatures.map((feature) => (
                <li key={feature} className="flex gap-2.5 text-sm leading-6 text-ink-soft">
                  <span aria-hidden className="mt-[0.8em] h-px w-3 shrink-0 bg-ink-faint" />
                  {feature}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm italic text-ink-faint">
              {t("Özellik bilgisi bulunamadı", "No feature information found")}
            </p>
          )}
        </section>
        <section className="mt-5">
          <h5 className={SECTION_LABEL}>{t("Kaynaklar", "Sources")}</h5>
          {competitor.sourceMismatch && (
            <p className="mt-2">
              <span className="rounded-full border border-dashed border-warn px-2.5 py-0.5 text-xs font-semibold text-warn">
                {t("Kaynak ürünle eşleşmedi", "Source does not match the product")}
              </span>
            </p>
          )}
          {competitor.sources.length > 0 ? (
            <ul className="mt-2 space-y-2">
              {competitor.sources.map((source) => {
                const number = refNumbers.get(source.url);
                return (
                  <li key={source.url} className="text-sm">
                    <div className="flex items-baseline gap-2">
                    {number !== undefined && <SourceRef number={number} />}
                    <a
                      href={source.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group min-w-0 rounded"
                    >
                      <span className="break-words text-ink underline decoration-ink-faint underline-offset-4 group-hover:decoration-brand">
                        {source.title}
                      </span>
                      <span className="ml-2 whitespace-nowrap font-mono text-xs text-ink-faint">
                        {sourceHost(source.url)} ↗
                      </span>
                    </a>
                    </div>
                    {source.quote && (
                      <blockquote cite={source.url} className="mt-1.5 border-l-2 border-brand pl-3 text-xs italic leading-5 text-ink-soft">
                        <span className="sr-only">{t("Kaynakta yazan: ", "The source says: ")}</span>“{source.quote}”
                      </blockquote>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="mt-2 text-sm italic text-ink-faint">{t("Kaynak yok", "No sources")}</p>
          )}
        </section>
      </details>
    </article>
  );
}
