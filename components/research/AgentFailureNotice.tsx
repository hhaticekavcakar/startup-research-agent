import type { AgentFailure } from "@/lib/research/types";

interface AgentFailureNoticeProps {
  title: string;
  failure: AgentFailure;
  /** What is still available despite the failure. */
  detail?: string;
}

/** Shown in place of one agent's results when only that agent failed. */
export function AgentFailureNotice({ title, failure, detail }: AgentFailureNoticeProps) {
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
    </div>
  );
}
