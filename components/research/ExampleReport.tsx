import { L } from "@/components/i18n/Language";

/**
 * Static, clearly labelled preview of the sample report (lib/research/mock-data.ts):
 * a real idea, real competitors and sources, prepared by hand on 17 December 2026.
 */
const SAMPLE = [
  {
    name: "Ünipazarı",
    desc: { tr: "İkinci el pazarı, etkinlikler ve kulüpler tek uygulamada.", en: "Second-hand market, events and clubs in one app." },
    price: { tr: "Freemium", en: "Freemium" },
    refs: "[1]",
  },
  {
    name: "UniGo",
    desc: { tr: "Ders kitaplarını kampüste parasız takas etme.", en: "Swap textbooks on campus without money." },
    price: { tr: "Ücretsiz", en: "Free" },
    refs: "[2]",
  },
  {
    name: "KampüsX",
    desc: { tr: "Öğrenciler arasında konum bazlı satış ve takas.", en: "Location-based sales and swaps between students." },
    price: null,
    refs: "[5]",
  },
] as const;

export function ExampleReport() {
  return (
    <aside
      aria-label="Sample report preview / Örnek rapor önizlemesi"
      className="float-card rounded-card border-[1.5px] border-line-strong bg-surface p-5 shadow-hard-lg sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-display text-2xl font-black tracking-tight text-ink">
            <L tr="Araştırma özeti" en="Research summary" />
          </p>
          <p className="mt-0.5 text-sm text-ink-soft">
            <L
              tr="İkinci el ders kitabı uygulaması · Türkiye"
              en="Second-hand textbook app · Turkey"
            />
          </p>
        </div>
        <span className="rounded-ctl border border-line px-2.5 py-1 font-mono text-[11px] font-medium text-ink-faint">
          <L tr="ÖRNEK RAPOR" en="SAMPLE REPORT" />
        </span>
      </div>

      {/* Same order as a real report: the short verdict first, then the closest competitors. */}
      <div className="mt-5 rounded-ctl border border-line bg-surface-2 p-3.5">
        <p className="font-mono text-[11px] font-medium tracking-wider text-ink-faint">
          <L tr="KISA HÜKÜM" en="IN SHORT" />
        </p>
        <p className="mt-1 flex flex-wrap items-center gap-x-2 font-display text-lg font-bold text-ink">
          <span aria-hidden className="size-2.5 shrink-0 rounded-full bg-mark" />
          <L tr="Kalabalık, ama boşluk var" en="Crowded, but with a gap" />
          <span className="whitespace-nowrap font-sans text-sm font-medium text-ink-soft">
            · <L tr="5 rakip" en="5 competitors" />
          </span>
        </p>
        <p className="mt-1 text-[13px] leading-5 text-ink-soft">
          <L
            tr="Fırsatın: ders koduna göre kitap arama, baktığımız rakiplerin tanıtımında yok."
            en="Your opening: the rivals we checked do not mention book search by course code."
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
