"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { useLang } from "@/components/i18n/Language";
import {
  ResearchRequestError,
  retryAgent,
  startResearch,
  type ClientErrorCode,
} from "@/lib/research/client";
import { mergeRetryResult } from "@/lib/research/merge-retry";
import type {
  CompetitorResearchResult,
  ResearchErrorCode,
  ResearchMode,
  ResearchRequest,
  RetryAgent,
  SimulatedAgentError,
} from "@/lib/research/types";
import type { FieldErrors } from "@/lib/research/validation";

import { ResearchForm } from "./ResearchForm";
import { ResearchResults } from "./ResearchResults";
import { ErrorState, LoadingState, type ErrorAction } from "./ResearchStates";

type ViewState =
  | { kind: "idle" }
  | { kind: "loading"; mode: ResearchMode; startedAt: number }
  | { kind: "success"; result: CompetitorResearchResult; mode: ResearchMode }
  | {
      kind: "error";
      message: string;
      code?: ClientErrorCode;
      retryAfterSeconds?: number;
      request: ResearchRequest;
      mode: ResearchMode;
    };

const SETUP_CODES = new Set<ClientErrorCode>(["CONFIG_MISSING_API_KEY", "LIVE_RESEARCH_DISABLED"]);

interface ResearchErrorViewProps {
  message: string;
  code?: ClientErrorCode;
  retryAfterSeconds?: number;
  onRetry: () => void;
  onUseDemo: () => void;
}

/** Picks title, guidance and actions for an error code. */
function ResearchErrorView({
  message,
  code,
  retryAfterSeconds,
  onRetry,
  onUseDemo,
}: ResearchErrorViewProps) {
  const { t } = useLang();
  const retry: ErrorAction = { label: t("Tekrar dene", "Try again"), onClick: onRetry };

  if (code && SETUP_CODES.has(code)) {
    return (
      <ErrorState
        title={t("Gerçek araştırma kullanılamıyor", "Real research is unavailable")}
        message={message}
        hint={
          <>
            <p>
              {t(
                <>
                  Gerçek araştırma için sunucuda API anahtarları tanımlı olmalıdır. Bunun yerine demo
                  verisi <strong>otomatik olarak gösterilmedi</strong>; istersen kurgusal demo
                  sonuçlarını açabilirsin.
                </>,
                <>
                  Real research needs API keys set on the server. Demo data was{" "}
                  <strong>not shown automatically</strong> instead; you can open the fictional demo
                  results if you want.
                </>,
              )}
            </p>
            {process.env.NODE_ENV !== "production" && (
              <p className="mt-3 rounded-ctl border border-warn/40 bg-surface/70 px-3 py-2 font-mono text-xs leading-5 text-ink-soft">
                {t("Geliştirici notu", "Developer note")}: {t("", "set ")}
                <code>.env.local</code> {t("içinde", "with")}{" "}
                <code>RESEARCH_PROVIDER=gemini</code>, <code>GEMINI_API_KEY</code>{" "}
                {t("ve", "and")} <code>TAVILY_API_KEY</code>{" "}
                {t("tanımlayıp sunucuyu yeniden başlatın.", "and restart the server.")}
              </p>
            )}
          </>
        }
        actions={[retry, { label: t("Demo verisiyle göster", "Show with demo data"), variant: "secondary", onClick: onUseDemo }]}
      />
    );
  }

  let hint: ReactNode;
  if ((code === "RATE_LIMITED" || code === "QUOTA_EXCEEDED") && retryAfterSeconds) {
    hint = (
      <p>
        {t(
          `Yaklaşık ${retryAfterSeconds} saniye sonra tekrar deneyebilirsin.`,
          `You can try again in about ${retryAfterSeconds} seconds.`,
        )}
      </p>
    );
  }
  return <ErrorState message={message} hint={hint} actions={[retry]} />;
}

/** Real elapsed seconds while `startedAt` is set. */
function useElapsedSeconds(startedAt: number | null): number {
  const [now, setNow] = useState(() => startedAt ?? 0);
  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedAt]);
  return startedAt === null ? 0 : Math.max(0, Math.floor((now - startedAt) / 1000));
}

/**
 * Owns the research flow state (idle → loading → success | error) and
 * connects the form to the results area below it. Data access goes through
 * `startResearch`, so the backend can change without touching this file.
 * A failed real research is never replaced by demo data automatically.
 */
interface ResearchWorkspaceProps {
  /** Short text shown above the form. */
  intro?: ReactNode;
  /** Shown beside the form on wide screens (e.g. the example report). */
  aside?: ReactNode;
}

