import { ANALYSIS_TYPES, getMarketLabel } from "@/lib/research/options";
import type { CompetitorResearchResult, ResearchStatus } from "@/lib/research/types";

import { CompetitorCard } from "./CompetitorCard";

const STATUS_STYLES: Record<ResearchStatus, { label: string; className: string }> = {
  completed: { label: "Tamamlandı", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  partial: { label: "Kısmi sonuç", className: "bg-amber-50 text-amber-800 ring-amber-200" },
  failed: { label: "Başarısız", className: "bg-red-50 text-red-700 ring-red-200" },
};

export function ResearchResults({ result }: { result: CompetitorResearchResult }) {
  const status = STATUS_STYLES[result.status];
  const analysisLabel =
    ANALYSIS_TYPES.find((a) => a.value === result.request.analysisType)?.label ??
    result.request.analysisType;
  const generatedAt = new Date(result.generatedAt).toLocaleString("tr-TR");

  return (
    <div className="space-y-6">
      {result.dataOrigin === "mock" && (
        <div
          role="note"
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
        >
          <p className="font-semibold">Demo verisi — gerçek araştırma değildir</p>
          <p className="mt-0.5 text-amber-800">
            Bu sonuçlar arayüzü göstermek için hazırlanmış kurgusal örneklerdir. Rakip adları,
            özellikler, fiyatlar ve kaynak bağlantıları doğrulanmış bilgi içermez.
          </p>
        </div>
      )}

      {/* Summary */}
      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-slate-900">Araştırma özeti</h3>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${status.className}`}
          >
            Durum: {status.label}
          </span>
        </div>
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-500">
          <div className="flex gap-1">
            <dt>Pazar:</dt>
            <dd className="font-medium text-slate-700">{getMarketLabel(result.request.targetMarket)}</dd>
          </div>
          <div className="flex gap-1">
            <dt>Analiz:</dt>
            <dd className="font-medium text-slate-700">{analysisLabel}</dd>
          </div>
          <div className="flex gap-1">
            <dt>Oluşturulma:</dt>
            <dd className="font-medium text-slate-700">{generatedAt}</dd>
          </div>
        </dl>
        <blockquote className="mt-4 border-l-2 border-slate-200 pl-3 text-sm italic text-slate-500">
          “{result.request.idea}”
        </blockquote>
        <p className="mt-4 text-sm leading-6 text-slate-700">{result.summary}</p>
      </section>

      {/* Competitors */}
      <section>
        <h3 className="text-base font-semibold text-slate-900">
          Rakipler <span className="font-normal text-slate-400">({result.competitors.length})</span>
        </h3>
        {result.competitors.length > 0 ? (
          <div className="mt-3 grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
            {result.competitors.map((competitor) => (
              <CompetitorCard key={competitor.id} competitor={competitor} />
            ))}
          </div>
        ) : (
          <p className="mt-3 rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
            Bu fikir için rakip bulunamadı.
          </p>
        )}
      </section>

      {/* Missing data */}
      {result.missingData.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-slate-50 p-5">
          <h3 className="text-sm font-semibold text-slate-900">Eksik / bulunamayan bilgiler</h3>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
            {result.missingData.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
