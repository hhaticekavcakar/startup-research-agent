import type { Competitor, PricingModel, VerificationStatus } from "@/lib/research/types";

const PRICING_MODEL_LABELS: Record<PricingModel, string> = {
  free: "Ücretsiz",
  freemium: "Freemium",
  subscription: "Abonelik",
  "one-time": "Tek seferlik",
  enterprise: "Kurumsal",
  unknown: "Bilinmiyor",
};

const VERIFICATION_STYLES: Record<VerificationStatus, { label: string; className: string }> = {
  verified: { label: "Doğrulandı", className: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  unverified: { label: "Doğrulanmadı", className: "bg-slate-100 text-slate-600 ring-slate-200" },
  conflicting: { label: "Çelişkili kaynak", className: "bg-amber-50 text-amber-800 ring-amber-200" },
};

export function CompetitorCard({ competitor }: { competitor: Competitor }) {
  const verification = VERIFICATION_STYLES[competitor.verification];

  return (
    <article className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <header className="flex items-start justify-between gap-3">
        <h4 className="text-base font-semibold text-slate-900">{competitor.name}</h4>
        <span
          className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset ${verification.className}`}
        >
          {verification.label}
        </span>
      </header>

      <p className="mt-2 text-sm leading-6 text-slate-600">{competitor.description}</p>

      <section className="mt-4">
        <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Ana özellikler
        </h5>
        <ul className="mt-2 flex flex-wrap gap-1.5">
          {competitor.mainFeatures.map((feature) => (
            <li
              key={feature}
              className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-700"
            >
              {feature}
            </li>
          ))}
        </ul>
      </section>

      <section className="mb-4 mt-4">
        <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Fiyatlandırma
        </h5>
        {competitor.pricing ? (
          <p className="mt-1.5 text-sm text-slate-700">
            <span className="font-medium">{PRICING_MODEL_LABELS[competitor.pricing.model]}</span>
            {" · "}
            {competitor.pricing.details}
          </p>
        ) : (
          <p className="mt-1.5 text-sm italic text-slate-400">Fiyat bilgisi bulunamadı</p>
        )}
      </section>

      <section className="mt-auto border-t border-slate-100 pt-3">
        <h5 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Kaynaklar</h5>
        {competitor.sources.length > 0 ? (
          <ul className="mt-1.5 space-y-1">
            {competitor.sources.map((source) => (
              <li key={source.url}>
                <a
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="break-all text-sm text-indigo-600 underline-offset-2 hover:underline"
                >
                  {source.title} ↗
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1.5 text-sm italic text-slate-400">Kaynak yok</p>
        )}
      </section>
    </article>
  );
}
