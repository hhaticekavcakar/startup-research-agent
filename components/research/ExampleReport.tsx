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

      {/* Same order as a real report: the short verdict first, then the closest competitors. */}
      <div className="mt-5 rounded-ctl border border-line bg-surface-2 p-3.5">
        <p className="font-mono text-[11px] font-medium tracking-wider text-ink-faint">
          <L tr="KISA HÜKÜM" en="IN SHORT" />
        </p>
        <p className="mt-1 flex items-center gap-2 font-display text-lg font-bold text-ink">
          <span aria-hidden className="size-2.5 rounded-full bg-mark" />
          <L tr="Rekabet orta düzeyde" en="Moderate competition" />
          <span className="font-sans text-sm font-medium text-ink-soft">
            · <L tr="5 rakip" en="5 competitors" />
          </span>
        </p>
        <p className="mt-1 text-[13px] leading-5 text-ink-soft">
          <L
            tr="Fırsatın: çevrimdışı çalışan, Türkçe bir uygulama henüz yok."
            en="Your opening: no offline app in Turkish yet."
          />
        </p>
      </div>

      <ul className="mt-4 divide-y divide-line rounded-ctl border border-line">
        {SAMPLE.map((item) => (
          <li key={item.name} className="flex items-start justify-between gap-3 px-3.5 py-3">
            <div className="min-w-0">
              <p className="font-display text-base font-bold leading-tight text-ink">{item.name}</p>
              <p className="mt-0.5 text-[13px] leading-5 text-ink-soft">
                <L tr={item.desc.tr} en={item.desc.en} />{" "}
                <span className="font-mono text-xs text-brand">{item.refs}</span>
              </p>
            </div>
            {item.price ? (
              <span className="shrink-0 rounded-full bg-tag px-2.5 py-0.5 text-xs font-semibold text-tag-ink">
                <L tr={item.price.tr} en={item.price.en} />
              </span>
            ) : (
              <span className="shrink-0 rounded-full border border-dashed border-warn px-2.5 py-0.5 text-xs font-semibold text-warn">
                <L tr="Fiyat yok" en="No price" />
              </span>
            )}
          </li>
        ))}
        <li className="px-3.5 py-2 text-xs font-semibold text-ink-faint">
          <L tr="+ 2 rakip daha · Deep'te 8'e kadar" en="+ 2 more · up to 8 in Deep" />
        </li>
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
