"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { useAuth } from "@/components/auth/useAuth";
import { useLang } from "@/components/i18n/Language";
import { getPendingRequest } from "@/lib/auth/pending-request";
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
import { ROUTES } from "@/lib/site";
import { useHydrated } from "@/lib/use-hydrated";

import { IdeaHelper } from "./IdeaHelper";

const IDEA_PLACEHOLDER = {
  tr: "Örn: Yapay zekâ kullanarak bitki hastalıklarını tespit eden bir mobil uygulama geliştirmek istiyorum.",
  en: "E.g. I want to build a mobile app that uses AI to detect plant diseases.",
};

/** Starting points for first-time users; clicking one fills the idea field. */
const EXAMPLE_IDEAS: {
  label: { tr: string; en: string };
  idea: { tr: string; en: string };
}[] = [
  {
    label: { tr: "Bitki hastalığı tespiti", en: "Plant disease detection" },
    idea: {
      tr: "Yapay zekâ kullanarak bitki hastalıklarını fotoğraftan tespit eden ve bakım önerileri veren bir mobil uygulama geliştirmek istiyorum.",
      en: "I want to build a mobile app that uses AI to detect plant diseases from photos and gives care recommendations.",
    },
  },
  {
    label: { tr: "Ön muhasebe asistanı", en: "Bookkeeping assistant" },
    idea: {
      tr: "Küçük işletmelerin fatura ve giderlerini otomatik sınıflandıran, yapay zekâ destekli bir ön muhasebe asistanı geliştirmek istiyorum.",
      en: "I want to build an AI-powered bookkeeping assistant that automatically categorizes small businesses' invoices and expenses.",
    },
  },
  {
    label: { tr: "İkinci el ders kitabı", en: "Second-hand textbooks" },
    idea: {
      tr: "Üniversite öğrencilerinin ikinci el ders kitaplarını kampüs içinde alıp satabildiği bir pazaryeri uygulaması kurmak istiyorum.",
      en: "I want to build a marketplace app where university students can buy and sell second-hand textbooks on campus.",
    },
  },
];

/** The idea of the sample report (same text as SAMPLE_IDEA in lib/research/mock-data.ts). */
const SAMPLE_IDEA_OPTION = EXAMPLE_IDEAS[2];

interface SegmentOption<T extends string> {
  value: T;
  label: string;
  /** Shown under the group while this option is selected. */
  description?: string;
  /** Unavailable options stay visible but cannot be selected. */
  unavailable?: boolean;
}

/** Label of the "coming soon" badge and note, in the interface language. */
interface SegmentedText {
  soon: string;
}

interface SegmentedProps<T extends string> {
  legend: string;
  name: string;
  value: T;
  options: SegmentOption<T>[];
  onChange: (value: T) => void;
  disabled?: boolean;
  error?: string;
  text: SegmentedText;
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
  text,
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
                  {text.soon}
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
              {option.label} ({text.soon.toLocaleLowerCase()}): {option.description}
            </span>
          ))}
        </p>
      )}
    </fieldset>
  );
}

interface ResearchFormProps {
  /** On the landing page signed-out visitors see a short sign-in hint next to the button. */
  onLanding?: boolean;
  isSubmitting: boolean;
  /** Validation errors returned by the server, if any. */
  serverFieldErrors?: FieldErrors;
  onSubmit: (
    request: ResearchRequest,
    options: {
      mode: ResearchMode;
      simulateError: boolean;
      simulateAgentError?: SimulatedAgentError;
      /** The "save to my account" switch (developers are always saved by the server). */
      saveToHistory: boolean;
    },
  ) => void;
}

/**
 * "Save to my account" switch with an info box that opens on hover (desktop)
 * and on tap (phones have no hover). Off by default: then the idea and the
 * result are not stored on our servers, only in this browser.
 */
