"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";

import { ANALYSIS_TYPES, RESEARCH_MODES, TARGET_MARKETS } from "@/lib/research/options";
import type {
  AnalysisType,
  ResearchMode,
  ResearchRequest,
  SimulatedAgentError,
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

/** Starting points for first-time users; clicking one fills the idea field. */
const EXAMPLE_IDEAS: { label: string; idea: string }[] = [
  {
    label: "Bitki hastalığı tespiti",
    idea: "Yapay zekâ kullanarak bitki hastalıklarını fotoğraftan tespit eden ve bakım önerileri veren bir mobil uygulama geliştirmek istiyorum.",
  },
  {
    label: "Ön muhasebe asistanı",
    idea: "Küçük işletmelerin fatura ve giderlerini otomatik sınıflandıran, yapay zekâ destekli bir ön muhasebe asistanı geliştirmek istiyorum.",
  },
  {
    label: "İkinci el ders kitabı",
    idea: "Üniversite öğrencilerinin ikinci el ders kitaplarını kampüs içinde alıp satabildiği bir pazaryeri uygulaması kurmak istiyorum.",
  },
];

interface SegmentOption<T extends string> {
  value: T;
  label: string;
  /** Shown under the group while this option is selected. */
  description?: string;
  /** Unavailable options stay visible but cannot be selected. */
  unavailable?: boolean;
}

interface SegmentedProps<T extends string> {
  legend: string;
  name: string;
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  error?: string;
}

/** Radio group drawn as a compact segmented control. Labels may wrap or grow. */
function Segmented<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
  disabled,
  error,
}: SegmentedProps<T>) {
  const selected = options.find((option) => option.value === value);
  const unavailable = options.filter((option) => option.unavailable);

  return (
    <fieldset className="min-w-0">
      <legend className="text-xs font-semibold text-ink">{legend}</legend>
      <div className="mt-2 flex flex-wrap gap-1 rounded-ctl border border-line bg-surface-2 p-1">
        {options.map((option) => {
          const isSelected = option.value === value;
          return (
            <label
              key={option.value}
              className={`flex min-w-fit flex-1 items-center justify-center gap-1.5 rounded-ctl px-3 py-1.5 text-center text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand ${
                option.unavailable
                  ? "cursor-not-allowed text-ink-faint"
                  : isSelected
                    ? "cursor-pointer bg-chip font-semibold text-chip-ink"
                    : "cursor-pointer text-ink-soft hover:bg-surface hover:text-ink"
              } ${disabled && !option.unavailable ? "pointer-events-none opacity-60" : ""}`}
            >
              <input
                type="radio"
                name={name}
                value={option.value}
                checked={isSelected}
                onChange={() => onChange(option.value)}
                disabled={disabled || option.unavailable}
                className="sr-only"
              />
              {option.label}
              {option.unavailable && (
                <span className="rounded-full bg-tag px-1.5 py-px text-[10px] font-semibold text-tag-ink">
                  Yakında
                </span>
              )}
            </label>
          );
        })}
      </div>
      {error ? (
        <p className="mt-2 text-xs font-medium text-warn">{error}</p>
      ) : (
        <p className="mt-2 text-xs leading-5 text-ink-faint">
          {selected?.description}
          {unavailable.map((option) => (
            <span key={option.value} className="block">
              {option.label} (yakında): {option.description}
            </span>
          ))}
        </p>
      )}
    </fieldset>
  );
}

const noopSubscribe = () => () => {};

/** False in server HTML and until React has attached the form handlers. */
function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

interface ResearchFormProps {
  isSubmitting: boolean;
  /** Validation errors returned by the server, if any. */
  serverFieldErrors?: FieldErrors;
  onSubmit: (
    request: ResearchRequest,
    options: {
      mode: ResearchMode;
      simulateError: boolean;
      simulateAgentError?: SimulatedAgentError;
    },
  ) => void;
}

