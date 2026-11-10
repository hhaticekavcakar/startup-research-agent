"use client";

import { useEffect, useRef, useState } from "react";

import { ResearchRequestError, startResearch } from "@/lib/research/client";
import type { CompetitorResearchResult, ResearchRequest } from "@/lib/research/types";
import type { FieldErrors } from "@/lib/research/validation";

import { ResearchForm } from "./ResearchForm";
import { ResearchResults } from "./ResearchResults";
import { EmptyState, ErrorState, LoadingState } from "./ResearchStates";

type ViewState =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "success"; result: CompetitorResearchResult }
  | { kind: "error"; message: string; request: ResearchRequest };

/**
 * Owns the research flow state (idle → loading → success | error) and
 * connects the form to the results panel. Data access goes through
 * `startResearch`, so the backend can change without touching this file.
 */
export function ResearchWorkspace() {
  const [view, setView] = useState<ViewState>({ kind: "idle" });
  const [serverFieldErrors, setServerFieldErrors] = useState<FieldErrors>();
  const abortRef = useRef<AbortController | null>(null);
  const resultsRef = useRef<HTMLElement>(null);

  useEffect(() => () => abortRef.current?.abort(), []);

  async function runResearch(request: ResearchRequest, simulateError = false) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setServerFieldErrors(undefined);
    setView({ kind: "loading" });
    // On small screens the results panel is below the form.
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });

    try {
      const result = await startResearch(request, { simulateError, signal: controller.signal });
      setView({ kind: "success", result });
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof ResearchRequestError && err.fieldErrors) {
        setServerFieldErrors(err.fieldErrors);
      }
      const message =
        err instanceof Error ? err.message : "Bilinmeyen bir hata oluştu.";
      setView({ kind: "error", message, request });
    }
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
            onSubmit={(request, { simulateError }) => runResearch(request, simulateError)}
          />
        </div>
      </section>

      <section ref={resultsRef} aria-labelledby="results-heading" className="scroll-mt-6">
        <h2 id="results-heading" className="mb-4 text-lg font-semibold text-slate-900">
          Rakip araştırması sonuçları
        </h2>
        {view.kind === "idle" && <EmptyState />}
        {view.kind === "loading" && <LoadingState />}
        {view.kind === "error" && (
          <ErrorState message={view.message} onRetry={() => runResearch(view.request)} />
        )}
        {view.kind === "success" && <ResearchResults result={view.result} />}
      </section>
    </div>
  );
}
