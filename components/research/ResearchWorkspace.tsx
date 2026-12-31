"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { markSignedOut, updateQuota, useAuth } from "@/components/auth/useAuth";
import { useLang } from "@/components/i18n/Language";
import { setPendingRequest } from "@/lib/auth/pending-request";
import { localeFor, type Language } from "@/lib/i18n";
import {
  ResearchRequestError,
  retryAgent,
  retryStep,
  startResearch,
  translateResearch,
  type ClientErrorCode,
} from "@/lib/research/client";
import { saveLocalHistory } from "@/lib/research/local-history";
import { getMarketLabel } from "@/lib/research/options";
import { mergeRetryResult, mergeStepResult } from "@/lib/research/merge-retry";
import { readNotes } from "@/lib/research/notes";
import { printReport } from "@/lib/research/print-report";
import { shareReportCard } from "@/lib/research/share-card";
import { track } from "@/lib/track";
import { STEP_ERROR_FIELD } from "@/lib/research/types";
import type {
  AgentFailure,
  CompetitorResearchResult,
  ResearchErrorCode,
  ResearchMode,
  ResearchRequest,
  ResearchStep,
  RetryAgent,
  SimulatedAgentError,
} from "@/lib/research/types";
import type { FieldErrors } from "@/lib/research/validation";
import { ROUTES } from "@/lib/site";

import { ApplicationDialog, OPEN_APPLICATION_EVENT } from "./ApplicationDialog";
import { ResearchForm } from "./ResearchForm";
import { NotesPanel } from "./NotesPanel";
import { ResearchHistory } from "./ResearchHistory";
import { ResearchResults } from "./ResearchResults";
import { ErrorState, LoadingState, type ErrorAction } from "./ResearchStates";

type ViewState =
  | { kind: "idle" }
  | { kind: "loading"; mode: ResearchMode; startedAt: number }
  | {
      kind: "success";
      result: CompetitorResearchResult;
      mode: ResearchMode;
      /** Reopened from the saved history ("account" or "this browser"). */
      fromHistory?: boolean;
    }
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
  onSignIn: () => void;
}

