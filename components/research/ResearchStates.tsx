/** Placeholder views shown when there are no results to display. */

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

export function LoadingState() {
  return (
    <div role="status" aria-live="polite" className="space-y-6">
      <div className="flex items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-3">
        <span
          aria-hidden
          className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-indigo-200 border-t-indigo-600"
        />
        <div>
          <p className="text-sm font-semibold text-indigo-900">Araştırma yapılıyor…</p>
          <p className="text-xs text-indigo-700">Rakipler aranıyor ve sonuçlar hazırlanıyor.</p>
        </div>
      </div>
      <div className="h-36 animate-pulse rounded-xl bg-slate-200/70" />
      <div className="grid gap-4 md:grid-cols-2">
        <div className="h-56 animate-pulse rounded-xl bg-slate-200/70" />
        <div className="h-56 animate-pulse rounded-xl bg-slate-200/70" />
      </div>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-6">
      <h3 className="text-base font-semibold text-red-900">Araştırma tamamlanamadı</h3>
      <p className="mt-1 text-sm text-red-700">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-medium text-red-700 transition hover:bg-red-100"
        >
          Tekrar dene
        </button>
      )}
    </div>
  );
}
