"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { markSignedOut, useAuth } from "@/components/auth/useAuth";
import { useLang } from "@/components/i18n/Language";
import { deleteHistoryEntry, fetchHistory, fetchHistoryEntry } from "@/lib/auth/client";
import { localeFor } from "@/lib/i18n";
import { ResearchRequestError } from "@/lib/research/client";
import {
  listLocalHistory,
  removeLocalHistory,
  subscribeLocalHistory,
  type LocalHistoryEntry,
} from "@/lib/research/local-history";
import { getMarketLabel } from "@/lib/research/options";
import type { CompetitorResearchResult, HistoryListItem } from "@/lib/research/types";
import { ROUTES } from "@/lib/site";

interface ResearchHistoryProps {
  /** Id of the saved result shown in the results area. */
  openId?: string;
  /** Id of the shown result when it is kept only in this browser. */
  openLocalId?: string;
  /** Grows with every newly saved result; the list then reloads. */
  saveCount: number;
  /** True while a research is running (opening another result would cancel it). */
  busy: boolean;
  onOpen: (result: CompetitorResearchResult) => void;
  onDeleted: (id: string) => void;
}

const BOX =
  "mt-4 rounded-card border-[1.5px] border-dashed border-line-strong bg-surface/50 p-5 text-sm leading-6 text-ink-soft";
const BUTTON =
  "rounded-ctl border border-line-strong bg-surface px-3 py-1.5 text-xs font-semibold text-ink-soft transition-colors hover:border-brand hover:text-brand disabled:cursor-not-allowed disabled:opacity-60";

/** The signed-in user's saved research, newest first. */
export function ResearchHistory(props: ResearchHistoryProps) {
  const { t } = useLang();
  const auth = useAuth();

  return (
    <section id="gecmis" aria-labelledby="history-heading" className="mt-14 scroll-mt-6">
      <h2 id="history-heading" className="font-display text-2xl font-bold tracking-tight text-ink">
        {t("Son araştırmaların", "Your recent research")}
      </h2>
      {auth.status === "signed-in" ? (
        // Another account must never see the previous one's list.
        <>
          <h3 className="mt-4 flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
            <span className="rounded-full bg-tag px-2 py-0.5 text-[11px] text-tag-ink">
              {t("Hesabında", "In your account")}
            </span>
            {t("Hesabına kaydedilenler", "Saved to your account")}
          </h3>
          <HistoryList key={auth.user.id} {...props} />
          <BrowserHistoryList key={`local-${auth.user.id}`} ownerId={auth.user.id} {...props} />
        </>
      ) : auth.status === "signed-out" ? (
        <div className={BOX}>
          <p>
            {t("Araştırma geçmişini görmek için giriş yap.", "Sign in to see your research history.")}
          </p>
          <Link href={ROUTES.login} className={`${BUTTON} mt-3 inline-block`}>
            {t("Giriş yap", "Sign in")}
          </Link>
        </div>
      ) : (
        <p className={BOX}>
          {auth.status === "off"
            ? t(
                "Bu sunucuda hesap sistemi kapalı olduğu için araştırma geçmişi tutulmuyor.",
                "Accounts are off on this server, so no research history is kept.",
              )
            : auth.status === "unknown"
              ? t(
                  "Hesap durumu alınamadı. Sayfayı yenileyip tekrar dene.",
                  "The account status could not be loaded. Refresh the page and try again.",
                )
              : t("Yükleniyor…", "Loading…")}
        </p>
      )}
    </section>
  );
}

type ItemAction = { id: string; kind: "opening" | "confirming" | "deleting" };

/**
 * Research kept only in this browser (the "save to my account" switch was
 * off). Read from localStorage, so it is shown after the page has loaded.
 */
