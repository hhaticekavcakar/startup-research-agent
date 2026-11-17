/**
 * Static, clearly labelled sample of what a report looks like.
 * Everything here is fictional demo content — not a real research result.
 */
const SAMPLE = [
  { name: "Demo Rakip A", desc: "Fotoğraftan sorun tespiti yapan mobil uygulama.", price: "Freemium", refs: "[1]" },
  { name: "Demo Rakip B", desc: "Sensör verisiyle izleme yapan B2B platform.", price: "Kurumsal", refs: "[2] [3]" },
  { name: "Demo Rakip C", desc: "Çevrimdışı çalışan basit mobil uygulama.", price: null, refs: "[4]" },
] as const;

export function ExampleReport() {
  return (
    <aside
      aria-label="Örnek rapor görünümü (kurgusal demo verisi)"
      className="float-card rounded-card border-[1.5px] border-line-strong bg-surface p-5 shadow-hard-lg sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-2xl font-black tracking-tight text-ink">Araştırma özeti</p>
          <p className="mt-0.5 text-sm text-ink-soft">Bitki hastalığı tespit uygulaması · Türkiye</p>
        </div>
        <span className="rounded-ctl border border-line px-2.5 py-1 font-mono text-[11px] font-medium text-ink-faint">
          ÖRNEK RAPOR · DEMO
        </span>
      </div>

      <div className="mt-5 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-line pt-4">
        <span className="font-display text-5xl font-black leading-none tracking-tight text-ink">3</span>
        <span className="text-base font-semibold text-ink">rakip bulundu</span>
        <span className="text-sm text-ink-faint sm:ml-auto">4 kaynak · 2/3 fiyat bulundu</span>
      </div>

      <ul className="mt-4 grid gap-3 sm:grid-cols-3">
        {SAMPLE.map((item) => (
          <li key={item.name} className="flex flex-col gap-2 rounded-ctl border border-line bg-surface-2 p-3.5">
            <span className="font-display text-lg font-bold leading-tight text-ink">{item.name}</span>
            <span className="text-[13px] leading-5 text-ink-soft sm:min-h-[3.75rem]">{item.desc}</span>
            {item.price ? (
              <span className="self-start rounded-full bg-tag px-2.5 py-0.5 text-xs font-semibold text-tag-ink">
                {item.price}
              </span>
            ) : (
              <span className="self-start rounded-full border border-dashed border-warn px-2.5 py-0.5 text-xs font-semibold text-warn">
                Fiyat bulunamadı
              </span>
            )}
            <span className="text-xs text-ink-faint">
              Doğrulanmadı · <span className="font-mono text-brand">{item.refs}</span>
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-4 text-xs text-ink-faint">
        Bulunamayan bilgi tahminle doldurulmaz; raporda ayrıca listelenir.
      </p>
    </aside>
  );
}