/** Picks title, guidance and actions for an error code. */
function ResearchErrorView({
  message,
  code,
  retryAfterSeconds,
  onRetry,
  onUseDemo,
  onSignIn,
}: ResearchErrorViewProps) {
  const { t } = useLang();
  const retry: ErrorAction = { label: t("Tekrar dene", "Try again"), onClick: onRetry };

  if (code === "AUTH_REQUIRED") {
    return (
      <ErrorState
        title={t("Giriş yapman gerekiyor", "You need to sign in")}
        message={message}
        actions={[
          { label: t("Giriş yap", "Sign in"), onClick: onSignIn },
          {
            label: t("Örnek raporu göster", "Show a sample report"),
            variant: "secondary",
            onClick: onUseDemo,
          },
        ]}
      />
    );
  }

  if (code === "ACCOUNT_PENDING") {
    return (
      <ErrorState
        title={t("Hesabın onay bekliyor", "Your account is waiting for approval")}
        message={message}
        actions={[{ label: t("Örnek raporu göster", "Show a sample report"), onClick: onUseDemo }]}
      />
    );
  }

  if (code === "RESEARCH_LIMIT_REACHED") {
    return (
      <ErrorState
        title={t("Beta araştırma hakkın doldu", "Your beta research credits are used up")}
        message={message}
        actions={[{ label: t("Örnek raporu göster", "Show a sample report"), onClick: onUseDemo }]}
      />
    );
  }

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
                  Gerçek araştırma için sunucuda API anahtarları tanımlı olmalıdır. Bunun yerine
                  örnek rapor <strong>otomatik olarak gösterilmedi</strong>; istersen açabilirsin.
                </>,
                <>
                  Real research needs API keys set on the server. The sample report was{" "}
                  <strong>not shown automatically</strong> instead; you can open it if you want.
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
        actions={[retry, { label: t("Örnek raporu göster", "Show a sample report"), variant: "secondary", onClick: onUseDemo }]}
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

/** Says whether the shown real result is in the user's history. */
function SaveNote({ result, fromHistory }: { result: CompetitorResearchResult; fromHistory?: boolean }) {
  const { lang, t } = useLang();
  const auth = useAuth();
  if (auth.status !== "signed-in" || result.dataOrigin === "mock") return null;

  let text: string;
  if (fromHistory) {
    const date = new Date(result.generatedAt).toLocaleDateString(localeFor(lang));
    text = t(
      `Geçmişten açıldı. Bu araştırma ${date} tarihinde yapıldı; kaynaklar o günden sonra değişmiş olabilir.`,
      `Opened from your history. This research was done on ${date}; the sources may have changed since.`,
    );
  } else if (result.historyId) {
    text = t(
      "Bu araştırma hesabına kaydedildi. Geçmişinden istediğin zaman silebilirsin.",
      "This research was saved to your account. You can delete it from your history at any time.",
    );
  } else {
    text = t(
      "🔒 Bu sonuç sunucularımızda saklanmıyor; yalnızca bu tarayıcıda tutuluyor ve tarayıcı verileri silinince kaybolabilir. Kaybetmemek için PDF olarak indirebilirsin.",
      "🔒 This result is not stored on our servers; it is kept only in this browser and may be lost if browser data is cleared. Download it as a PDF so you don't lose it.",
    );
  }
  const saved = fromHistory || Boolean(result.historyId);
  return (
    <p
      role="status"
      className={`mb-6 rounded-card border-[1.5px] px-4 py-3 text-sm ${
        saved ? "border-line bg-surface text-ink-soft" : "border-dashed border-warn bg-warn-soft text-ink"
      }`}
    >
      {text}
    </p>
  );
}

/** Says that the shown result is being / was translated, or that translating failed. */
function TranslateNote({
  status,
  from,
  message,
  onRetry,
}: {
  status: "translating" | "translated" | "failed";
  from: Language;
  message?: string;
  onRetry: () => void;
}) {
  const { t } = useLang();
  const fromName = from === "en" ? t("İngilizce", "English") : t("Türkçe", "Turkish");
  if (status === "failed") {
    return (
      <div
        role="alert"
        className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-card border-[1.5px] border-dashed border-warn bg-warn-soft px-4 py-3 text-sm text-ink"
      >
        <span>
          {t(
            `Bu araştırma ${fromName} yapıldı ve çevrilemedi; aşağıda orijinal hâli var.`,
            `This research was done in ${fromName} and could not be translated; the original is shown below.`,
          )}{" "}
          {message}
        </span>
        <button
          type="button"
          onClick={onRetry}
          className="rounded-ctl border border-line-strong bg-surface px-3 py-1.5 font-semibold text-ink transition-colors hover:text-brand"
        >
          {t("Tekrar çevir", "Translate again")}
        </button>
      </div>
    );
  }
  return (
    <p
      role="status"
      className="mb-6 rounded-card border-[1.5px] border-line bg-surface px-4 py-3 text-sm text-ink-soft"
    >
      {status === "translating"
        ? t(
            `${fromName} yapılan araştırma Türkçeye çevriliyor… (yeni web araması yapılmaz; aşağıda şimdilik orijinali var)`,
            `Translating this ${fromName} research into English… (no new web search; the original is shown below for now)`,
          )
        : t(
            `${fromName} yapılan araştırmadan yapay zekâyla çevrildi. Kaynaklar ve linkler değişmedi.`,
            `Translated with AI from research done in ${fromName}. Sources and links are unchanged.`,
          )}
    </p>
  );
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
  /** Shows the signed-in user's saved research below the results. */
  showHistory?: boolean;
  /** Shown between the form/results and the history (e.g. the local business example). */
  beforeHistory?: ReactNode;
}

export function ResearchWorkspace({ intro, aside, showHistory, beforeHistory }: ResearchWorkspaceProps = {}) {
  const { lang, t } = useLang();
  const router = useRouter();
  const auth = useAuth();
  /** Number of results saved to the history since the page was opened. */
  const [saveCount, setSaveCount] = useState(0);
  const [view, setView] = useState<ViewState>({ kind: "idle" });
  /** While a report is open the form folds into a one-line summary; this reopens it. */
  const [editing, setEditing] = useState(false);
  const [serverFieldErrors, setServerFieldErrors] = useState<FieldErrors>();
  const abortRef = useRef<AbortController | null>(null);
  const formRef = useRef<HTMLDivElement>(null);
  const resultsRef = useRef<HTMLElement>(null);
  const elapsedSeconds = useElapsedSeconds(view.kind === "loading" ? view.startedAt : null);

  // A result researched in the other language is shown translated (Gemini on
  // the server, no new web search). Translations are kept per result object, so
  // switching the language back and forth does not call the model again.
  const [translations, setTranslations] = useState<
    { source: CompetitorResearchResult; lang: Language; result: CompetitorResearchResult }[]
  >([]);
  const [translateError, setTranslateError] = useState<{
    source: CompetitorResearchResult;
    lang: Language;
    message: string;
  } | null>(null);
  const source = view.kind === "success" ? view.result : null;
  const sourceLang: Language = source?.request.language ?? "tr";
  const needsTranslation = source !== null && sourceLang !== lang;
  const translated = needsTranslation
    ? translations.find((item) => item.source === source && item.lang === lang)?.result
    : undefined;
  const translateFailed =
    needsTranslation && translateError?.source === source && translateError.lang === lang
      ? translateError
      : null;
  const translating = needsTranslation && !translated && !translateFailed;

  useEffect(() => {
    if (!translating || !source) return;
    const controller = new AbortController();
    translateResearch(source, lang, { signal: controller.signal })
      .then((result) =>
        setTranslations((list) => [...list.filter((item) => item.source !== source || item.lang !== lang), { source, lang, result }].slice(-6)),
      )
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        if (err instanceof ResearchRequestError && err.code === "AUTH_REQUIRED") markSignedOut();
        setTranslateError({
          source,
          lang,
          message: err instanceof Error ? err.message : "",
        });
      });
    return () => controller.abort();
  }, [translating, source, lang]);

  // A real result that is not in the account is kept in this browser only
  // (localStorage), also after a retried part was merged in. Results opened
  // from a history list are already stored.
  const shownResult = view.kind === "success" && !view.fromHistory ? view.result : null;
  const userId = auth.status === "signed-in" ? auth.user.id : null;
  useEffect(() => {
    if (userId && shownResult && shownResult.dataOrigin !== "mock" && !shownResult.historyId) {
      saveLocalHistory(shownResult, userId);
    }
  }, [shownResult, userId]);

  // Leaving the page stops the run. Next.js keeps the page in memory, so it must
  // not still show "in progress" when the user comes back.
  useEffect(
    () => () => {
      abortRef.current?.abort();
      setView((current) => (current.kind === "loading" ? { kind: "idle" } : current));
    },
    [],
  );

  // The results area sits below the form; bring it into view when a run starts.
  // A "sign in first" error is settled once the user has signed in.
  const authErrorSettled =
    view.kind === "error" && view.code === "AUTH_REQUIRED" && auth.status === "signed-in";
  const isIdle = view.kind === "idle" || authErrorSettled;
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
    saveToHistory = false,
  ) {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setPendingRequest(null);
    setServerFieldErrors(undefined);
    setEditing(false);
    setView({ kind: "loading", mode, startedAt: Date.now() });
    if (mode === "live") track(request.analysisType === "deep" ? "research_start_deep" : "research_start_quick");

    try {
      const result = await startResearch(request, {
        mode,
        simulateError,
        simulateAgentError,
        saveToHistory,
        signal: controller.signal,
      });
      setView({ kind: "success", result, mode });
      updateQuota(result.quota);
      if (result.historyId) setSaveCount((n) => n + 1);
    } catch (err) {
      if (controller.signal.aborted) return;
      if (err instanceof ResearchRequestError && err.fieldErrors) {
        setServerFieldErrors(err.fieldErrors);
      }
      if (err instanceof ResearchRequestError && err.code === "AUTH_REQUIRED") markSignedOut();
      if (err instanceof ResearchRequestError && err.code === "RESEARCH_LIMIT_REACHED") {
        const q = auth.status === "signed-in" ? auth.quota : null;
        if (q) updateQuota({ ...q, used: q.limit, remaining: 0 });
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

    try {
      const retried = await retryAgent(agent, token, { mode, language: lang });
      updateResult(result.id, (current) => mergeRetryResult(current, retried));
    } catch (err) {
      const failure = retryFailure(err, token);
      updateResult(result.id, (current) => ({
        ...current,
        agentErrors: { ...current.agentErrors, [agent]: failure },
      }));
    }
  }

  /** The same for ONE failed step (SWOT, interview questions or feasibility) of the report on screen. */
  async function retryFailedStep(step: ResearchStep) {
    if (view.kind !== "success") return;
    const { result, mode } = view;
    const field = STEP_ERROR_FIELD[step];
    const token = result[field]?.retryToken;
    if (!token) return;

    try {
      const retried = await retryStep(step, token, { mode, language: lang });
      updateResult(result.id, (current) => mergeStepResult(current, retried));
    } catch (err) {
      const failure = retryFailure(err, token);
      updateResult(result.id, (current) => ({ ...current, [field]: failure }));
    }
  }

  /** Changes the report on screen, unless another one was opened meanwhile. */
  function updateResult(id: string, change: (result: CompetitorResearchResult) => CompetitorResearchResult) {
    setView((current) =>
      current.kind === "success" && current.result.id === id
        ? { ...current, result: change(current.result) }
        : current,
    );
  }

  /** The error shown after a failed retry. */
  function retryFailure(err: unknown, token: string): AgentFailure {
    const known = err instanceof ResearchRequestError ? err : null;
    const code: ResearchErrorCode =
      known?.code && known.code !== "CLIENT_TIMEOUT" && known.code !== "NETWORK_ERROR"
        ? known.code
        : "UPSTREAM_ERROR";
    if (code === "AUTH_REQUIRED") markSignedOut();
    return {
      code,
      message: known?.message ?? (lang === "en" ? "The retry failed." : "Tekrar deneme başarısız oldu."),
      retryAfterSeconds: known?.retryAfterSeconds,
      // Not used up: it still works after signing in again (until it expires).
      retryToken: code === "AUTH_REQUIRED" ? token : known?.retryToken,
    };
  }

  function cancelResearch() {
    abortRef.current?.abort();
    setView({ kind: "idle" });
  }

  function openFromHistory(result: CompetitorResearchResult) {
    // A run that started meanwhile keeps the results area.
    setView((current) =>
      current.kind === "loading"
        ? current
        : { kind: "success", result, mode: "live", fromHistory: true },
    );
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /** A deleted entry (account id or browser entry id) must not stay open. */
  function closeDeleted(id: string) {
    setView((current) =>
      current.kind === "success" &&
      (current.result.historyId === id || (!current.result.historyId && current.result.id === id))
        ? { kind: "idle" }
        : current,
    );
  }

  /** Back to the idea field; the current result stays until a new run starts. */
  function focusIdeaField() {
    setEditing(true);
    requestAnimationFrame(() => {
      formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      formRef.current?.querySelector<HTMLTextAreaElement>("#idea")?.focus({ preventScroll: true });
    });
  }


  const folded = !aside && view.kind === "success" && !editing;

  // Lets the page around the workspace make room for an open report
  // (WorkspaceIntro hides, the sidebar becomes a top bar).
  useEffect(() => {
    const root = document.documentElement;
    if (folded) root.dataset.report = "open";
    else delete root.dataset.report;
    return () => {
      delete root.dataset.report;
    };
  }, [folded]);

  return (
    <div>
      <div
        id="arastir"
        className={`scroll-mt-6 grid items-start gap-10 ${
          aside ? "lg:grid-cols-[minmax(0,34rem)_minmax(0,1fr)] lg:gap-14" : ""
        }`}
      >
        <div ref={formRef} className="min-w-0 scroll-mt-6 space-y-6">
          {folded && view.kind === "success" && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border-[1.5px] border-line-strong bg-surface px-4 py-3 shadow-hard-sm sm:px-5">
              <div className="min-w-0 flex-1">
                <p className="font-mono text-[11px] font-medium tracking-wider text-ink-faint uppercase">
                  {view.result.dataOrigin === "mock"
                    ? t("Örnek fikir", "Sample idea")
                    : t("Araştırılan fikir", "Researched idea")}
                </p>
                <p className="mt-0.5 truncate text-sm font-semibold text-ink">{(translated ?? view.result).request.idea}</p>
                <p className="text-xs text-ink-soft">
                  {getMarketLabel(view.result.request.targetMarket, lang)} ·{" "}
                  {view.result.request.analysisType === "deep" ? "Deep" : "Quick"}
                </p>
              </div>
              <button
                type="button"
                onClick={focusIdeaField}
                className="shrink-0 rounded-ctl border border-line-strong bg-surface px-3 py-2 text-sm font-semibold text-ink-soft transition-colors hover:border-brand hover:text-brand"
              >
                {t("Yeni araştırma", "New research")}
              </button>
            </div>
          )}
          <div hidden={folded} className="space-y-6">
          {intro}
          <ResearchForm
            isSubmitting={view.kind === "loading"}
            onLanding={Boolean(aside)}
            serverFieldErrors={serverFieldErrors}
            onSubmit={(request, { mode, simulateError, simulateAgentError, saveToHistory }) =>
              runResearch(request, mode, simulateError, simulateAgentError, saveToHistory)
            }
          />
          </div>
        </div>
        {/* The sample report is left out on phones to keep the page short; the demo button shows a full one. */}
        {aside && <div className="hidden min-w-0 sm:block lg:pt-2">{aside}</div>}
      </div>

      <section
        ref={resultsRef}
        aria-labelledby={isIdle ? undefined : "results-heading"}
        className={`scroll-mt-6 ${isIdle ? "" : folded ? "mt-6" : "mt-14 sm:mt-16"}`}
      >
        {!isIdle && (
          // With the form folded, the idea card above already heads the report.
          <div className={folded ? "sr-only" : "mb-6 border-t-2 border-line-strong pt-4"}>
            <p className="font-mono text-xs tracking-wider text-ink-faint">{t("SONUÇ", "RESULT")}</p>
            <h2
              id="results-heading"
              className="mt-1 font-display text-4xl font-black tracking-tight text-ink sm:text-5xl"
            >
              {t("Araştırma raporu", "Research report")}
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
        {view.kind === "error" && !authErrorSettled && (
          <ResearchErrorView
            message={view.message}
            code={view.code}
            retryAfterSeconds={view.retryAfterSeconds}
            onRetry={() => runResearch(view.request, view.mode)}
            onUseDemo={() => runResearch(view.request, "demo")}
            onSignIn={() => {
              setPendingRequest(view.request);
              router.push(ROUTES.login);
            }}
          />
        )}
        {view.kind === "success" && (
          // Clarity (if allowed) never records report contents.
          <div data-clarity-mask="true" className="contents">
            <SaveNote result={view.result} fromHistory={view.fromHistory} />
            <PdfButton
              applicationResult={translated ?? view.result}
              applicationLang={translated ? lang : sourceLang}
              onShare={() => shareReportCard(translated ?? view.result, translated ? lang : sourceLang)}
              signedOut={auth.status === "signed-out"}
              disabled={translating}
              onPrint={() =>
                printReport(translated ?? view.result, translated ? lang : sourceLang, readNotes(view.result.id) || view.result.historyNote)
              }
            />
            {/* Demo data simply exists in both languages: nothing to explain. */}
            {needsTranslation && (view.result.dataOrigin !== "mock" || translateFailed) && (
              <TranslateNote
                status={translateFailed ? "failed" : translated ? "translated" : "translating"}
                from={sourceLang}
                message={translateFailed?.message}
                onRetry={() => setTranslateError(null)}
              />
            )}
            <NotesPanel
              key={view.result.historyId ?? view.result.id}
              reportId={view.result.id}
              // Signed in and saved to the account: notes are stored with the research too.
              historyId={
                auth.status === "signed-in" && view.result.dataOrigin !== "mock" ? view.result.historyId : undefined
              }
              initialNote={view.result.historyNote}
              onSynced={(note) => {
                const historyId = view.result.historyId;
                setView((current) =>
                  current.kind === "success" && current.result.historyId === historyId
                    ? { ...current, result: { ...current.result, historyNote: note } }
                    : current,
                );
                setSaveCount((n) => n + 1); // refreshes the note preview in the history list
              }}
            />
            <ResearchResults
              result={translated ?? view.result}
              onNewResearch={focusIdeaField}
              onRetryAgent={retryFailedAgent}
              onRetryStep={retryFailedStep}
            />
          </div>
        )}
      </section>

      {beforeHistory}

      {showHistory && (
        <ResearchHistory
          openId={view.kind === "success" ? view.result.historyId : undefined}
          openLocalId={
            view.kind === "success" && !view.result.historyId ? view.result.id : undefined
          }
          saveCount={saveCount}
          busy={view.kind === "loading"}
          onOpen={openFromHistory}
          onDeleted={closeDeleted}
        />
      )}
    </div>
  );
}

/** PDF download for everyone; guests are told how to get an account (beta: on request). */
function PdfButton({
  signedOut,
  disabled,
  onPrint,
  onShare,
  applicationResult,
  applicationLang,
}: {
  signedOut: boolean;
  disabled: boolean;
  onPrint: () => void;
  onShare: () => Promise<void>;
  applicationResult: CompetitorResearchResult;
  applicationLang: Language;
}) {
  const { t } = useLang();
  const [asked, setAsked] = useState(false);
  const [application, setApplication] = useState(false);
  const [sharing, setSharing] = useState(false);
  // "Sırada ne var?" in the report can open the application text too.
  useEffect(() => {
    const open = () => setApplication(true);
    window.addEventListener(OPEN_APPLICATION_EVENT, open);
    return () => window.removeEventListener(OPEN_APPLICATION_EVENT, open);
  }, []);
  return (
    <div className="mb-4 flex flex-col items-end gap-2 sm:mb-6">
      <div className="flex flex-wrap items-center justify-end gap-2">
      <button
        type="button"
        disabled={disabled || sharing}
        title={t("Hikâye olarak paylaş (fikrin gizli kalır)", "Share as a story (your idea stays hidden)")}
        onClick={async () => {
          setSharing(true);
          try {
            await onShare();
          } finally {
            setSharing(false);
          }
        }}
        className="rounded-ctl px-3 py-2 text-sm font-semibold text-ink-soft underline-offset-4 hover:text-brand hover:underline disabled:opacity-50"
      >
        {sharing ? t("Hazırlanıyor…", "Preparing…") : t("Paylaş", "Share")} <span aria-hidden>↗</span>
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          track("pdf_download");
          if (signedOut) setAsked(true);
          else onPrint();
        }}
        className="order-last rounded-ctl border border-line-strong bg-brand px-4 py-2 text-sm font-bold text-brand-ink shadow-hard-sm transition-transform hover:-translate-y-0.5 disabled:opacity-50"
      >
        {t("PDF indir", "Download PDF")} <span aria-hidden>↓</span>
      </button>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setApplication(true)}
        // Phones: it is a step in "To do" instead, so the report starts higher.
        className="hidden rounded-ctl border border-line-strong bg-surface px-4 py-2 text-sm font-semibold text-ink shadow-hard-sm transition-transform hover:-translate-y-0.5 hover:text-brand disabled:opacity-50 sm:block"
      >
        {t("Başvuru metnini hazırla", "Prepare application text")} <span aria-hidden>✎</span>
      </button>
      {application && (
        <ApplicationDialog result={applicationResult} lang={applicationLang} onClose={() => setApplication(false)} />
      )}
      </div>
      {asked && (
        <p role="status" className="max-w-sm rounded-ctl border border-line bg-surface px-3 py-2 text-right text-xs leading-5 text-ink-soft">
          {t("PDF için giriş yapman gerekir. Hesabın yoksa ", "You need to sign in for the PDF. No account yet? ")}
          <Link href={`${ROUTES.login}?kayit=1`} className="font-semibold text-brand underline underline-offset-4">
            {t("erken erişim için kayıt ol", "sign up for early access")}
          </Link>
          .
        </p>
      )}
    </div>
  );
}
