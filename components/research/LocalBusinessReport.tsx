"use client";

import { useLang } from "@/components/i18n/Language";
import { localeFor } from "@/lib/i18n";
import type { LocalBusinessResult, LocalFinding, LocalSwot } from "@/lib/research/local-business";
import type { SourceLink, SwotAnalysis } from "@/lib/research/types";

import { AnalysisSection } from "./AnalysisSection";

const LABEL = "font-mono text-[11px] font-medium tracking-wider text-ink-faint uppercase";
const CARD = "rounded-card border border-line-strong bg-surface p-5 shadow-hard-sm";
const HEADING = "font-display text-2xl font-bold tracking-tight text-ink";
const MISSING_CHIP =
  "rounded-full border border-dashed border-warn px-2.5 py-0.5 text-xs font-semibold text-warn";
const TAG = "rounded-full bg-tag px-2.5 py-0.5 text-xs font-semibold text-tag-ink";

function Refs({ refs, prefix }: { refs: number[]; prefix: string }) {
  return (
    <span className="ml-1 whitespace-nowrap font-mono text-xs text-brand">
      {refs.map((n) => (
        <a key={n} href={`#${prefix}-${n}`} className="mr-1 hover:underline">
          [{n}]
        </a>
      ))}
    </span>
  );
}

