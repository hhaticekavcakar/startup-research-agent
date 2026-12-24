/** Views shown while a research run is in progress or has failed. */
import type { ReactNode } from "react";

import { useLang } from "@/components/i18n/Language";
import type { ResearchMode } from "@/lib/research/types";

/** Typical duration of a real research run, shown on the time scale. */
const TYPICAL_MIN_SECONDS = 15;
const TYPICAL_MAX_SECONDS = 40;
const SCALE_SECONDS = 60;

/** What the server does during a real run (explanation, not live progress). */
const LIVE_STEPS = [
  {
    tr: "Web'de fikrine benzeyen ürünleri, pazarını ve destek programlarını arıyoruz",
    en: "Searching the web for products like yours, your market and support programs",
  },
  {
    tr: "Bulduğumuz sayfaları okuyoruz",
    en: "Reading the pages we found",
  },
  {
    tr: "Rakipleri, fırsatları ve riskleri kaynaklarıyla rapora diziyoruz",
    en: "Putting competitors, opportunities and risks into your report, with sources",
  },
];

/** Short tips about the report, rotated while waiting (about the product only, no claims). */
const TIPS = [
  { tr: "Raporda bir kaynak numarasına [3] tıklarsan o kaynağa gidersin.", en: "Tap a source number like [3] in the report to jump to that source." },
  { tr: "Risk matrisindeki \u201cÖnce ilgilen\u201d kutusu ilk işini gösterir.", en: "The \u201cAct first\u201d cell of the risk matrix shows your first job." },
  { tr: "Bulunamayan bilgiler tahminle doldurulmaz, ayrıca listelenir.", en: "Information that was not found is never guessed; it is listed separately." },
  { tr: "Raporu PDF olarak indirip ekibinle paylaşabilirsin.", en: "You can download the report as a PDF and share it with your team." },
  { tr: "Deep analiz, müşterilerine sorabileceğin görüşme soruları da hazırlar.", en: "Deep analysis also prepares interview questions for your customers." },
];
const TIP_SECONDS = 6;

const percent = (seconds: number) => `${(Math.min(seconds, SCALE_SECONDS) / SCALE_SECONDS) * 100}%`;

interface LoadingStateProps {
  mode: ResearchMode;
  /** Real elapsed time since the request started (no fake progress). */
  elapsedSeconds: number;
  onCancel?: () => void;
}

