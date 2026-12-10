import { useLang } from "@/components/i18n/Language";
import type {
  AgentFailure,
  GrantKind,
  GrantProgram,
  GrantResearchResult,
  RetryAgent,
} from "@/lib/research/types";

import { AgentFailureNotice } from "./AgentFailureNotice";
import { SourceRef } from "./CompetitorCard";
import { SourceQuotes } from "./SourceQuotes";

const HEADING = "font-display text-2xl font-bold tracking-tight text-ink";
const LABEL = "font-mono text-[11px] font-medium tracking-wider text-ink-faint uppercase";
const CARD = "rounded-card border border-line-strong bg-surface p-5 shadow-hard-sm";
const MISSING_CHIP =
  "rounded-full border border-dashed border-warn px-2.5 py-0.5 text-xs font-semibold text-warn";

const STATUS_STYLES: Record<
  GrantResearchResult["status"],
  { label: string; labelEn: string; className: string }
> = {
  completed: { label: "Tamamlandı", labelEn: "Completed", className: "bg-tag text-tag-ink" },
  partial: {
    label: "Kısmi sonuç",
    labelEn: "Partial result",
    className: "border border-dashed border-warn text-warn",
  },
};

export const GRANT_KIND_LABELS: Record<GrantKind, { tr: string; en: string }> = {
  grant: { tr: "Hibe", en: "Grant" },
  accelerator: { tr: "Hızlandırıcı", en: "Accelerator" },
  competition: { tr: "Yarışma", en: "Competition" },
  loan: { tr: "Destek kredisi", en: "Loan" },
  "tax-incentive": { tr: "Vergi teşviki", en: "Tax incentive" },
  other: { tr: "Diğer destek", en: "Other support" },
};

