"use client";

import { useState, type FormEvent } from "react";

import { ANALYSIS_TYPES, RESEARCH_MODES, TARGET_MARKETS } from "@/lib/research/options";
import type {
  AnalysisType,
  ResearchMode,
  ResearchRequest,
  TargetMarket,
} from "@/lib/research/types";
import {
  IDEA_MAX_LENGTH,
  IDEA_MIN_LENGTH,
  validateResearchRequest,
  type FieldErrors,
} from "@/lib/research/validation";

const IDEA_PLACEHOLDER =
  "Örn: Yapay zekâ kullanarak bitki hastalıklarını tespit eden bir mobil uygulama geliştirmek istiyorum.";

interface ResearchFormProps {
  isSubmitting: boolean;
  /** Validation errors returned by the server, if any. */
  serverFieldErrors?: FieldErrors;
  onSubmit: (
    request: ResearchRequest,
    options: { mode: ResearchMode; simulateError: boolean },
  ) => void;
}

export function ResearchForm({ isSubmitting, serverFieldErrors, onSubmit }: ResearchFormProps) {
  const [idea, setIdea] = useState("");
  const [targetMarket, setTargetMarket] = useState<TargetMarket>("turkiye");
  const [analysisType, setAnalysisType] = useState<AnalysisType>("quick");
  const [mode, setMode] = useState<ResearchMode>("live");
  const [simulateError, setSimulateError] = useState(false);
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});

  const errors = { ...serverFieldErrors, ...clientErrors };
  const ideaLength = idea.trim().length;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { data, fieldErrors } = validateResearchRequest({ idea, targetMarket, analysisType });
    setClientErrors(fieldErrors);
    if (data) onSubmit(data, { mode, simulateError });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      {/* Startup idea */}
      <div>
        <label htmlFor="idea" className="block text-sm font-semibold text-slate-900">
          Girişim fikri
        </label>
        <p className="mt-1 text-sm text-slate-500">
          Ürününüzü, hedef kullanıcılarınızı ve çözdüğü problemi kısaca anlatın.
        </p>
        <textarea
          id="idea"
          name="idea"
          rows={7}
          value={idea}
          maxLength={IDEA_MAX_LENGTH}
          onChange={(e) => {
            setIdea(e.target.value);
            if (clientErrors.idea) setClientErrors((prev) => ({ ...prev, idea: undefined }));
          }}
          placeholder={IDEA_PLACEHOLDER}
          aria-invalid={Boolean(errors.idea)}
          aria-describedby="idea-help"
          disabled={isSubmitting}
          className={`mt-3 block w-full resize-y rounded-lg border bg-white px-4 py-3 text-sm leading-6 text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:ring-2 disabled:cursor-not-allowed disabled:bg-slate-50 ${
            errors.idea
              ? "border-red-400 focus:border-red-500 focus:ring-red-100"
              : "border-slate-300 focus:border-indigo-500 focus:ring-indigo-100"
          }`}
        />
        <div id="idea-help" className="mt-2 flex items-start justify-between gap-4 text-xs">
          <span className={errors.idea ? "font-medium text-red-600" : "text-slate-500"}>
            {errors.idea ?? `En az ${IDEA_MIN_LENGTH} karakter.`}
          </span>
          <span className="shrink-0 tabular-nums text-slate-400">
            {ideaLength}/{IDEA_MAX_LENGTH}
          </span>
        </div>
      </div>

      {/* Target market */}
      <fieldset>
        <legend className="text-sm font-semibold text-slate-900">Hedef pazar</legend>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {TARGET_MARKETS.map((market) => {
            const selected = market.value === targetMarket;
            return (
              <label
                key={market.value}
                className={`flex cursor-pointer items-center justify-center rounded-lg border px-3 py-2.5 text-sm font-medium transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-200 ${
                  selected
                    ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                    : "border-slate-300 bg-white text-slate-700 hover:border-slate-400"
                } ${isSubmitting ? "pointer-events-none opacity-60" : ""}`}
              >
                <input
                  type="radio"
                  name="targetMarket"
                  value={market.value}
                  checked={selected}
                  onChange={() => setTargetMarket(market.value)}
                  disabled={isSubmitting}
                  className="sr-only"
                />
                {market.label}
              </label>
            );
          })}
        </div>
        {errors.targetMarket && (
          <p className="mt-2 text-xs font-medium text-red-600">{errors.targetMarket}</p>
        )}
      </fieldset>

      {/* Analysis type */}
      <fieldset>
        <legend className="text-sm font-semibold text-slate-900">Analiz türü</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {ANALYSIS_TYPES.map((option) => {
            const selected = option.value === analysisType;
            const disabled = !option.available || isSubmitting;
            return (
              <label
                key={option.value}
                className={`relative flex flex-col rounded-lg border p-4 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-200 ${
                  !option.available
                    ? "cursor-not-allowed border-dashed border-slate-300 bg-slate-50"
                    : selected
                      ? "cursor-pointer border-indigo-600 bg-indigo-50"
                      : "cursor-pointer border-slate-300 bg-white hover:border-slate-400"
                }`}
              >
                <input
                  type="radio"
                  name="analysisType"
                  value={option.value}
                  checked={selected}
                  onChange={() => setAnalysisType(option.value)}
                  disabled={disabled}
                  className="sr-only"
                />
                <span className="flex items-center justify-between gap-2">
                  <span
                    className={`text-sm font-semibold ${
                      option.available ? "text-slate-900" : "text-slate-500"
                    }`}
                  >
                    {option.label}
                  </span>
                  {option.available ? (
                    <span
                      aria-hidden
                      className={`h-4 w-4 rounded-full border-2 ${
                        selected ? "border-indigo-600 bg-indigo-600 ring-2 ring-inset ring-white" : "border-slate-300"
                      }`}
                    />
                  ) : (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800">
                      Yakında
                    </span>
                  )}
                </span>
                <span
                  className={`mt-1.5 text-xs leading-5 ${
                    option.available ? "text-slate-600" : "text-slate-400"
                  }`}
                >
                  {option.description}
                </span>
              </label>
            );
          })}
        </div>
        {errors.analysisType && (
          <p className="mt-2 text-xs font-medium text-red-600">{errors.analysisType}</p>
        )}
      </fieldset>

      {/* Research mode: real research vs. clearly labeled demo data */}
      <fieldset>
        <legend className="text-sm font-semibold text-slate-900">Veri kaynağı</legend>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {RESEARCH_MODES.map((option) => {
            const selected = option.value === mode;
            return (
              <label
                key={option.value}
                className={`flex cursor-pointer flex-col rounded-lg border p-4 transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-200 ${
                  selected
                    ? "border-indigo-600 bg-indigo-50"
                    : "border-slate-300 bg-white hover:border-slate-400"
                } ${isSubmitting ? "pointer-events-none opacity-60" : ""}`}
              >
                <input
                  type="radio"
                  name="mode"
                  value={option.value}
                  checked={selected}
                  onChange={() => setMode(option.value)}
                  disabled={isSubmitting}
                  className="sr-only"
                />
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-slate-900">{option.label}</span>
                  <span
                    aria-hidden
                    className={`h-4 w-4 rounded-full border-2 ${
                      selected
                        ? "border-indigo-600 bg-indigo-600 ring-2 ring-inset ring-white"
                        : "border-slate-300"
                    }`}
                  />
                </span>
                <span className="mt-1.5 text-xs leading-5 text-slate-600">{option.description}</span>
              </label>
            );
          })}
        </div>
      </fieldset>

      {/* Demo-only controls (development builds) */}
      {process.env.NODE_ENV !== "production" && (
        <label className="flex items-center gap-2 text-xs text-slate-500">
          <input
            type="checkbox"
            checked={simulateError}
            onChange={(e) => setSimulateError(e.target.checked)}
            disabled={isSubmitting}
            className="h-3.5 w-3.5 rounded border-slate-300 accent-indigo-600"
          />
          Demo: Hata durumunu simüle et
        </label>
      )}

      <button
        type="submit"
        disabled={isSubmitting}
        className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-indigo-400"
      >
        {isSubmitting && (
          <span
            aria-hidden
            className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
          />
        )}
        {isSubmitting ? "Araştırılıyor…" : "Araştırmayı Başlat"}
      </button>
    </form>
  );
}
