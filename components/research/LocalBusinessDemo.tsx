"use client";

import { useRef, useState, type FormEvent } from "react";

import { useLang } from "@/components/i18n/Language";
import { LOCAL_LIMITS, type LocalBusinessRequest, type LocalBusinessResult } from "@/lib/research/local-business";
import { LocalBusinessRequestError, startLocalBusinessResearch } from "@/lib/research/local-business-client";
import { BOSTANLI_DEMO } from "@/lib/research/local-business-demo";

import { LocalBusinessReport } from "./LocalBusinessReport";

const LABEL = "font-mono text-[11px] font-medium tracking-wider text-ink-faint uppercase";
const CARD = "rounded-card border border-line-strong bg-surface p-5 shadow-hard-sm";
const INPUT =
  "mt-1 block w-full rounded-ctl border border-line bg-surface-2 px-3 py-2 text-sm text-ink outline-none placeholder:text-ink-faint focus:border-brand disabled:opacity-70";

type View =
  | { kind: "idle" }
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "result"; result: LocalBusinessResult };

/**
 * "Opening a shop?" panel of the workspace: a short form for a live local
 * research (`POST /api/local-business`) and the Bostanlı example, which works
 * without any search.
 */
export function LocalBusinessDemo() {
  const { lang, t } = useLang();
  const [form, setForm] = useState({ businessType: "", city: "", district: "", neighborhood: "", notes: "" });
  const [view, setView] = useState<View>({ kind: "idle" });
  const [showExample, setShowExample] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const set = (key: keyof typeof form) => (e: { target: { value: string } }) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));
  const loading = view.kind === "loading";
  const ready = form.businessType.trim().length >= 2 && form.city.trim().length >= 2 && form.district.trim().length >= 2;

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!ready || loading) return;
    const request: LocalBusinessRequest = {
      businessType: form.businessType.trim(),
      country: "Türkiye",
      city: form.city.trim(),
      district: form.district.trim(),
      ...(form.neighborhood.trim() ? { neighborhood: form.neighborhood.trim() } : {}),
      ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
      language: lang,
    };
    abortRef.current = new AbortController();
    setShowExample(false);
    setView({ kind: "loading" });
    try {
      const result = await startLocalBusinessResearch(request, { language: lang, signal: abortRef.current.signal });
      setView({ kind: "result", result });
    } catch (err) {
      if (abortRef.current?.signal.aborted) return setView({ kind: "idle" });
      setView({
        kind: "error",
        message:
          err instanceof LocalBusinessRequestError
            ? err.message
            : t("Beklenmeyen bir hata oldu. Lütfen tekrar dene.", "Something went wrong. Please try again."),
      });
    }
  }

  return (
    <section aria-labelledby="yerel-isletme-heading" className="space-y-8">
      <div className={CARD}>
        <div className="flex flex-wrap items-center gap-2">
          <p className={LABEL}>{t("Yerel işletme araştırması", "Local business research")}</p>
          <span className="rounded-full bg-tag px-2.5 py-0.5 text-xs font-semibold text-tag-ink">{t("Yeni", "New")}</span>
        </div>
        <h2 id="yerel-isletme-heading" className="mt-1 font-display text-xl font-bold text-ink">
          {t("Mahallende bir dükkân mı açacaksın?", "Opening a shop in your neighbourhood?")}
        </h2>
        <p className="mt-1 text-sm text-ink-soft">
          {t(
            "İşletme türünü ve yerini yaz; yakındaki rakipleri, fiyatlarını, gerekli izinleri ve başvurabileceğin destekleri kaynaklarıyla bulalım.",
            "Write the type of business and where; we find nearby competitors, their prices, the permits you need and the support you can apply for, with sources.",
          )}
        </p>

        <form onSubmit={submit} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="text-sm font-semibold text-ink">
            {t("İşletme türü", "Type of business")}
            <input
              className={INPUT}
              value={form.businessType}
              onChange={set("businessType")}
              maxLength={LOCAL_LIMITS.businessType}
              placeholder={t("Örn. dondurmacı", "E.g. ice cream shop")}
              disabled={loading}
              required
            />
          </label>
          <label className="text-sm font-semibold text-ink">
            {t("İl", "City")}
            <input className={INPUT} value={form.city} onChange={set("city")} maxLength={LOCAL_LIMITS.place} placeholder={t("Örn. İzmir", "E.g. İzmir")} disabled={loading} required />
          </label>
          <label className="text-sm font-semibold text-ink">
            {t("İlçe", "District")}
            <input className={INPUT} value={form.district} onChange={set("district")} maxLength={LOCAL_LIMITS.place} placeholder={t("Örn. Karşıyaka", "E.g. Karşıyaka")} disabled={loading} required />
          </label>
          <label className="text-sm font-semibold text-ink">
            {t("Mahalle (isteğe bağlı)", "Neighbourhood (optional)")}
            <input className={INPUT} value={form.neighborhood} onChange={set("neighborhood")} maxLength={LOCAL_LIMITS.place} placeholder={t("Örn. Bostanlı", "E.g. Bostanlı")} disabled={loading} />
          </label>
          <label className="text-sm font-semibold text-ink sm:col-span-2 lg:col-span-4">
            {t("Ek bilgi (isteğe bağlı)", "Anything else (optional)")}
            <input
              className={INPUT}
              value={form.notes}
              onChange={set("notes")}
              maxLength={LOCAL_LIMITS.notes}
              placeholder={t("Örn. dondurmanın yanında kahve de satacağım", "E.g. I will also sell coffee")}
              disabled={loading}
            />
          </label>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
            <button
              type="submit"
              disabled={!ready || loading}
              className="rounded-ctl border-[1.5px] border-line-strong bg-brand px-4 py-2 text-sm font-semibold text-brand-ink shadow-hard-sm disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? t("Araştırılıyor…", "Researching…") : t("Yerel araştırmayı başlat", "Start local research")}
            </button>
            {loading && (
              <button type="button" onClick={() => abortRef.current?.abort()} className="text-sm font-semibold text-ink-soft underline">
                {t("İptal", "Cancel")}
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowExample((v) => !v)}
              aria-expanded={showExample}
              aria-controls="yerel-isletme-ornek"
              className="text-sm font-semibold text-brand underline-offset-2 hover:underline"
            >
              {showExample
                ? t("Örneği kapat", "Close the example")
                : t("ya da Bostanlı dondurmacı örneğine bak", "or see the Bostanlı ice cream shop example")}
            </button>
          </div>
          <p className="text-xs text-ink-faint sm:col-span-2 lg:col-span-4">
            {t(
              "Gerçek web araması yapar ve bir araştırma hakkı kullanır. Örnek ise arama yapmaz.",
              "Makes a live web search and uses one research credit. The example makes no search.",
            )}
          </p>
        </form>

        {view.kind === "loading" && (
          <p role="status" className="mt-4 text-sm text-ink-soft">
            {t("Rakipler, izinler ve destekler aranıyor; bu 20–40 saniye sürebilir.", "Searching competitors, permits and support; this can take 20–40 seconds.")}
          </p>
        )}
        {view.kind === "error" && (
          <p role="alert" className="mt-4 rounded-ctl border border-dashed border-warn px-3 py-2 text-sm text-warn">
            {view.message}
          </p>
        )}
      </div>

      {view.kind === "result" && view.result.dataOrigin === "mock" && (
        <p role="status" className="rounded-ctl border border-dashed border-warn px-4 py-3 text-sm text-warn">
          {t(
            "Bu sunucuda gerçek arama kapalı; yazdığın yer yerine Bostanlı dondurmacı örneği gösteriliyor. Web araması yapılmadı, araştırma hakkın kullanılmadı.",
            "Live search is off on this server, so the Bostanlı ice cream shop example is shown instead of your place. No web search was made and no research credit was used.",
          )}
        </p>
      )}
      {view.kind === "result" && <LocalBusinessReport result={view.result} />}
      {showExample && (
        <div id="yerel-isletme-ornek">
          <LocalBusinessReport result={BOSTANLI_DEMO} />
        </div>
      )}
    </section>
  );
}