function BrowserHistoryList({
  ownerId,
  openLocalId,
  busy,
  onOpen,
  onDeleted,
}: ResearchHistoryProps & { ownerId: string }) {
  const { lang, t } = useLang();
  const [items, setItems] = useState<LocalHistoryEntry[]>([]);
  const [confirming, setConfirming] = useState<string | null>(null);

  useEffect(() => {
    const load = () => setItems(listLocalHistory(ownerId));
    load();
    return subscribeLocalHistory(load);
  }, [ownerId]);

  return (
    <>
      <h3 className="mt-8 flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
        <span className="rounded-full border border-dashed border-line-strong px-2 py-0.5 text-[11px] text-ink-soft">
          🔒 {t("Yalnızca bu tarayıcıda", "Only in this browser")}
        </span>
        {t("Hesabına kaydedilmeyenler", "Not saved to your account")}
      </h3>
      {items.length === 0 ? (
        <p className={BOX}>
          {t(
            "Bu tarayıcıda tutulan araştırma yok. Hesabına kaydetmediğin araştırmalar burada görünür; tarayıcı verileri silinince kaybolabilir.",
            "No research is kept in this browser. Research you did not save to your account shows here; it may be lost if browser data is cleared.",
          )}
        </p>
      ) : (
        <ul className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {items.map((item) => {
            const req = item.result.request;
            return (
              <li
                key={item.id}
                className={`flex min-w-0 flex-col gap-3 rounded-card border border-dashed bg-surface p-4 ${
                  openLocalId === item.id ? "border-brand shadow-hard-sm" : "border-line-strong"
                }`}
              >
                <div className="flex items-center justify-between gap-2 font-mono text-[11px] tracking-wider text-ink-faint">
                  <span className="truncate">
                    {getMarketLabel(req.targetMarket, lang).toLocaleUpperCase(localeFor(lang))}
                  </span>
                  <time dateTime={item.savedAt} className="shrink-0">
                    {new Date(item.result.generatedAt).toLocaleString(localeFor(lang), {
                      dateStyle: "medium",
                      timeStyle: "short",
                    })}
                  </time>
                </div>
                <button
                  type="button"
                  onClick={() => onOpen(item.result)}
                  disabled={busy}
                  title={req.idea}
                  className="text-left font-display text-lg font-bold leading-snug text-ink transition-colors [overflow-wrap:anywhere] hover:text-brand disabled:cursor-not-allowed disabled:hover:text-ink"
                >
                  <span className="line-clamp-3">{req.idea}</span>
                </button>
                <div className="mt-auto flex flex-wrap items-center gap-2">
                  {confirming === item.id ? (
                    <>
                      <span className="w-full text-xs font-semibold text-ink">
                        {t("Bu tarayıcıdan silinsin mi?", "Delete from this browser?")}
                      </span>
                      <button type="button" autoFocus onClick={() => setConfirming(null)} className={BUTTON}>
                        {t("Vazgeç", "Cancel")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          removeLocalHistory(item.id);
                          setConfirming(null);
                          onDeleted(item.id);
                        }}
                        className="rounded-ctl border border-warn bg-warn-soft px-3 py-1.5 text-xs font-semibold text-warn"
                      >
                        {t("Evet, sil", "Yes, delete")}
                      </button>
                    </>
                  ) : (
                    <>
                      <button type="button" onClick={() => onOpen(item.result)} disabled={busy} className={BUTTON}>
                        {t("Aç", "Open")}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirming(item.id)}
                        aria-label={t(`Sil: ${req.idea}`, `Delete: ${req.idea}`)}
                        className={BUTTON}
                      >
                        {t("Sil", "Delete")}
                      </button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

function HistoryList({ openId, saveCount, busy, onOpen, onDeleted }: ResearchHistoryProps) {
  const { lang, t } = useLang();
  const [items, setItems] = useState<HistoryListItem[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [itemError, setItemError] = useState<{ id: string; message: string } | null>(null);
  const [action, setAction] = useState<ItemAction | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  /** Message for a failed call; a lost session also updates the sign-in state. */
  function messageOf(err: unknown): string {
    if (err instanceof ResearchRequestError) {
      if (err.code === "AUTH_REQUIRED") markSignedOut();
      return err.message;
    }
    return lang === "en" ? "An unknown error occurred." : "Bilinmeyen bir hata oluştu.";
  }

  useEffect(() => {
    const controller = new AbortController();
    fetchHistory(lang, controller.signal)
      .then((list) => {
        setItems(list);
        setLoadError(null);
      })
      .catch((err) => {
        if (!controller.signal.aborted) setLoadError(messageOf(err));
      });
    return () => controller.abort();
    // The list itself does not depend on the interface language.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saveCount, reloadCount]);

  function removeFromList(id: string) {
    onDeleted(id);
    setItems((current) => current?.filter((item) => item.id !== id) ?? null);
  }

  async function open(id: string) {
    setItemError(null);
    setAction({ id, kind: "opening" });
    try {
      onOpen(await fetchHistoryEntry(id, lang));
    } catch (err) {
      setItemError({ id, message: messageOf(err) });
    } finally {
      setAction(null);
    }
  }

  async function remove(id: string) {
    setItemError(null);
    setAction({ id, kind: "deleting" });
    try {
      await deleteHistoryEntry(id, lang);
      removeFromList(id);
    } catch (err) {
      // Already gone (e.g. deleted in another tab): the goal is reached.
      if (err instanceof ResearchRequestError && err.code === "NOT_FOUND") removeFromList(id);
      else setItemError({ id, message: messageOf(err) });
    } finally {
      setAction(null);
    }
  }

  if (loadError) {
    return (
      <div role="alert" className={BOX}>
        <p className="font-medium text-warn">{loadError}</p>
        <button
          type="button"
          onClick={() => {
            setLoadError(null);
            setReloadCount((n) => n + 1);
          }}
          className={`${BUTTON} mt-3`}
        >
          {t("Tekrar dene", "Try again")}
        </button>
      </div>
    );
  }
  if (!items) {
    return (
      <p role="status" className={BOX}>
        {t("Geçmiş yükleniyor…", "Loading history…")}
      </p>
    );
  }
  if (items.length === 0) {
    return (
      <p className={BOX}>
        {t(
          "Hesabına kayıtlı araştırman yok. \"Geçmişime / hesabıma kaydet\" açıkken yapılan araştırmalar burada listelenir.",
          "You have no research saved to your account. Research done with \"Save to my account history\" on is listed here.",
        )}
      </p>
    );
  }

  const working = action?.kind === "opening" || action?.kind === "deleting";
  return (
    <>
      <p className="mt-1 text-xs text-ink-faint">
        {t("En yeni 50 kayıt gösterilir.", "The newest 50 entries are shown.")}
      </p>
      <ul className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {items.map((item) => {
          const current = action?.id === item.id ? action.kind : null;
          const isOpen = openId === item.id;
          return (
            <li
              key={item.id}
              className={`flex min-w-0 flex-col gap-3 rounded-card border bg-surface p-4 ${
                isOpen ? "border-brand shadow-hard-sm" : "border-line"
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[11px] tracking-wider text-ink-faint">
                <span className="truncate">
                  {getMarketLabel(item.targetMarket, lang).toLocaleUpperCase(localeFor(lang))}
                </span>
                <time dateTime={item.createdAt} className="shrink-0">
                  {new Date(item.createdAt).toLocaleString(localeFor(lang), {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </time>
              </div>
              <button
                type="button"
                onClick={() => open(item.id)}
                disabled={busy || working}
                title={item.idea}
                className="text-left font-display text-lg font-bold leading-snug text-ink transition-colors [overflow-wrap:anywhere] hover:text-brand disabled:cursor-not-allowed disabled:hover:text-ink"
              >
                <span className="line-clamp-3">{item.idea}</span>
              </button>
              {item.note && (
                <p className="line-clamp-2 text-xs italic leading-5 text-ink-soft [overflow-wrap:anywhere]">
                  📝 {item.note}
                </p>
              )}
              <p className="flex flex-wrap items-center gap-2 text-xs text-ink-faint">
                <span>
                  {t(
                    `${item.competitorCount} rakip`,
                    `${item.competitorCount} ${item.competitorCount === 1 ? "competitor" : "competitors"}`,
                  )}
                </span>
                {item.status !== "completed" && (
                  <span className="rounded-full border border-dashed border-warn px-2 py-0.5 font-semibold text-warn">
                    {item.status === "partial"
                      ? t("Kısmi sonuç", "Partial result")
                      : t("Başarısız", "Failed")}
                  </span>
                )}
                {item.language !== lang && (
                  <span className="rounded-full bg-tag px-2 py-0.5 font-semibold text-tag-ink">
                    {item.language === "en" ? t("İngilizce", "English") : t("Türkçe", "Turkish")}
                  </span>
                )}
              </p>
              {itemError?.id === item.id && (
                <p role="alert" className="text-xs font-medium text-warn">
                  {itemError.message}
                </p>
              )}
              <div className="mt-auto flex flex-wrap items-center gap-2">
                {current === "confirming" ? (
                  <>
                    <span className="w-full text-xs font-semibold text-ink">
                      {t("Kalıcı olarak silinsin mi?", "Delete permanently?")}
                    </span>
                    <button
                      type="button"
                      autoFocus
                      onClick={() => setAction(null)}
                      className={BUTTON}
                    >
                      {t("Vazgeç", "Cancel")}
                    </button>
                    <button
                      type="button"
                      onClick={() => remove(item.id)}
                      className="rounded-ctl border border-warn bg-warn-soft px-3 py-1.5 text-xs font-semibold text-warn"
                    >
                      {t("Evet, sil", "Yes, delete")}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => open(item.id)}
                      disabled={busy || working}
                      className={BUTTON}
                    >
                      {current === "opening" ? t("Açılıyor…", "Opening…") : t("Aç", "Open")}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setItemError(null);
                        setAction({ id: item.id, kind: "confirming" });
                      }}
                      disabled={working}
                      aria-label={t(`Sil: ${item.idea}`, `Delete: ${item.idea}`)}
                      className={BUTTON}
                    >
                      {current === "deleting" ? t("Siliniyor…", "Deleting…") : t("Sil", "Delete")}
                    </button>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {busy && (
        <p className="mt-3 text-xs text-ink-faint">
          {t(
            "Araştırma sürerken kayıtlar açılamaz.",
            "Entries cannot be opened while a research is running.",
          )}
        </p>
      )}
    </>
  );
}