export function ResearchForm({ isSubmitting, serverFieldErrors, onSubmit }: ResearchFormProps) {
  const [idea, setIdea] = useState("");
  const [targetMarket, setTargetMarket] = useState<TargetMarket>("turkiye");
  const [analysisType, setAnalysisType] = useState<AnalysisType>("quick");
  const [mode, setMode] = useState<ResearchMode>("live");
  const [simulateError, setSimulateError] = useState(false);
  const [simulateAgentError, setSimulateAgentError] = useState<SimulatedAgentError | "">("");
  const [clientErrors, setClientErrors] = useState<FieldErrors>({});
  // Before hydration a click would make the browser submit the form natively
  // and put the idea text into the URL. Keep the button off until handlers exist.
  const hydrated = useHydrated();

  const errors = { ...serverFieldErrors, ...clientErrors };
  const ideaLength = idea.trim().length;

  function updateIdea(value: string) {
    setIdea(value);
    if (clientErrors.idea) setClientErrors((prev) => ({ ...prev, idea: undefined }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { data, fieldErrors } = validateResearchRequest({ idea, targetMarket, analysisType });
    setClientErrors(fieldErrors);
    if (data) {
      onSubmit(data, {
        mode,
        simulateError,
        simulateAgentError: simulateAgentError || undefined,
      });
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-labelledby="form-heading"
      className="@container overflow-hidden rounded-card border-[1.5px] border-line-strong bg-surface shadow-hard-lg"
    >
      {/* Startup idea — the main input */}
      <div className="p-5 sm:p-6">
        <label
          id="form-heading"
          htmlFor="idea"
          className="block font-display text-2xl font-bold tracking-tight text-ink"
        >
          Girişim fikrin
        </label>
        <p className="mt-1 text-sm text-ink-soft">
          Ürününü, hedef kullanıcılarını ve çözdüğü problemi kısaca anlat.
        </p>
        <textarea
          id="idea"
          name="idea"
          rows={5}
          value={idea}
          maxLength={IDEA_MAX_LENGTH}
          onChange={(e) => updateIdea(e.target.value)}
          placeholder={IDEA_PLACEHOLDER}
          aria-invalid={Boolean(errors.idea)}
          aria-describedby="idea-help"
          disabled={isSubmitting}
          className={`mt-4 block w-full resize-y rounded-ctl border bg-surface-2 px-4 py-3.5 text-base leading-7 text-ink outline-none transition-colors placeholder:text-ink-faint focus:ring-4 disabled:cursor-not-allowed disabled:opacity-70 ${
            errors.idea
              ? "border-warn focus:ring-warn-soft"
              : "border-line-strong focus:border-brand focus:ring-brand-soft"
          }`}
        />
        <div id="idea-help" className="mt-2 flex items-start justify-between gap-4 text-xs">
          <span className={errors.idea ? "font-medium text-warn" : "text-ink-faint"}>
            {errors.idea ?? `En az ${IDEA_MIN_LENGTH} karakter.`}
          </span>
          <span className="shrink-0 font-mono tabular-nums text-ink-faint">
            {ideaLength}/{IDEA_MAX_LENGTH}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-faint">Örnekle dene:</span>
          {EXAMPLE_IDEAS.map((example) => (
            <button
              key={example.label}
              type="button"
              onClick={() => updateIdea(example.idea)}
              disabled={isSubmitting}
              className="rounded-full border border-line-strong bg-surface px-3 py-1 text-xs font-medium text-ink-soft transition-colors hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-60"
            >
              {example.label}
            </button>
          ))}
        </div>
      </div>

      {/* Research options. One column in narrow containers, three in wide ones. */}
      <div className="grid gap-5 border-t border-line p-5 sm:px-6 @3xl:grid-cols-3">
        <Segmented
          legend="Hedef pazar"
          name="targetMarket"
          value={targetMarket}
          onChange={setTargetMarket}
          disabled={isSubmitting}
          error={errors.targetMarket}
          options={TARGET_MARKETS.map((market) => ({
            value: market.value,
            label: market.label,
            description: "Rakipler bu pazara göre aranır.",
          }))}
        />
        <Segmented
          legend="Analiz türü"
          name="analysisType"
          value={analysisType}
          onChange={setAnalysisType}
          disabled={isSubmitting}
          error={errors.analysisType}
          options={ANALYSIS_TYPES.map((option) => ({
            value: option.value,
            label: option.label,
            description: option.description,
            unavailable: !option.available,
          }))}
        />
        {/* Real research vs. clearly labeled demo data */}
        <Segmented
          legend="Veri kaynağı"
          name="mode"
          value={mode}
          onChange={setMode}
          disabled={isSubmitting}
          options={RESEARCH_MODES}
        />
      </div>

      {/* Submit */}
      <div className="flex flex-col gap-3 border-t border-line bg-surface-2 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="text-xs text-ink-faint">
          {/* Demo-only control (development builds) */}
          {process.env.NODE_ENV !== "production" ? (
            <div className="space-y-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={simulateError}
                  onChange={(e) => setSimulateError(e.target.checked)}
                  disabled={isSubmitting}
                  className="h-3.5 w-3.5 rounded accent-[var(--c-brand)]"
                />
                Geliştirici: hata durumunu simüle et
              </label>
              <label className="flex items-center gap-2">
                <span className="shrink-0">Geliştirici: yalnızca bir ajanı başarısız say</span>
                <select
                  value={simulateAgentError}
                  onChange={(e) => setSimulateAgentError(e.target.value as SimulatedAgentError | "")}
                  disabled={isSubmitting}
                  className="min-w-0 rounded-ctl border border-line-strong bg-surface px-2 py-1 text-xs text-ink"
                >
                  <option value="">Hiçbiri</option>
                  <option value="market">Pazar ajanı</option>
                  <option value="competitor">Rakip ajanı</option>
                </select>
              </label>
            </div>
          ) : (
            <span>Sonuçlar bu sayfada, formun altında görünür.</span>
          )}
        </div>
        <button
          type="submit"
          disabled={isSubmitting || !hydrated}
          className="flex w-full items-center justify-center gap-2 rounded-ctl border border-line-strong bg-brand px-6 py-3 text-sm font-bold text-brand-ink shadow-hard-sm transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0 sm:w-auto"
        >
          {isSubmitting ? (
            <>
              <span
                aria-hidden
                className="h-4 w-4 animate-spin rounded-full border-2 border-brand-ink/40 border-t-brand-ink"
              />
              Araştırılıyor…
            </>
          ) : (
            <>
              Araştırmayı başlat
              <span aria-hidden>↗</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
