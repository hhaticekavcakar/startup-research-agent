import { L } from "@/components/i18n/Language";

/**
 * Static, clearly labelled sample of what a report looks like.
 * Everything here is fictional demo content — not a real research result.
 */
const SAMPLE = [
  {
    name: "Demo Rakip A",
    desc: { tr: "Fotoğraftan sorun tespiti yapan mobil uygulama.", en: "Mobile app that detects problems from photos." },
    price: { tr: "Freemium", en: "Freemium" },
    refs: "[1]",
  },
  {
    name: "Demo Rakip B",
    desc: { tr: "Sensör verisiyle izleme yapan B2B platform.", en: "B2B platform that monitors with sensor data." },
    price: { tr: "Kurumsal", en: "Enterprise" },
    refs: "[2] [3]",
  },
  {
    name: "Demo Rakip C",
    desc: { tr: "Çevrimdışı çalışan basit mobil uygulama.", en: "Simple mobile app that works offline." },
    price: null,
    refs: "[4]",
  },
] as const;

export function ExampleReport() {
  return (
    <aside
      aria-label="Sample report view (fictional demo data) / Örnek rapor görünümü (kurgusal demo verisi)"
      className="float-card rounded-card border-[1.5px] border-line-strong bg-surface p-5 shadow-hard-lg sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-2xl font-black tracking-tight text-ink">
            <L tr="Araştırma özeti" en="Research summary" />
          </p>
          <p className="mt-0.5 text-sm text-ink-soft">
            <L
              tr="Bitki hastalığı tespit uygulaması · Türkiye"
              en="Plant disease detection app · Turkey"
            />
          </p>
        </div>
        <span className="rounded-ctl border border-line px-2.5 py-1 font-mono text-[11px] font-medium text-ink-faint">
          <L tr="ÖRNEK RAPOR · DEMO" en="SAMPLE REPORT · DEMO" />
        </span>
      </div>

      <div className="mt-5 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-line pt-4">
        <span className="font-display text-5xl font-black leading-none tracking-tight text-ink">3</span>
        <span className="text-base font-semibold text-ink">
          <L tr="rakip bulundu" en="competitors found" />
        </span>
        <span className="text-sm text-ink-faint sm:ml-auto">
          <L tr="4 kaynak · 2/3 fiyat bulundu" en="4 sources · pricing found for 2/3" />
        </span>
      </div>

      <ul className="mt-4 grid gap-3 sm:grid-cols-3">
        {SAMPLE.map((item) => (
          <li key={item.name} className="flex flex-col gap-2 rounded-ctl border border-line bg-surface-2 p-3.5">
            <span className="font-display text-lg font-bold leading-tight text-ink">{item.name}</span>
            <span className="text-[13px] leading-5 text-ink-soft sm:min-h-[3.75rem]">
              <L tr={item.desc.tr} en={item.desc.en} />
            </span>
            {item.price ? (
              <span className="self-start rounded-full bg-tag px-2.5 py-0.5 text-xs font-semibold text-tag-ink">
                <L tr={item.price.tr} en={item.price.en} />
              </span>
            ) : (
              <span className="self-start rounded-full border border-dashed border-warn px-2.5 py-0.5 text-xs font-semibold text-warn">
                <L tr="Fiyat bulunamadı" en="Price not found" />
              </span>
            )}
            <span className="text-xs text-ink-faint">
              <L tr="Doğrulanmadı" en="Not verified" /> ·{" "}
              <span className="font-mono text-brand">{item.refs}</span>
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-4 text-xs text-ink-faint">
        <L
          tr="Bulunamayan bilgi tahminle doldurulmaz; raporda ayrıca listelenir."
          en="Missing information is never filled in by guessing; it is listed separately in the report."
        />
      </p>
    </aside>
  );
}
