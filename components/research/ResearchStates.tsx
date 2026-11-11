/** Placeholder views shown when there are no results to display. */
import type { ReactNode } from "react";

import type { ResearchMode } from "@/lib/research/types";

export function EmptyState() {
  return (
    <div className="flex h-full min-h-80 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/60 p-8 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-indigo-50 text-xl text-indigo-600">
        🔍
      </div>
      <h3 className="mt-4 text-base font-semibold text-slate-900">Henüz araştırma yapılmadı</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500">
        Fikrinizi yazın, hedef pazarı seçin ve “Araştırmayı Başlat” butonuna basın. Rakip
        araştırması sonuçları burada görünecek.
      </p>
    </div>
  );
}

interface LoadingStateProps {
  mode: ResearchMode;
  /** Real elapsed time since the request started (no fake progress). */
  elapsedSeconds: number;
  onCancel?: () => void;
}

export function LoadingState({ mode, elapsedSeconds, onCancel }: LoadingStateProps) {
  const isLive = mode === "live";
  const slow = isLive && elapsedSeconds >= 45;

  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3">
        <span
          aria-hidden
          className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-indigo-900">
            {isLive ? "Gerçek araştırma sürüyor…" : "Demo verisi hazırlanıyor…"}
            <span className="ml-2 font-normal tabular-nums text-indigo-700">
              {elapsedSeconds} sn
            </span>
          </p>
          <p className="text-xs text-indigo-700">
            {isLive
              ? slow
                ? "Beklenenden uzun sürüyor. İstek en fazla 2 dakika beklenecek."
                : "Web'de rakipler aranıyor ve bulunan kaynaklar yapay zekâ ile düzenleniyor. Bu işlem genellikle 15–40 saniye sürer."
              : "Kurgusal örnek sonuçlar yükleniyor."}
          </p>
        </div>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-indigo-300 bg-white px-3 py-1.5 text-xs font-medium text-indigo-700 transition hover:bg-indigo-100"
          >
            İptal et
          </button>
        )}
      </div>
      <div className="h-36 animate-pulse rounded-xl bg-slate-200/70" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-56 animate-pulse rounded-xl bg-slate-200/70" />
        <div className="h-56 animate-pulse rounded-xl bg-slate-200/70" />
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

export function ErrorState({
  title = "Araştırma tamamlanamadı",
  message,
  hint,
  actions = [],
}: ErrorStateProps) {
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6">
      <h3 className="text-base font-semibold text-red-900">{title}</h3>
      <p className="mt-1 text-sm text-red-700">{message}</p>
      {hint && <div className="mt-3 text-sm text-red-800">{hint}</div>}
      {actions.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {actions.map((action) => (
            <button
              key={action.label}
              type="button"
              onClick={action.onClick}
              className={
                action.variant === "secondary"
                  ? "rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
                  : "rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 transition hover:bg-red-100"
              }
            >
              {action.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