function GrantCard({
  program,
  position,
  refNumbers,
}: {
  program: GrantProgram;
  position: number;
  refNumbers: ReadonlyMap<string, number>;
}) {
  const { t } = useLang();
  const kind = GRANT_KIND_LABELS[program.kind];

  return (
    <article className={`${CARD} flex flex-col`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs text-ink-faint">{String(position).padStart(2, "0")}</span>
        <span className="flex flex-wrap gap-1.5">
          <span className="rounded-full bg-tag px-2.5 py-0.5 text-xs font-semibold text-tag-ink">
            {t(kind.tr, kind.en)}
          </span>
          {program.possiblyClosed && (
            <span className={MISSING_CHIP}>
              {t("Kapanmış olabilir", "May be closed")}
            </span>
          )}
        </span>
      </div>
      <h4 className="mt-2 break-words font-display text-xl font-bold leading-snug text-ink">
        {program.name}
      </h4>
      <p className="mt-0.5 text-sm text-ink-faint">{program.provider}</p>

      <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div className="min-w-0">
          <dt className={LABEL}>{t("Tutar", "Amount")}</dt>
          <dd className="mt-1">
            {program.amount ? (
              <span className="break-words font-semibold text-ink">{program.amount}</span>
            ) : (
              <span className={MISSING_CHIP}>{t("Tutar bulunamadı", "Amount not found")}</span>
            )}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className={LABEL}>{t("Son başvuru", "Deadline")}</dt>
          <dd className="mt-1">
            {program.deadline ? (
              <span className="break-words font-semibold text-ink">{program.deadline}</span>
            ) : (
              <span className={MISSING_CHIP}>{t("Tarih bulunamadı", "Deadline not found")}</span>
            )}
          </dd>
        </div>
      </dl>

      <div className="mt-4">
        <p className={LABEL}>{t("Kimler başvurabilir", "Who can apply")}</p>
        <p className="mt-1 text-sm leading-6 text-ink-soft">{program.eligibility}</p>
      </div>
      {program.fit && (
        <div className="mt-3">
          <p className={LABEL}>{t("Bu fikre neden uyuyor", "Why it fits this idea")}</p>
          <p className="mt-1 text-sm leading-6 text-ink-soft">{program.fit}</p>
        </div>
      )}
      {program.possiblyClosed && (
        <p className="mt-3 text-xs leading-5 text-warn">
          {t(
            "Kaynaktaki tarih geçmiş görünüyor. Güncel çağrıyı kontrol et.",
            "The date in the source looks past. Check the current call.",
          )}
        </p>
      )}

      <div className="mt-auto border-t border-line pt-3">
        <p className={LABEL}>{t("Kaynaklar", "Sources")}</p>
        <span className="mt-2 inline-flex flex-wrap gap-1.5">
          {program.sources.map((source) => (
            <SourceRef key={source.url} number={refNumbers.get(source.url) ?? 0} />
          ))}
        </span>
        <SourceQuotes sources={program.sources} refNumbers={refNumbers} />
      </div>
    </article>
  );
}

interface GrantSectionProps {
  /** Absent when the grant agent failed (see `failure`) or was off. */
  grant?: GrantResearchResult;
  failure?: AgentFailure;
  /** Source URL → reference number shared with the source list. */
  refNumbers: ReadonlyMap<string, number>;
  /** Re-runs one agent from its saved search results. */
  onRetryAgent?: (agent: RetryAgent) => Promise<void>;
}

export function GrantSection({ grant, failure, refNumbers, onRetryAgent }: GrantSectionProps) {
  const { t } = useLang();
  if (!grant && !failure) return null;

  return (
    <section aria-labelledby="grants-heading" className="scroll-mt-6">
      <div className="flex flex-wrap items-center gap-3">
        <h3 id="grants-heading" className={HEADING}>
          {t("Hibe ve destek programları", "Grants & support programs")}{" "}
          {grant && (
            <span className="font-mono text-base font-normal text-ink-faint">{grant.programs.length}</span>
          )}
        </h3>
        {grant && (
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[grant.status].className}`}
          >
            {t("Durum", "Status")}:{" "}
            {t(STATUS_STYLES[grant.status].label, STATUS_STYLES[grant.status].labelEn)}
          </span>
        )}
      </div>

      {!grant && failure && (
        <div className="mt-4">
          <AgentFailureNotice
            title={t("Hibe araştırması tamamlanamadı", "Grant research could not be completed")}
            failure={failure}
            detail={t(
              "Rakip ve pazar araştırması sonuçları bundan etkilenmedi.",
              "The competitor and market research results were not affected.",
            )}
            onRetry={failure.retryToken && onRetryAgent ? () => onRetryAgent("grant") : undefined}
          />
        </div>
      )}

      {grant && (
        <div className="mt-4 space-y-4">
          <div>
            <p className="max-w-4xl font-display text-lg leading-8 text-ink">{grant.summary}</p>
            <p className="mt-2 max-w-3xl text-xs leading-5 text-ink-faint">
              {t(
                "Programlar, tutarlar ve tarihler değişebilir. Başvurmadan önce her zaman resmi çağrıyı kontrol et. Tutar ve tarih yalnızca kaynakta yazıyorsa gösterilir; tahmin edilmez.",
                "Programs, amounts and deadlines change. Always check the official call before applying. Amounts and deadlines are only shown when the source states them; they are never estimated.",
              )}
            </p>
          </div>

          {grant.programs.length === 0 ? (
            <p className="rounded-card border-[1.5px] border-dashed border-line-strong p-5 text-sm text-ink-soft">
              {t(
                "Bu fikir için kaynaklı hibe veya destek programı bulunamadı. Program uydurulmadı.",
                "No sourced grant or support program was found for this idea. No program was made up.",
              )}
            </p>
          ) : (
            <div className="grid gap-4 @lg:grid-cols-2">
              {grant.programs.map((program, index) => (
                <GrantCard
                  key={program.name}
                  program={program}
                  position={index + 1}
                  refNumbers={refNumbers}
                />
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