function SaveToHistorySwitch({
  checked,
  onChange,
  developer,
  disabled,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  developer: boolean;
  disabled: boolean;
}) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const on = developer || checked;
  return (
    <div className="border-t border-line px-5 py-4 sm:px-6">
      <label className="flex items-center gap-3 text-sm font-semibold text-ink">
        <input
          type="checkbox"
          role="switch"
          checked={on}
          disabled={disabled || developer}
          onChange={(e) => onChange(e.target.checked)}
          className="h-4 w-4 rounded accent-[var(--c-brand)]"
        />
        {t("Geçmişime / hesabıma kaydet", "Save to my account history")}
        {developer && (
          <span className="rounded-full bg-tag px-2 py-0.5 text-[11px] font-semibold text-tag-ink">
            {t("Geliştirici: her zaman kaydedilir", "Developer: always saved")}
          </span>
        )}
      </label>
      <div className="group mt-2">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className="w-full rounded-ctl border border-line bg-surface-2 px-3 py-2 text-left text-xs leading-5 text-ink-soft"
        >
          {on
            ? t(
                "Bu araştırma hesabına kaydedilir. Kaydedilmesini istemiyorsan kutuyu kapat; sonra da geçmişinden silebilirsin.",
                "This research is saved to your account. Turn the switch off if you don't want that; you can also delete it from your history later.",
              )
            : t(
                "🔒 Fikrin sunucularımızda saklanmıyor. Sonuçları kaybetmemek için PDF olarak indirebilirsin.",
                "🔒 Your idea is not stored on our servers. Download the results as a PDF so you don't lose them.",
              )}
          {!on && (
            <span className={`mt-1 block text-ink-faint ${open ? "" : "hidden group-hover:block"}`}>
              {t(
                "Bu araştırma yalnızca bu tarayıcıda tutulur; tarayıcı verileri silinince kaybolabilir. Sonuçlar, araştırma için Google Gemini ve Tavily'ye gönderilerek üretilir.",
                "This research is kept only in this browser and may be lost if browser data is cleared. Results are produced by sending the request to Google Gemini and Tavily for research.",
              )}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

/** Developer-only controls (demo/real switch, simulated errors) stay out of production. */
const SHOW_DEV_CONTROLS = process.env.NODE_ENV !== "production";

export function ResearchForm({ onLanding = false, isSubmitting, serverFieldErrors, onSubmit }: ResearchFormProps) {
  const { lang, t } = useLang();
  const text: SegmentedText = { soon: t("Yakında", "Soon") };
  const auth = useAuth();
  // After signing in: the idea typed before (see lib/auth/pending-request.ts).
  const [idea, setIdea] = useState(() => getPendingRequest()?.idea ?? "");
  const [targetMarket, setTargetMarket] = useState<TargetMarket>(
    () => getPendingRequest()?.targetMarket ?? "turkiye",
  );
  const [analysisType, setAnalysisType] = useState<AnalysisType>("quick");
  const [mode, setMode] = useState<ResearchMode>("live");
  const [simulateError, setSimulateError] = useState(false);
  const [simulateAgentError, setSimulateAgentError] = useState<SimulatedAgentError | "">("");
  // Signed-in users keep their research by default; they can turn it off per research.
  const [saveToHistory, setSaveToHistory] = useState(true);
  const developer = auth.status === "signed-in" && auth.developer === true;
  const quota = auth.status === "signed-in" ? auth.quota : null;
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
    // The quiet "see a sample report" button submits with the demo mode.
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const chosenMode = (submitter?.dataset.mode as ResearchMode | undefined) ?? mode;
    const { data, fieldErrors } = validateResearchRequest({
      // The sample report has its own idea: it opens even with an empty box.
      idea: chosenMode === "demo" ? t(SAMPLE_IDEA_OPTION.idea.tr, SAMPLE_IDEA_OPTION.idea.en) : idea,
      targetMarket,
      analysisType,
      language: lang,
    });
    setClientErrors(fieldErrors);
    if (data) {
      onSubmit(data, {
        mode: chosenMode,
        simulateError,
        simulateAgentError: simulateAgentError || undefined,
        saveToHistory: developer || saveToHistory,
      });
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      aria-labelledby="form-heading"
      className="group/form @container overflow-clip rounded-card border-[1.5px] border-line-strong bg-surface shadow-hard-lg"
    >
      {/* Startup idea — the main input */}
      <div className="p-5 sm:p-6">
        <label
          id="form-heading"
          htmlFor="idea"
          className="block font-display text-2xl font-bold tracking-tight text-ink"
        >
          {t("Girişim fikrin", "Your startup idea")}
        </label>
        <p className="mt-1 text-sm text-ink-soft">
          {t(
            "Ürününü, hedef kullanıcılarını ve çözdüğü problemi kısaca anlat.",
            "Briefly describe your product, its target users and the problem it solves.",
          )}
        </p>
        <textarea
          data-clarity-mask="true"
          id="idea"
          name="idea"
          rows={5}
          value={idea}
          maxLength={IDEA_MAX_LENGTH}
          onChange={(e) => updateIdea(e.target.value)}
          placeholder={t(IDEA_PLACEHOLDER.tr, IDEA_PLACEHOLDER.en)}
          aria-invalid={Boolean(errors.idea)}
          aria-describedby="idea-help"
          disabled={isSubmitting}
          className={`mt-3 block h-32 w-full resize-y rounded-ctl border bg-surface-2 px-4 py-3 text-base leading-7 text-ink outline-none sm:h-auto transition-colors placeholder:text-ink-faint focus:ring-4 disabled:cursor-not-allowed disabled:opacity-70 ${
            errors.idea
              ? "border-warn focus:ring-warn-soft"
              : "border-line-strong focus:border-brand focus:ring-brand-soft"
          }`}
        />
        <div id="idea-help" className="mt-2 flex items-start justify-between gap-4 text-xs">
          <span className={errors.idea ? "font-medium text-warn" : "text-ink-faint"}>
            {errors.idea ??
              t(`En az ${IDEA_MIN_LENGTH} karakter.`, `At least ${IDEA_MIN_LENGTH} characters.`)}
          </span>
          <span className="shrink-0 font-mono tabular-nums text-ink-faint">
            {ideaLength}/{IDEA_MAX_LENGTH}
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs text-ink-faint">{t("Örnekle dene:", "Try an example:")}</span>
          {EXAMPLE_IDEAS.map((example) => (
            <button
              key={example.label.en}
              type="button"
              onClick={() => updateIdea(t(example.idea.tr, example.idea.en))}
              disabled={isSubmitting}
              className="min-h-11 rounded-full border border-line-strong bg-surface px-3 py-1 text-xs font-medium text-ink-soft transition-colors sm:min-h-0 hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-60"
            >
              {t(example.label.tr, example.label.en)}
            </button>
          ))}
        </div>
        <IdeaHelper
          disabled={isSubmitting}
          ideaEmpty={!idea.trim()}
          onUse={(text) => updateIdea(idea.trim() ? `${idea.trim()} ${text}` : text)}
        />
      </div>

      {/* Research options. One column in narrow containers, three in wide ones. */}
      <div className="grid gap-4 border-t border-line p-5 sm:gap-5 sm:px-6 @3xl:grid-cols-3">
        <Segmented
          legend={t("Hedef pazar", "Target market")}
          text={text}
          name="targetMarket"
          value={targetMarket}
          onChange={setTargetMarket}
          disabled={isSubmitting}
          error={errors.targetMarket}
          options={TARGET_MARKETS.map((market) => ({
            value: market.value,
            label: t(market.label, market.labelEn),
            description: t(
              "Rakipler bu pazara göre aranır.",
              "Competitors are searched for this market.",
            ),
          }))}
        />
        {/* Quick vs Deep as two cards, so the difference is visible before choosing. */}
        <fieldset className="min-w-0 @3xl:col-span-3">
          <legend className="text-xs font-semibold text-ink">{t("Analiz türü", "Analysis type")}</legend>
          <div className="mt-2 grid gap-2 @md:grid-cols-2">
            {ANALYSIS_TYPES.map((option) => {
              const isSelected = option.value === analysisType;
              const deep = option.value === "deep";
              return (
                <label
                  key={option.value}
                  className={`relative flex cursor-pointer gap-3 rounded-ctl border-[1.5px] p-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand ${
                    isSelected ? "border-brand bg-brand-soft" : "border-line bg-surface-2 hover:border-line-strong"
                  } ${isSubmitting ? "pointer-events-none opacity-60" : ""}`}
                >
                  <input
                    type="radio"
                    name="analysisType"
                    value={option.value}
                    checked={isSelected}
                    onChange={() => setAnalysisType(option.value)}
                    disabled={isSubmitting || !option.available}
                    className="sr-only"
                  />
                  <span
                    aria-hidden
                    className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full border-[1.5px] ${
                      isSelected ? "border-brand" : "border-ink-faint"
                    }`}
                  >
                    {isSelected && <span className="size-2 rounded-full bg-brand" />}
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-sm font-bold text-ink">
                      {deep ? "Deep" : "Quick"}
                      <span className="font-normal text-ink-soft">
                        · {deep ? t("Derin analiz", "In depth") : t("Hızlı bakış", "Quick look")}
                      </span>
                    </span>
                    <span className="mt-0.5 block text-xs leading-5 text-ink-soft">
                      {deep
                        ? t("Fizibilite sonucu, benzer patentler, 8'e kadar rakip, görüşme soruları", "Feasibility verdict, similar patents, up to 8 competitors, interview questions")
                        : t("Rakipler, pazar, hibeler, SWOT", "Competitors, market, grants, SWOT")}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
          <details className="group mt-2 text-xs">
            <summary className="inline-flex cursor-pointer list-none items-center gap-1.5 font-semibold text-ink-soft hover:text-brand [&::-webkit-details-marker]:hidden">
              <span aria-hidden className="grid size-4 place-items-center rounded-full border border-current text-[10px] font-bold">i</span>
              {t("Farkı ne?", "What's the difference?")}
            </summary>
            <div className="mt-2 grid gap-2 rounded-ctl border border-line bg-surface-2 p-3 leading-5 text-ink-soft @md:grid-cols-2">
              {ANALYSIS_TYPES.map((option) => (
                <p key={option.value}>
                  <strong className="text-ink">{option.value === "deep" ? "Deep" : "Quick"}:</strong>{" "}
                  {t(option.description, option.descriptionEn)}
                  {option.value === "deep" && t(" En fazla 8 rakip (Quick'te 5).", " Up to 8 competitors (5 in Quick).")}
                </p>
              ))}
            </div>
          </details>
          {errors.analysisType && <p className="mt-2 text-xs font-medium text-warn">{errors.analysisType}</p>}
        </fieldset>
        {/* Real research vs. demo data: a developer choice; users get a quiet sample button instead. */}
        {SHOW_DEV_CONTROLS && <Segmented
          legend={t("Veri kaynağı", "Data source")}
          text={text}
          name="mode"
          value={mode}
          onChange={setMode}
          disabled={isSubmitting}
          options={RESEARCH_MODES.map((option) => ({
            value: option.value,
            label: t(option.label, option.labelEn),
            description: t(option.description, option.descriptionEn),
          }))}
        />}
      </div>

      {/* Saved to the account by default; the user can turn it off for this research. */}
      {mode === "live" && auth.status === "signed-in" && (
        <SaveToHistorySwitch
          checked={saveToHistory}
          onChange={setSaveToHistory}
          developer={developer}
          disabled={isSubmitting}
        />
      )}
      {mode === "live" && auth.status === "signed-in" && quota && !quota.unlimited && (
        <p className="border-t border-line px-5 py-3 text-xs text-ink-soft sm:px-6">
          {quota.limit === 0
            ? t(
                "Hesabın onay bekliyor. Onaylanınca gerçek araştırma yapabilirsin; bu sırada örnek raporlara bakabilirsin.",
                "Your account is waiting for approval. Once approved you can run real research; meanwhile you can view sample reports.",
              )
            : quota.remaining > 0
            ? t(
                `Beta: kalan gerçek araştırma hakkın ${quota.remaining}/${quota.limit}. Örnek raporlar sınırsız.`,
                `Beta: ${quota.remaining} of ${quota.limit} real researches left. Sample reports are unlimited.`,
              )
            : t(
                "Beta sürümünde 2 gerçek araştırma hakkın vardı ve kullandın. Örnek raporlara bakmaya devam edebilirsin.",
                "In the beta you had 2 real researches and you have used them. You can keep viewing sample reports.",
              )}
        </p>
      )}

      {/* Submit */}
      {/* Phones: the button sticks to the screen bottom only once there is text and the idea box is not being typed in, so it never covers the box. */}
      <div
        className={`${idea.trim() ? "sticky bottom-0 z-10 group-has-[#idea:focus]/form:static" : ""} flex flex-col-reverse gap-3 border-t border-line bg-surface-2 p-5 sm:static sm:flex-row sm:items-center sm:justify-between sm:px-6`}
      >
        <div className="text-xs text-ink-faint">
          {/* Demo-only control (development builds) */}
          {SHOW_DEV_CONTROLS ? (
            <div className="space-y-2">
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={simulateError}
                  onChange={(e) => setSimulateError(e.target.checked)}
                  disabled={isSubmitting}
                  className="h-3.5 w-3.5 rounded accent-[var(--c-brand)]"
                />
                {t("Geliştirici: hata durumunu simüle et", "Developer: simulate an error")}
              </label>
              <label className="flex items-center gap-2">
                <span className="shrink-0">
                  {t(
                    "Geliştirici: yalnızca bir ajanı veya adımı başarısız say",
                    "Developer: fail only one agent or step",
                  )}
                </span>
                <select
                  value={simulateAgentError}
                  onChange={(e) => setSimulateAgentError(e.target.value as SimulatedAgentError | "")}
                  disabled={isSubmitting}
                  className="min-w-0 rounded-ctl border border-line-strong bg-surface px-2 py-1 text-xs text-ink"
                >
                  <option value="">{t("Hiçbiri", "None")}</option>
                  <option value="market">{t("Pazar ajanı", "Market agent")}</option>
                  <option value="competitor">{t("Rakip ajanı", "Competitor agent")}</option>
                  <option value="grant">{t("Hibe ajanı", "Grant agent")}</option>
                  <option value="patent">{t("Patent ajanı (Deep)", "Patent agent (Deep)")}</option>
                  <option value="analysis">{t("SWOT adımı", "SWOT step")}</option>
                  <option value="interview">{t("Görüşme soruları (Deep)", "Interview questions (Deep)")}</option>
                  <option value="feasibility">{t("Fizibilite (Deep)", "Feasibility (Deep)")}</option>
                </select>
              </label>
            </div>
          ) : (
            <span>
              <button
                type="submit"
                data-mode="demo"
                disabled={isSubmitting || !hydrated}
                className="font-semibold text-ink-soft underline decoration-ink-faint underline-offset-4 hover:text-brand disabled:opacity-50"
              >
                {t("Önce örnek bir rapor gör", "See a sample report first")}
              </button>
              <span className="ml-1">{t("(gerçek bir fikir, hak harcamaz)", "(a real idea, uses no credit)")}</span>
            </span>
          )}
        </div>
        <div className="flex flex-col-reverse items-center gap-2 sm:flex-row sm:gap-4">
        {onLanding && mode === "live" && auth.status === "signed-out" && (
          <Link href={ROUTES.login} className="text-center text-xs text-ink-soft hover:text-brand">
            {t("Başlamak için ", "To start, ")}
            <span className="font-semibold underline underline-offset-4">{t("giriş yap", "sign in")}</span>
          </Link>
        )}
        <button
          type="submit"
          disabled={isSubmitting || !hydrated}
          className="flex w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-ctl border border-line-strong bg-brand px-6 py-3 text-sm font-bold text-brand-ink shadow-hard-sm transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0 sm:w-auto"
        >
          {isSubmitting ? (
            <>
              <span
                aria-hidden
                className="h-4 w-4 animate-spin rounded-full border-2 border-brand-ink/40 border-t-brand-ink"
              />
              {t("Araştırılıyor…", "Researching…")}
            </>
          ) : (
            <>
              {t("Araştırmayı başlat", "Start research")}
              <span aria-hidden>↗</span>
            </>
          )}
        </button>
        </div>
      </div>
    </form>
  );
}
