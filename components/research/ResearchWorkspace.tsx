"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { ResearchRequestError, startResearch, type ClientErrorCode } from "@/lib/research/client";
import type {
  CompetitorResearchResult,
  ResearchMode,
  ResearchRequest,
} from "@/lib/research/types";
import type { FieldErrors } from "@/lib/research/validation";

import { ResearchForm } from "./ResearchForm";
import { ResearchResults } from "./ResearchResults";
import { EmptyState, ErrorState, LoadingState, type ErrorAction } from "./ResearchStates";

type ViewState =
  | { kind: "idle" }
  | { kind: "loading"; mode: ResearchMode; startedAt: number }
  | { kind: "success"; result: CompetitorResearchResult }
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
  const retry: ErrorAction = { label: "Tekrar dene", onClick: onRetry };

  if (code && SETUP_CODES.has(code)) {
    return (
      <ErrorState
        title="Gerçek araştırma kullanılamıyor"
        message={message}
        hint={
          <>
            <p>
              Gerçek araştırma için sunucuda API anahtarları tanımlı olmalıdır. Bunun yerine demo
              verisi <strong>otomatik olarak gösterilmedi</strong>; isterseniz kurgusal demo
              sonuçlarını açabilirsiniz.
            </p>
            {process.env.NODE_ENV !== "production" && (
              <p className="mt-2 rounded-md bg-white/70 px-3 py-2 font-mono text-xs text-slate-700">
                Geliştirici notu: <code>.env.local</code> içinde{" "}
                <code>RESEARCH_PROVIDER=gemini</code>, <code>GEMINI_API_KEY</code> ve{" "}
                <code>TAVILY_API_KEY</code> tanımlayıp sunucuyu yeniden başlatın.
              </p>
            )}
          </>
        }
        actions={[{ label: "Demo verisiyle göster", variant: "secondary", onClick: onUseDemo }, retry]}
      />
    );
  }

  let hint: ReactNode;
  if ((code === "RATE_LIMITED" || code === "QUOTA_EXCEEDED") && retryAfterSeconds) {
    hint = <p>Yaklaşık {retryAfterSeconds} saniye sonra tekrar deneyebilirsiniz.</p>;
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
 * connects the form to the results panel. Data access goes through
 * `startResearch`, so the backend can change without touching this file.
 * A failed real research is never replaced by demo data automatically.
 */
export function ResearchWorkspace() {
  const [view, setView] = useState<ViewState>({ kind: "idle" });
  const [serverFieldErrors, setServerFieldErrors] = useState<FieldErrors>();
  const abortRef = useRef<AbortController | null>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const elapsedSeconds = useElapsedSeconds(view.kind === "loading" ? view.startedAt : null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function runResearch(request: ResearchRequest, mode: ResearchMode, simulateError = false) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setServerFieldErrors(undefined);
    setView({ kind: "loading", mode, startedAt: Date.now() });
    // On small screens the results panel is below the form.
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

    try {
      const result = await startResearch(request, {
        mode,
        simulateError,
        signal: controller.signal,
      });
      setView({ kind: "success", result });
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof ResearchRequestError && err.fieldErrors) {
        setServerFieldErrors(err.fieldErrors);
      }
      setView({
        kind: "error",
        message: err instanceof Error ? err.message : "Bilinmeyen bir hata oluştu.",
        code: err instanceof ResearchRequestError ? err.code : undefined,
        retryAfterSeconds: err instanceof ResearchRequestError ? err.retryAfterSeconds : undefined,
        request,
        mode,
      });
    }
  }

  function cancelResearch() {
    abortRef.current?.abort();
    setView({ kind: "idle" });
  }

  const isLoading = view.kind === "loading";

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,420px)_minmax(0,1fr)] lg:items-start">
      <section
        aria-labelledby="form-heading"
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:sticky lg:top-8"
      >
        <h2 id="form-heading" className="text-lg font-semibold text-slate-900">
          Araştırma ayarları
        </h2>
        <p className="mt-1 text-sm text-slate-500">Fikrinizi girin ve analiz türünü seçin.</p>
        <div className="mt-6">
          <ResearchForm
            isSubmitting={isLoading}
            serverFieldErrors={serverFieldErrors}
            onSubmit={(request, { mode, simulateError }) =>
              runResearch(request, mode, simulateError)
            }
          />
        </div>
      </section>

      <section ref={resultsRef} aria-labelledby="results-heading" className="scroll-mt-6">
        <h2 id="results-heading" className="mb-4 text-lg font-semibold text-slate-900">
          Rakip araştırması sonuçları
        </h2>
        {view.kind === "idle" && <EmptyState />}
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
        {view.kind === "success" && <ResearchResults result={view.result} />}
      </section>
    </div>
  );
}
