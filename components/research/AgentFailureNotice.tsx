import { useState } from "react";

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
      <p className="font-mono text-xs font-medium text-warn">HATA</p>
      <p className="mt-2 font-display text-xl font-bold text-ink">{title}</p>
      <p className="mt-2 text-sm leading-6 text-ink">{failure.message}</p>
      {failure.retryAfterSeconds ? (
        <p className="mt-1 text-sm text-ink-soft">
          Yaklaşık {failure.retryAfterSeconds} saniye sonra tekrar deneyebilirsin.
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
            {pending ? "Yeniden deneniyor…" : "Tekrar dene"}
          </button>
          <p className="mt-2 text-xs text-ink-faint">
            Arama sonuçları korundu; yalnızca yapay zekâ adımı yeniden çalışır, arama kredisi
            harcanmaz.
          </p>
        </div>
      )}
    </div>
  );
}