/** Local SWOT (1-based refs) → the shape AnalysisSection draws (source links). */
function toAnalysis(swot: LocalSwot, sources: SourceLink[]): SwotAnalysis {
  const links = <T extends LocalFinding>({ refs, ...rest }: T) => ({
    ...rest,
    sources: refs.map((n) => sources[n - 1]).filter(Boolean),
  });
  return {
    summary: swot.summary,
    strengths: swot.strengths.map(links),
    weaknesses: swot.weaknesses.map(links),
    opportunities: swot.opportunities.map(links),
    threats: swot.threats.map(links),
    basedOn: ["competitor", "market", "grant"],
  };
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * One local business research: the Bostanlı demo or a live result from
 * `POST /api/local-business`. Source anchors use `id` so two reports on one
 * page do not clash.
 */
export function LocalBusinessReport({ result }: { result: LocalBusinessResult }) {
  const { lang, t } = useLang();
  const prefix = `yerel-kaynak-${result.id}`;
  const r = result.request;
  const place = [r.neighborhood, r.district, r.city].filter(Boolean).join(", ");
  const date = new Date(result.generatedAt).toLocaleDateString(localeFor(lang), { month: "long", year: "numeric" });
  const demo = result.dataOrigin === "mock";
  const refNumbers = new Map(result.sources.map((s, i) => [s.url, i + 1]));

  return (
    <div className="space-y-10">
      <header className={CARD}>
        <p className={LABEL}>
          {demo ? t("Örnek araştırma", "Example research") : t("Yerel araştırma", "Local research")} · {place} · {date}
        </p>
        <h3 className="mt-1 font-display text-2xl font-bold text-ink">
          {r.businessType} · {r.neighborhood || r.district}
        </h3>
        <p className="mt-2 text-ink-soft">{result.summary}</p>
        <p className="mt-3 text-xs text-ink-faint">
          {t(
            "Bilgiler herkese açık kaynaklardan alındı; fiyat, tarih ve şartlar değişebilir. Karar vermeden önce kaynakları kontrol et.",
            "The information comes from public sources; prices, dates and conditions change. Check the sources before deciding.",
          )}
        </p>
      </header>

      <section className="space-y-4">
        <h3 className={HEADING}>
          {t("Yakındaki rakipler", "Nearby competitors")}{" "}
          <span className="font-mono text-sm text-ink-faint">{result.rivals.length}</span>
        </h3>
        {result.rivals.length === 0 ? (
          <p className="rounded-card border-[1.5px] border-dashed border-line-strong p-5 text-sm text-ink-soft">
            {t(
              "Kaynaklı bir rakip bulunamadı. Rakip uydurulmadı.",
              "No sourced competitor was found. No competitor was made up.",
            )}
          </p>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {result.rivals.map((rival, i) => (
              <article key={rival.name} className={`${CARD} flex flex-col`}>
                <span className="font-mono text-xs text-ink-faint">{String(i + 1).padStart(2, "0")}</span>
                <h4 className="mt-1 font-display text-xl font-bold leading-snug text-ink">{rival.name}</h4>
                <p className="text-sm text-ink-faint">{rival.place}</p>
                <ul className="mt-3 space-y-1.5 text-sm text-ink-soft">
                  {rival.knownFor.map((k) => (
                    <li key={k}>— {k}</li>
                  ))}
                </ul>
                <p className={`${LABEL} mt-4`}>{t("Fiyat", "Price")}</p>
                <div className="mt-1 text-sm">
                  {rival.price ? (
                    <span className="font-semibold text-ink">{rival.price}</span>
                  ) : (
                    <span className={MISSING_CHIP}>{t("Fiyat bulunamadı", "Price not found")}</span>
                  )}
                </div>
                <p className="mt-auto pt-4 text-xs text-ink-faint">
                  {t("Kaynak", "Source")}
                  <Refs refs={rival.refs} prefix={prefix} />
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      {result.rivals.length > 0 && (
        <section className="space-y-4">
          <h3 className={HEADING}>{t("Fiyat karşılaştırması", "Price comparison")}</h3>
          <div className="overflow-x-auto rounded-card border border-line-strong bg-surface shadow-hard-sm">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-head text-head-ink">
                <tr>
                  <th className="px-4 py-3 font-semibold">{r.businessType}</th>
                  <th className="px-4 py-3 font-semibold">{t("Fiyat", "Price")}</th>
                  <th className="px-4 py-3 font-semibold">{t("Kaynak", "Source")}</th>
                </tr>
              </thead>
              <tbody>
                {result.rivals.map((rival) => (
                  <tr key={rival.name} className="border-t border-line align-top">
                    <td className="px-4 py-3 font-semibold text-ink">{rival.name}</td>
                    <td className="px-4 py-3">
                      {rival.price ? (
                        <span className="text-ink">{rival.price}</span>
                      ) : (
                        <span className="font-semibold text-warn">{t("Bulunamadı", "Not found")}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Refs refs={rival.refs} prefix={prefix} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-ink-faint">
            {t(
              "Fiyat yalnızca kaynakta yazıyorsa gösterilir; tahmin edilmez.",
              "A price is only shown when a source states it; it is never estimated.",
            )}
          </p>
        </section>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section className={CARD}>
          <h3 className="font-display text-xl font-bold text-ink">{t("Pazar notları", "Market notes")}</h3>
          <ul className="mt-3 space-y-2 text-sm text-ink-soft">
            {result.market.map((m) => (
              <li key={m.text}>
                — {m.text}
                <Refs refs={m.refs} prefix={prefix} />
              </li>
            ))}
          </ul>
        </section>
        <section className={CARD}>
          <h3 className="font-display text-xl font-bold text-ink">{t("Açmak için gerekenler", "What you need to open")}</h3>
          <ol className="mt-3 space-y-3 text-sm">
            {result.steps.map((s, i) => (
              <li key={s.title}>
                <span className="font-semibold text-ink">
                  {i + 1}. {s.title}
                </span>
                <p className="text-ink-soft">
                  {s.text}
                  <Refs refs={s.refs} prefix={prefix} />
                </p>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section className="space-y-4">
        <h3 className={HEADING}>
          {t("Destekler", "Support programs")}{" "}
          <span className="font-mono text-sm text-ink-faint">{result.supports.length}</span>
        </h3>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {result.supports.map((s, i) => (
            <article key={s.name} className={`${CARD} flex flex-col`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono text-xs text-ink-faint">{String(i + 1).padStart(2, "0")}</span>
                <span className="flex flex-wrap gap-1.5">
                  <span className={TAG}>{s.kind}</span>
                  {s.possiblyClosed && <span className={MISSING_CHIP}>{t("Kapanmış olabilir", "May be closed")}</span>}
                </span>
              </div>
              <h4 className="mt-2 font-display text-xl font-bold leading-snug text-ink">{s.name}</h4>
              <p className="mt-0.5 text-sm text-ink-faint">{s.provider}</p>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className={LABEL}>{t("Tutar", "Amount")}</dt>
                  <dd className="mt-1">
                    {s.amount ? (
                      <span className="font-semibold text-ink">{s.amount}</span>
                    ) : (
                      <span className={MISSING_CHIP}>{t("Belirtilmemiş", "Not stated")}</span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className={LABEL}>{t("Son başvuru", "Deadline")}</dt>
                  <dd className="mt-1">
                    {s.deadline ? (
                      <span className="font-semibold text-ink">{s.deadline}</span>
                    ) : (
                      <span className={MISSING_CHIP}>{t("Belirtilmemiş", "Not stated")}</span>
                    )}
                  </dd>
                </div>
              </dl>
              <p className={`${LABEL} mt-4`}>{t("Kimler başvurabilir", "Who can apply")}</p>
              <p className="mt-1 text-sm text-ink-soft">{s.who}</p>
              <p className={`${LABEL} mt-3`}>{t("Bu işe neden uyuyor", "Why it fits this business")}</p>
              <p className="mt-1 text-sm text-ink-soft">{s.fit}</p>
              {s.possiblyClosed && (
                <p className="mt-3 text-xs text-warn">
                  {t(
                    "Kaynaktaki tarih geçmiş görünüyor. Güncel çağrıyı kontrol et.",
                    "The date in the source looks past. Check the current call.",
                  )}
                </p>
              )}
              <p className="mt-auto pt-4 text-xs text-ink-faint">
                {t("Kaynak", "Source")}
                <Refs refs={s.refs} prefix={prefix} />
              </p>
            </article>
          ))}
        </div>
      </section>

      {result.swot && (
        <div className="@container">
          <AnalysisSection analysis={toAnalysis(result.swot, result.sources)} refNumbers={refNumbers} refPrefix={prefix} hideInputs />
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <section className={CARD}>
          <h3 className="font-display text-xl font-bold text-ink">{t("Riskler", "Risks")}</h3>
          <ul className="mt-3 space-y-2 text-sm text-ink-soft">
            {result.risks.map((risk) => (
              <li key={risk.text}>
                — {risk.text}
                <Refs refs={risk.refs} prefix={prefix} />
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-card border border-dashed border-line-strong p-5">
          <h3 className="font-display text-xl font-bold text-ink">{t("Bulunamayan bilgiler", "Information not found")}</h3>
          <ul className="mt-3 space-y-2 text-sm text-ink-soft">
            {result.missingData.map((m) => (
              <li key={m}>— {m}</li>
            ))}
          </ul>
        </section>
      </div>

      <section className={CARD}>
        <h3 className="font-display text-xl font-bold text-ink">{t("Kaynaklar", "Sources")}</h3>
        <ol className="mt-3 space-y-2 text-sm">
          {result.sources.map((s, i) => (
            <li key={s.url} id={`${prefix}-${i + 1}`} className="flex gap-2">
              <span className="font-mono text-xs text-brand">[{i + 1}]</span>
              <span className="min-w-0">
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-ink underline-offset-2 hover:underline">
                  {s.title}
                </a>
                <span className="block break-all font-mono text-xs text-ink-faint">{hostOf(s.url)}</span>
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
