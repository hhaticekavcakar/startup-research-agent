import { useState } from "react";

import { useLang } from "@/components/i18n/Language";
import type { AgentFailure } from "@/lib/research/types";

interface AgentFailureNoticeProps {
  title: string;
  failure: AgentFailure;
  /** What is still available despite the failure. */
  detail?: string;
  /**
   * Re-runs only this agent from its saved search results (no new web search,
   * no search credits). Omitted when a retry is not possible.
   */
  onRetry?: () => Promise<void>;
}

/** Shown in place of one agent's results when only that agent failed. */
export function AgentFailureNotice({ title, failure, detail, onRetry }: AgentFailureNoticeProps) {
  const { t } = useLang();
  const [pending, setPending] = useState(false);

  async function retry() {
    if (!onRetry) return;
    setPending(true);
    try {
      await onRetry();
    } finally {
      setPending(false);
    }
  }

  return (
    <div
      role="alert"
      className="rounded-card border-[1.5px] border-warn bg-warn-soft p-5 shadow-hard-sm"
    >
      <p className="font-mono text-xs font-medium text-warn">{t("HATA", "ERROR")}</p>
      <p className="mt-2 font-display text-xl font-bold text-ink">{title}</p>
      <p className="mt-2 text-sm leading-6 text-ink">{failure.message}</p>
      {failure.retryAfterSeconds ? (
        <p className="mt-1 text-sm text-ink-soft">
          {t(
            `Yaklaşık ${failure.retryAfterSeconds} saniye sonra tekrar deneyebilirsin.`,
            `You can try again in about ${failure.retryAfterSeconds} seconds.`,
          )}
        </p>
      ) : null}
      {detail && <p className="mt-2 text-sm text-ink-soft">{detail}</p>}
      {onRetry && (
        <div className="mt-4">
          <button
            type="button"
            onClick={retry}
            disabled={pending}
            className="rounded-ctl border-[1.5px] border-line-strong bg-surface px-4 py-2 text-sm font-semibold text-ink shadow-hard-sm transition hover:bg-brand-soft disabled:cursor-wait disabled:opacity-60"
          >
            {pending ? t("Yeniden deneniyor…", "Retrying…") : t("Tekrar dene", "Try again")}
          </button>
          <p className="mt-2 text-xs text-ink-faint">
            {t(
              "Arama sonuçları korundu; yalnızca yapay zekâ adımı yeniden çalışır, arama kredisi harcanmaz.",
              "The search results were kept; only the AI step runs again, so no search credits are used.",
            )}
          </p>
        </div>
      )}
    </div>
  );
}