export function LoadingState({ mode, elapsedSeconds, onCancel }: LoadingStateProps) {
  const { t } = useLang();
  const isLive = mode === "live";
  const slow = isLive && elapsedSeconds >= 45;

  return (
    <div role="status" aria-live="polite" className="animate-rise space-y-5">
      <div className="rounded-card border-[1.5px] border-line-strong bg-surface p-5 shadow-hard sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            <span aria-hidden className="relative mt-2 flex h-3 w-3 shrink-0">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-brand opacity-40" />
              <span className="relative inline-flex h-3 w-3 rounded-full bg-brand" />
            </span>
            <div className="min-w-0">
              <p className="font-display text-xl font-bold text-ink">
                {isLive
                  ? t("Araştırma sürüyor", "Research in progress")
                  : t("Örnek rapor açılıyor", "Opening the sample report")}
              </p>
              <p className="mt-1 text-sm leading-6 text-ink-soft">
                {isLive
                  ? slow
                    ? t(
                        "Yapay zekâ servisi şu an yoğun, sıramızı bekliyoruz. En fazla 3 dakika sürer; sayfayı açık tut.",
                        "The AI service is busy and we are waiting for our turn. It takes 3 minutes at most; keep the page open.",
                      )
                    : t(
                        "Raporun hazırlanıyor. Sayfayı açık tut.",
                        "Your report is being prepared. Keep the page open.",
                      )
                  : t("Önceden araştırılmış gerçek bir fikir yükleniyor.", "Loading a real idea that was researched earlier.")}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-2xl tabular-nums text-ink">
              {elapsedSeconds}
              <span className="ml-1 text-sm text-ink-faint">{t("sn", "s")}</span>
            </span>
            {onCancel && (
              <button
                type="button"
                onClick={onCancel}
                className="rounded-ctl border border-line-strong bg-surface px-3 py-1.5 text-sm font-medium text-ink-soft transition-colors hover:bg-surface-2 hover:text-ink"
              >
                {t("İptal et", "Cancel")}
              </button>
            )}
          </div>
        </div>

        {isLive && (
          <>
            {/* Real elapsed time against the typical range — not a progress estimate. */}
            <div className="mt-6" aria-hidden>
              <div className="relative h-2 overflow-hidden rounded-full bg-surface-2">
                <div
                  className="absolute inset-y-0 bg-tag"
                  style={{
                    insetInlineStart: percent(TYPICAL_MIN_SECONDS),
                    width: percent(TYPICAL_MAX_SECONDS - TYPICAL_MIN_SECONDS),
                  }}
                />
                <div
                  className="absolute inset-y-0 start-0 rounded-full bg-brand transition-[width] duration-1000 ease-linear"
                  style={{ width: percent(elapsedSeconds) }}
                />
              </div>
              <div className="relative mt-1.5 h-4 font-mono text-[11px] text-ink-faint">
                <span className="absolute start-0">0</span>
                <span
                  className="absolute -translate-x-1/2"
                  style={{ insetInlineStart: percent(TYPICAL_MIN_SECONDS) }}
                >
                  {TYPICAL_MIN_SECONDS}
                </span>
                <span
                  className="absolute -translate-x-1/2"
                  style={{ insetInlineStart: percent(TYPICAL_MAX_SECONDS) }}
                >
                  {TYPICAL_MAX_SECONDS}
                </span>
                <span className="absolute end-0">{SCALE_SECONDS}+ {t("sn", "s")}</span>
              </div>
              <p className="mt-1 text-xs text-ink-faint">
                {t("Çoğu araştırma sarı bölgede biter.", "Most research finishes in the yellow zone.")}
              </p>
            </div>

            <div className="mt-6 border-t border-line pt-5">
              <p className="text-xs font-semibold text-ink">
                {t("Şu an ne yapıyoruz?", "What we are doing now")}
              </p>
              <ol className="mt-3 space-y-2">
                {LIVE_STEPS.map((step, index) => (
                  <li key={step.en} className="flex items-baseline gap-3 text-sm text-ink-soft">
                    <span className="font-mono text-xs text-brand">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    {t(step.tr, step.en)}
                  </li>
                ))}
              </ol>
            </div>
            <p
              key={Math.floor(elapsedSeconds / TIP_SECONDS)}
              className="mt-5 animate-rise rounded-ctl bg-tag px-4 py-3 text-sm leading-6 text-tag-ink"
            >
              <span className="font-semibold">{t("İpucu: ", "Tip: ")}</span>
              {(() => {
                const tip = TIPS[Math.floor(elapsedSeconds / TIP_SECONDS) % TIPS.length];
                return t(tip.tr, tip.en);
              })()}
            </p>
          </>
        )}
      </div>

      <div aria-hidden className="grid gap-4 md:grid-cols-2">
        <div className="h-44 animate-pulse rounded-card bg-surface/60" />
        <div className="h-44 animate-pulse rounded-card bg-surface/60" />
      </div>
    </div>
  );
}

export interface ErrorAction {
  label: string;
  onClick: () => void;
  variant?: "primary" | "secondary";
}

interface ErrorStateProps {
  title?: string;
  message: string;
  /** Extra guidance, e.g. setup instructions for missing API keys. */
  hint?: ReactNode;
  actions?: ErrorAction[];
}

export function ErrorState({ title, message, hint, actions = [] }: ErrorStateProps) {
  const { t } = useLang();
  return (
    <div
      role="alert"
      className="animate-rise rounded-card border-[1.5px] border-warn bg-warn-soft p-5 shadow-hard-sm sm:p-6"
    >
      <p className="font-mono text-xs font-medium text-warn">{t("HATA", "ERROR")}</p>
      <h3 className="mt-2 font-display text-xl font-bold text-ink">
        {title ?? t("Araştırma tamamlanamadı", "Research could not be completed")}
      </h3>
      <p className="mt-2 text-sm leading-6 text-ink">{message}</p>
      {hint && <div className="mt-3 text-sm leading-6 text-ink-soft">{hint}</div>}
      {actions.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              onClick={action.onClick}
              className={`rounded-ctl px-4 py-2 text-sm font-semibold transition-colors ${
                action.variant === "secondary"
                  ? "border border-line-strong bg-surface text-ink-soft hover:text-ink"
                  : "bg-chip text-chip-ink hover:opacity-90"
              }`}
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
