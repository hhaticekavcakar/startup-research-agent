import { useLang } from "@/components/i18n/Language";
import { PATENT_EMPTY, PATENT_ENDED, PATENT_NOTE, PATENT_STATUS } from "@/lib/research/patent";
import type {
  AgentFailure,
  PatentItem,
  PatentResearchResult,
  PatentStatus,
  RetryAgent,
} from "@/lib/research/types";

import { AgentFailureNotice } from "./AgentFailureNotice";
import { SourceRef } from "./CompetitorCard";
import { SourceQuotes } from "./SourceQuotes";

const HEADING = "font-display text-2xl font-bold tracking-tight text-ink";
const LABEL = "font-mono text-[11px] font-medium tracking-wider text-ink-faint uppercase";
const CARD = "rounded-card border border-line-strong bg-surface p-5 shadow-hard-sm";

const STATUS_CHIP: Record<PatentStatus, string> = {
  granted: "bg-warn-soft text-warn",
  application: "bg-tag text-tag-ink",
  ended: "border border-line-strong text-ink-soft",
  unknown: "border border-dashed border-warn text-warn",
};

function PatentCard({
  patent,
  position,
  refNumbers,
}: {
  patent: PatentItem;
  position: number;
  refNumbers: ReadonlyMap<string, number>;
}) {
  const { lang, t } = useLang();
  const missing = <span className="text-ink-faint">{t("Kaynakta bulunamadı", "Not found in the source")}</span>;

  return (
    <article className={`${CARD} flex flex-col`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs text-ink-faint">{String(position).padStart(2, "0")}</span>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_CHIP[patent.status]}`}>
          {PATENT_STATUS[patent.status][lang]}
        </span>
      </div>
      {/* The title stays as the patent office published it. */}
      <h4 className="mt-2 break-words font-display text-xl font-bold leading-snug text-ink">{patent.title}</h4>
      <p className="mt-0.5 break-words font-mono text-sm text-ink-faint">{patent.number}</p>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="min-w-0">
          <dt className={LABEL}>{t("Sahibi / başvuran", "Owner / applicant")}</dt>
          <dd className="mt-1 break-words font-semibold text-ink">{patent.owner ?? missing}</dd>
        </div>
        <div className="min-w-0">
          <dt className={LABEL}>{t("Tarih", "Date")}</dt>
          <dd className="mt-1 break-words font-semibold text-ink">{patent.date ?? missing}</dd>
        </div>
      </dl>

      <div className="mt-4">
        <p className={LABEL}>{t("Neyi anlatıyor", "What it describes")}</p>
        <p className="mt-1 text-sm leading-6 text-ink-soft">{patent.about}</p>
      </div>
      {patent.similarity && (
        <div className="mt-3">
          <p className={LABEL}>{t("Fikrine benzeyen yanı", "How it resembles your idea")}</p>
          <p className="mt-1 text-sm leading-6 text-ink-soft">{patent.similarity}</p>
        </div>
      )}

      <div className="mt-auto pt-4">
        <div className="border-t border-line pt-3">
          <p className={LABEL}>{t("Kaynaklar", "Sources")}</p>
          <span className="mt-2 inline-flex flex-wrap gap-1.5">
            {patent.sources.map((source) => (
              <SourceRef key={source.url} number={refNumbers.get(source.url) ?? 0} />
            ))}
          </span>
          <SourceQuotes sources={patent.sources} refNumbers={refNumbers} />
        </div>
      </div>
    </article>
  );
}

interface PatentSectionProps {
  /** Absent when the patent agent failed (see `failure`). */
  patent?: PatentResearchResult;
  failure?: AgentFailure;
  /** Source URL → reference number shared with the source list. */
  refNumbers: ReadonlyMap<string, number>;
  /** Re-runs one agent from its saved search results. */
  onRetryAgent?: (agent: RetryAgent) => Promise<void>;
}

/** Deep Analysis: patents and applications similar to the idea. */
export function PatentSection({ patent, failure, refNumbers, onRetryAgent }: PatentSectionProps) {
  const { lang, t } = useLang();
  if (!patent && !failure) return null;

  return (
    <section aria-labelledby="patents-heading" className="scroll-mt-6">
      <h3 id="patents-heading" className={HEADING}>
        {t("Benzer patentler", "Similar patents")}{" "}
        {patent && (
          <span className="font-mono text-base font-normal text-ink-faint">{patent.patents.length}</span>
        )}
      </h3>

      {!patent && failure && (
        <div className="mt-4">
          <AgentFailureNotice
            title={t("Patent ön araştırması tamamlanamadı", "The patent pre-search could not be completed")}
            failure={failure}
            detail={t(
              "Diğer araştırma sonuçları bundan etkilenmedi.",
              "The other research results were not affected.",
            )}
            onRetry={failure.retryToken && onRetryAgent ? () => onRetryAgent("patent") : undefined}
          />
        </div>
      )}

      {patent && (
        <div className="mt-4 space-y-4">
          {patent.summary && (
            <p className="max-w-4xl font-display text-lg leading-8 text-ink">{patent.summary}</p>
          )}
          <p className="max-w-3xl text-xs leading-5 text-ink-faint">{PATENT_NOTE[lang]}</p>
          {patent.patents.some((item) => item.status === "ended") && (
            <div className="max-w-3xl rounded-card bg-tag px-5 py-4 text-tag-ink">
              <p className="text-sm font-bold">{PATENT_ENDED.title[lang]}</p>
              <p className="mt-1 text-sm leading-6">{PATENT_ENDED.text[lang]}</p>
            </div>
          )}
          {patent.patents.length === 0 ? (
            <p className="rounded-card border-[1.5px] border-dashed border-line-strong p-5 text-sm text-ink-soft">
              {PATENT_EMPTY[lang]}
            </p>
          ) : (
            <div className="grid gap-4 @lg:grid-cols-2">
              {patent.patents.map((item, index) => (
                <PatentCard key={item.number} patent={item} position={index + 1} refNumbers={refNumbers} />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