export function ResearchWorkspace({ intro, aside }: ResearchWorkspaceProps = {}) {
  const { lang, t } = useLang();
  const [view, setView] = useState<ViewState>({ kind: "idle" });
  const [serverFieldErrors, setServerFieldErrors] = useState<FieldErrors>();
  const abortRef = useRef<AbortController | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const elapsedSeconds = useElapsedSeconds(view.kind === "loading" ? view.startedAt : null);

  useEffect(() => () => abortRef.current?.abort(), []);

  // The results area sits below the form; bring it into view when a run starts.
  const isIdle = view.kind === "idle";
  const runStartedAt = view.kind === "loading" ? view.startedAt : null;
  useEffect(() => {
    if (runStartedAt !== null) {
      resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, [runStartedAt]);

  async function runResearch(
    request: ResearchRequest,
    mode: ResearchMode,
    simulateError = false,
    simulateAgentError?: SimulatedAgentError,
  ) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setServerFieldErrors(undefined);
    setView({ kind: "loading", mode, startedAt: Date.now() });

    try {
      const result = await startResearch(request, {
        mode,
        simulateError,
        simulateAgentError,
        signal: controller.signal,
      });
      setView({ kind: "success", result, mode });
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof ResearchRequestError && err.fieldErrors) {
        setServerFieldErrors(err.fieldErrors);
      }
      setView({
        kind: "error",
        message:
          err instanceof Error
            ? err.message
            : request.language === "en"
              ? "An unknown error occurred."
              : "Bilinmeyen bir hata oluştu.",
        code: err instanceof ResearchRequestError ? err.code : undefined,
        retryAfterSeconds: err instanceof ResearchRequestError ? err.retryAfterSeconds : undefined,
        request,
        mode,
      });
    }
  }

  /**
   * Re-runs ONE failed agent from its saved search results (no new web search).
   * On success only that agent's section changes; on failure its error message
   * (and a fresh retry token, if another try is possible) is updated.
   */
  async function retryFailedAgent(agent: RetryAgent) {
    if (view.kind !== "success") return;
    const { result, mode } = view;
    const token = result.agentErrors?.[agent]?.retryToken;
    if (!token) return;

    const isCurrent = (current: ViewState): current is Extract<ViewState, { kind: "success" }> =>
      current.kind === "success" && current.result.id === result.id;

    try {
      const retried = await retryAgent(agent, token, { mode, language: lang });
      setView((current) =>
        isCurrent(current)
          ? { ...current, result: mergeRetryResult(current.result, retried) }
          : current,
      );
    } catch (err) {
      const known = err instanceof ResearchRequestError ? err : null;
      const code: ResearchErrorCode =
        known?.code && known.code !== "CLIENT_TIMEOUT" && known.code !== "NETWORK_ERROR"
          ? known.code
          : "UPSTREAM_ERROR";
      setView((current) =>
        isCurrent(current)
          ? {
              ...current,
              result: {
                ...current.result,
                agentErrors: {
                  ...current.result.agentErrors,
                  [agent]: {
                    code,
                    message:
                      known?.message ?? (lang === "en" ? "The retry failed." : "Tekrar deneme başarısız oldu."),
                    retryAfterSeconds: known?.retryAfterSeconds,
                    retryToken: known?.retryToken,
                  },
                },
              },
            }
          : current,
      );
    }
  }

  function cancelResearch() {
    abortRef.current?.abort();
    setView({ kind: "idle" });
  }

  /** Back to the idea field; the current result stays until a new run starts. */
  function focusIdeaField() {
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    formRef.current?.querySelector<HTMLTextAreaElement>("#idea")?.focus({ preventScroll: true });
  }

  return (
    <div>
      <div
        id="arastir"
        className={`scroll-mt-6 grid items-start gap-10 ${
          aside ? "lg:grid-cols-[minmax(0,34rem)_minmax(0,1fr)] lg:gap-14" : ""
        }`}
      >
        <div ref={formRef} className="scroll-mt-6 space-y-6">
          {intro}
          <ResearchForm
            isSubmitting={view.kind === "loading"}
            serverFieldErrors={serverFieldErrors}
            onSubmit={(request, { mode, simulateError, simulateAgentError }) =>
              runResearch(request, mode, simulateError, simulateAgentError)
            }
          />
        </div>
        {aside && <div className="min-w-0 lg:pt-2">{aside}</div>}
      </div>

      <section
        ref={resultsRef}
        aria-labelledby={isIdle ? undefined : "results-heading"}
        className={`scroll-mt-6 ${isIdle ? "" : "mt-14 sm:mt-16"}`}
      >
        {!isIdle && (
          <div className="mb-6 border-t-2 border-line-strong pt-4">
            <p className="font-mono text-xs tracking-wider text-ink-faint">{t("SONUÇ", "RESULT")}</p>
            <h2
              id="results-heading"
              className="mt-1 font-display text-4xl font-black tracking-tight text-ink sm:text-5xl"
            >
              {t("Rakip araştırması", "Competitor research")}
            </h2>
          </div>
        )}
        {view.kind === "loading" && (
          <LoadingState
            mode={view.mode}
            elapsedSeconds={elapsedSeconds}
            onCancel={cancelResearch}
          />
        )}
        {view.kind === "error" && (
          <ResearchErrorView
            message={view.message}
            code={view.code}
            retryAfterSeconds={view.retryAfterSeconds}
            onRetry={() => runResearch(view.request, view.mode)}
            onUseDemo={() => runResearch(view.request, "demo")}
          />
        )}
        {view.kind === "success" && (
          <ResearchResults
            result={view.result}
            onNewResearch={focusIdeaField}
            onRetryAgent={retryFailedAgent}
          />
        )}
      </section>
    </div>
  );
}
