"use client";

import { useState } from "react";

/**
 * Local business example (Turkish only for now): opening an ice cream shop in
 * Bostanlı, Karşıyaka / İzmir. Shown on the workspace form screen. It runs no
 * search: every item below comes from a public web page listed in SOURCES
 * (checked on 3 December 2026). Anything not found is shown as "bulunamadı".
 */

const LABEL = "font-mono text-[11px] font-medium tracking-wider text-ink-faint uppercase";
const CARD = "rounded-card border border-line-strong bg-surface p-5 shadow-hard-sm";
const HEADING = "font-display text-2xl font-bold tracking-tight text-ink";
const MISSING_CHIP =
  "rounded-full border border-dashed border-warn px-2.5 py-0.5 text-xs font-semibold text-warn";
const TAG = "rounded-full bg-tag px-2.5 py-0.5 text-xs font-semibold text-tag-ink";

const SOURCES = [
  { title: "İzmir'in En İyi Dondurmacıları: En İyi 13 Dondurmacı (01.11.2024)", url: "https://www.nerdenerede.com/izmirin-en-iyi-dondurmacilari-i326533" },
  { title: "Bravo Patisserie çevrimiçi mağaza – Dondurma", url: "https://shop.bravopatisserie.com.tr/kategori/dondurma" },
  { title: "Galeb Dondurma Dükkanı, Karşıyaka – İzmir Mekan Rehberi", url: "https://www.izmirmekanrehberi.com/m/dondurmaci/galeb-dondurma-dukkani" },
  { title: "Sultan Baklava & Dondurma – Bostanlı Mah. 1799 Sok. No:5A (Foursquare)", url: "https://tr.foursquare.com/v/sultan-baklava--dondurma/51a51ef8498efbc54eefee46" },
  { title: "İzmir'in ilçelere göre nüfus dağılımı – Yeni Asır (20.11.2026)", url: "https://www.yeniasir.com.tr/izmir/2026/11/20/izmirin-ilcelere-gore-nufus-dagilimi-en-kalabalik-ilce-neresi" },
  { title: "Dondurma tüketimi – Marketing Türkiye", url: "https://marketingturkiye.com.tr/haberler/arastirma/dondurma-tuketimi" },
  { title: "İşyeri Açma ve Çalışma Ruhsatlarına İlişkin Yönetmelik – Resmî Gazete", url: "https://resmigazete.gov.tr/eskiler/2005/08/20050810-4.htm" },
  { title: "Gıda işletmelerinin kayıt ve onay işlemleri – ikas", url: "https://ikas.com/tr/blog/gida-isletmelerinin-kayit-ve-onay-islemleri" },
  { title: "KOSGEB Girişimci Destek Programı yenilendi, 2026 yılı 3. dönem başvuruları – Prozon", url: "https://prozon.net/sirkuler/kosgeb-girisimci-destek-programi-yenilendi-2026-yili-3-donem-basvurulari-acildi/" },
  { title: "KOSGEB 2,25 milyon TL destek şartları ve başvuru tarihleri – Türkgün", url: "https://www.turkgun.com/ekonomi/kosgeb-225-milyon-tl-girisimci-destegi-basvuru/417317" },
  { title: "Esnaf Girişimci Kredileri – Halkbank KOBİ", url: "https://www.halkbankkobi.com.tr/tr/Girisimci/girisimci-bankacilik/girisimci-kredileri/esnaf-girisimci-kredisi.html" },
  { title: "Genç girişimciye faizsiz kredi: koşullar belli oldu – İnternet Haber (17.11.2026)", url: "https://www.internethaber.com/genc-girisimciye-buyuk-destek-faizsiz-kredi-icin-kosullar-belli-oldu-foto-galerisi-2468972.htm" },
  { title: "İŞKUR ve KOSGEB arasındaki Girişimcilik Eğitimi İşbirliği Protokolü – Alo Maliye", url: "https://www.alomaliye.com/2016/09/02/iskur-ve-kosgeb-arasindaki-girisimcilik-egitimi-isbirligi-protokolu/" },
  { title: "İŞKUR Girişimcilik Eğitimi Programları – e-Yaşam Rehberi", url: "https://e-yasamrehberi.com/iskur/bilgi/girisimcilik-egitimi-programlari.html" },
  { title: "Kadın Girişimci Kredisi Nedir? – Hesapkurdu (04.03.2026)", url: "https://www.hesapkurdu.com/kobi-kredisi/rehber/kadin-girisimci-kredisi" },
] as const;

interface Rival {
  name: string;
  place: string;
  knownFor: string[];
  price: string | null;
  refs: number[];
}

const RIVALS: Rival[] = [
  {
    name: "Bravo Patisserie",
    place: "Bostanlı",
    knownFor: [
      "Bostanlı'nın simge mekânlarından; 1997'den beri aynı aile işletiyor",
      "Menekşeli, ejder meyveli, mandalinalı gibi renkli dondurmalar",
      "Dondurmayı pasta ve baklavayla birlikte satıyor",
    ],
    price: "250 g 400 TL · 600 g 960 TL · 1 kg 1.600 TL (çevrimiçi mağaza)",
    refs: [1, 2],
  },
  {
    name: "Galeb Dondurma Dükkanı",
    place: "Bostanlı, Cemal Gürsel Cd. No:530",
    knownFor: [
      "Maraş usulü, salepli, elastik yapıda geleneksel dondurma",
      "Külah veya kupta; sorbe ve tatlı çeşitleri de var",
      "Her gün 08:00–01:30 açık",
    ],
    price: "Fiyat seviyesi: ₺ (rehberdeki en düşük seviye)",
    refs: [3],
  },
  {
    name: "Novella Gelateria",
    place: "Bostanlı",
    knownFor: [
      "Yaklaşık 8 m²'lik küçük bir İtalyan usulü dondurmacı",
      "Sade sütlü, karamel fıstık, bitter çikolata, Lotus bisküvi",
      "Mevsimlik tatlar: Bodrum mandalinası, Isabella üzümü",
    ],
    price: null,
    refs: [1],
  },
  {
    name: "Çilek Pastanesi",
    place: "Bostanlı, Girne Bulvarı (en eski şubesi)",
    knownFor: [
      "2024 itibarıyla 4 şubesi var: Bostanlı, Karşıyaka, Bornova, Buca",
      "Yoğurtlu vişne soslu, Lotus bisküvili, krokanlı bal bademli",
    ],
    price: null,
    refs: [1],
  },
  {
    name: "Mochiko",
    place: "Bostanlı (Alaçatı'da da var)",
    knownFor: ["Japon usulü mochi dondurma", "Franchise olarak çalışıyor"],
    price: null,
    refs: [1],
  },
  {
    name: "Sultan Baklava & Dondurma",
    place: "Bostanlı Mah. 1799 Sok. No:5A",
    knownFor: ["Dondurmayı baklavayla birlikte satıyor"],
    price: null,
    refs: [4],
  },
];

interface Support {
  name: string;
  provider: string;
  kind: string;
  amount: string | null;
  deadline: string | null;
  possiblyClosed?: boolean;
  who: string;
  fit: string;
  refs: number[];
}

const SUPPORTS: Support[] = [
  {
    name: "Girişimci Destek Programı – İş Geliştirme Desteği",
    provider: "KOSGEB",
    kind: "Geri ödemeli destek",
    amount: "2.250.000 TL'ye kadar (üst limit; geri ödemeli)",
    deadline: "12–31 Ekim 2026 (2026 3. dönem)",
    possiblyClosed: true,
    who: "Yeni kurulan işletmeler; Uygulamalı Girişimcilik Eğitimi belgesi gerekiyor.",
    fit: "Her sektörden yeni işletmeye açık; dükkân kurulumu ve makine gibi giderlere kullanılabilir. Üst limit herkese verilmez; tutarı kabul edilen giderler belirler.",
    refs: [9, 10],
  },
  {
    name: "Genç Girişimci (Esnaf) Kredisi",
    provider: "Halkbank · Hazine ve Maliye Bakanlığı faiz desteği",
    kind: "Sıfır faizli kredi",
    amount: "En fazla 300.000 TL, 3 yıla kadar vade, %0 faiz",
    deadline: null,
    who: "Başvuru tarihinde 35 yaşını doldurmamış, KOSGEB girişimcilik eğitimini tamamlamış ve esnaf odasına kayıtlı girişimciler. Her girişimci bir kez yararlanabilir.",
    fit: "Dondurmacı bir esnaf işletmesi olduğu için uygun; 35 yaş altı kurucu için.",
    refs: [11, 12],
  },
  {
    name: "Uygulamalı Girişimcilik Eğitimi",
    provider: "KOSGEB ve İŞKUR",
    kind: "Eğitim",
    amount: null,
    deadline: null,
    who: "Kendi işini kurmak isteyen herkes; en az 32 saatlik sınıf eğitimi ve atölye çalışması.",
    fit: "Sonunda verilen katılım belgesi, KOSGEB desteği ve Halkbank genç girişimci kredisi için gerekiyor; ilk adım bu.",
    refs: [13, 14],
  },
];

const STEPS = [
  {
    title: "İşyeri açma ve çalışma ruhsatı",
    text: "Karşıyaka Belediyesi'nden alınır. Gıda kaydı için önce bu ruhsat gerekiyor.",
    refs: [7, 8],
  },
  {
    title: "Gıda işletme kayıt belgesi",
    text: "Satışa başlamadan önce İzmir İl Tarım ve Orman Müdürlüğü'ne başvurulur. Dondurma üretilecekse başvuruya beyanname de eklenir.",
    refs: [8],
  },
  {
    title: "Esnaf ve Sanatkârlar Odası kaydı",
    text: "Halkbank'ın sıfır faizli genç girişimci kredisi için esnaf odasına kayıtlı olmak gerekiyor.",
    refs: [12],
  },
  {
    title: "Uygulamalı Girişimcilik Eğitimi belgesi",
    text: "KOSGEB ve Halkbank desteklerine başvurmadan önce alınması gerekiyor.",
    refs: [13, 14],
  },
];

const MARKET = [
  { text: "Karşıyaka'nın nüfusu 341.253 (TÜİK, 31 Aralık 2025).", refs: [5] },
  {
    text: "Rekabet yoğun: İzmir'in en iyi dondurmacıları listesindeki 4 işletme Bostanlı'da (Bravo, Çilek, Novella, Mochiko).",
    refs: [1],
  },
  {
    text: "Türkiye'de dondurma hâlâ yaz ürünü olarak görülüyor; kişi başı tüketim artsa da mevsimsellik algısı güçlü bir engel.",
    refs: [6],
  },
  {
    text: "Bostanlı'daki rakiplerin çoğu dondurmayı pasta, baklava veya tatlıyla birlikte satıyor; bu, kış aylarında da satış yapmalarını sağlıyor.",
    refs: [1, 4],
  },
];

const RISKS = [
  { text: "Bravo gibi bölgenin simgesi olmuş, yerleşik markalarla rekabet.", refs: [1] },
  { text: "Yalnızca dondurma satan bir dükkânın kışın satışları düşebilir.", refs: [6] },
];

const MISSING = [
  "Bostanlı'daki dondurmacıların güncel top fiyatları (yalnızca Bravo'nun paket fiyatları bulundu)",
  "Bostanlı'da dükkân kiraları",
  "Bostanlı'ya özel dondurma tüketimi verisi",
  "Kadın girişimcilere özel sıfır faizli bir kredi (bulunan kadın girişimci kredileri bankaya göre değişen, faizli krediler) [15]",
  "KOSGEB'in kadın ve genç girişimcilere ek limit verip vermediği (resmî kaynakta doğrulanamadı)",
  "KOSGEB'in 2027 çağrı tarihleri",
];

function Refs({ refs }: { refs: number[] }) {
  return (
    <span className="ml-1 whitespace-nowrap font-mono text-xs text-brand">
      {refs.map((n) => (
        <a key={n} href={`#yerel-kaynak-${n}`} className="mr-1 hover:underline">
          [{n}]
        </a>
      ))}
    </span>
  );
}

/** Small "Demo" chip; the note opens on hover and on tap (no hover on phones). */
function DemoInfo() {
  const [open, setOpen] = useState(false);
  return (
    <span className="group relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onBlur={() => setOpen(false)}
        aria-expanded={open}
        className="inline-flex items-center gap-1 rounded-full border border-dashed border-warn px-2.5 py-0.5 text-xs font-semibold text-warn"
      >
        Demo <span aria-hidden>ⓘ</span>
      </button>
      <span
        role="tooltip"
        className={`absolute left-0 top-full z-20 mt-2 w-64 rounded-ctl border border-line-strong bg-surface p-3 text-xs leading-5 text-ink-soft shadow-hard-sm ${
          open ? "block" : "hidden group-hover:block"
        }`}
      >
        Şu anda yalnızca demo veriyle çalışıyor; web araması yapmıyor. Gösterilen bilgiler herkese açık
        kaynaklardan alınmıştır.
      </span>
    </span>
  );
}

export function LocalBusinessDemo() {
  const [open, setOpen] = useState(false);

  return (
    <section aria-labelledby="yerel-isletme-heading" className="space-y-8">
      <div className={`${CARD} flex flex-wrap items-center justify-between gap-4`}>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className={LABEL}>Yerel işletme araştırması</p>
            <DemoInfo />
          </div>
          <h2 id="yerel-isletme-heading" className="mt-1 font-display text-xl font-bold text-ink">
            Mahallende bir dükkân mı açacaksın?
          </h2>
          <p className="mt-1 text-sm text-ink-soft">
            Örnek: İzmir Bostanlı&apos;da dondurmacı. Yakındaki rakipler, fiyatlar, gerekli izinler ve destekler.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="yerel-isletme-sonuc"
          className="rounded-ctl border-[1.5px] border-line-strong bg-brand px-4 py-2 text-sm font-semibold text-brand-ink shadow-hard-sm"
        >
          {open ? "Örneği kapat" : "Bostanlı dondurmacı örneğini aç"}
        </button>
      </div>

      {open && (
        <div id="yerel-isletme-sonuc" className="space-y-10">
          <header className={CARD}>
            <p className={LABEL}>Örnek araştırma · İzmir, Karşıyaka, Bostanlı · Aralık 2026</p>
            <h3 className="mt-1 font-display text-2xl font-bold text-ink">Bostanlı&apos;da dondurmacı açmak</h3>
            <p className="mt-2 text-ink-soft">
              Bu araştırmada Bostanlı&apos;da 6 dondurmacı bulundu; çoğu dondurmayı tatlı ya da pastayla birlikte
              satıyor. Yeni bir dükkân için ilk adım girişimcilik eğitimi; ardından KOSGEB desteği ve 35 yaş
              altındaysan Halkbank&apos;ın sıfır faizli kredisi değerlendirilebilir.
            </p>
            <p className="mt-3 text-xs text-ink-faint">
              Bilgiler herkese açık kaynaklardan alındı; fiyat, tarih ve şartlar değişebilir. Karar vermeden önce
              kaynakları kontrol et.
            </p>
          </header>

          <section className="space-y-4">
            <h3 className={HEADING}>
              Yakındaki rakipler <span className="font-mono text-sm text-ink-faint">{RIVALS.length}</span>
            </h3>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {RIVALS.map((r, i) => (
                <article key={r.name} className={`${CARD} flex flex-col`}>
                  <span className="font-mono text-xs text-ink-faint">{String(i + 1).padStart(2, "0")}</span>
                  <h4 className="mt-1 font-display text-xl font-bold leading-snug text-ink">{r.name}</h4>
                  <p className="text-sm text-ink-faint">{r.place}</p>
                  <ul className="mt-3 space-y-1.5 text-sm text-ink-soft">
                    {r.knownFor.map((k) => (
                      <li key={k}>— {k}</li>
                    ))}
                  </ul>
                  <p className={`${LABEL} mt-4`}>Fiyat</p>
                  <div className="mt-1 text-sm">
                    {r.price ? (
                      <span className="font-semibold text-ink">{r.price}</span>
                    ) : (
                      <span className={MISSING_CHIP}>Fiyat bulunamadı</span>
                    )}
                  </div>
                  <p className="mt-auto pt-4 text-xs text-ink-faint">
                    Kaynak
                    <Refs refs={r.refs} />
                  </p>
                </article>
              ))}
            </div>
          </section>

          <section className="space-y-4">
            <h3 className={HEADING}>Fiyat karşılaştırması</h3>
            <div className="overflow-x-auto rounded-card border border-line-strong bg-surface shadow-hard-sm">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-head text-head-ink">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Dondurmacı</th>
                    <th className="px-4 py-3 font-semibold">Fiyat</th>
                    <th className="px-4 py-3 font-semibold">Kaynak</th>
                  </tr>
                </thead>
                <tbody>
                  {RIVALS.map((r) => (
                    <tr key={r.name} className="border-t border-line align-top">
                      <td className="px-4 py-3 font-semibold text-ink">{r.name}</td>
                      <td className="px-4 py-3">
                        {r.price ? (
                          <span className="text-ink">{r.price}</span>
                        ) : (
                          <span className="font-semibold text-warn">Bulunamadı</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Refs refs={r.refs} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-ink-faint">
              Top fiyatları internette yayımlanmadığı için gösterilmedi; tahmin edilmedi. Bravo&apos;nun fiyatları
              kendi çevrimiçi mağazasından (sayfada tarih yok, 3 Aralık 2026&apos;da görüntülendi).
            </p>
          </section>

          <div className="grid gap-4 md:grid-cols-2">
            <section className={CARD}>
              <h3 className="font-display text-xl font-bold text-ink">Pazar notları</h3>
              <ul className="mt-3 space-y-2 text-sm text-ink-soft">
                {MARKET.map((m) => (
                  <li key={m.text}>
                    — {m.text}
                    <Refs refs={m.refs} />
                  </li>
                ))}
              </ul>
            </section>
            <section className={CARD}>
              <h3 className="font-display text-xl font-bold text-ink">Açmak için gerekenler</h3>
              <ol className="mt-3 space-y-3 text-sm">
                {STEPS.map((s, i) => (
                  <li key={s.title}>
                    <span className="font-semibold text-ink">
                      {i + 1}. {s.title}
                    </span>
                    <p className="text-ink-soft">
                      {s.text}
                      <Refs refs={s.refs} />
                    </p>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <section className="space-y-4">
            <h3 className={HEADING}>
              Destekler <span className="font-mono text-sm text-ink-faint">{SUPPORTS.length}</span>
            </h3>
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {SUPPORTS.map((s, i) => (
                <article key={s.name} className={`${CARD} flex flex-col`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-xs text-ink-faint">{String(i + 1).padStart(2, "0")}</span>
                    <span className="flex flex-wrap gap-1.5">
                      <span className={TAG}>{s.kind}</span>
                      {s.possiblyClosed && <span className={MISSING_CHIP}>Kapanmış olabilir</span>}
                    </span>
                  </div>
                  <h4 className="mt-2 font-display text-xl font-bold leading-snug text-ink">{s.name}</h4>
                  <p className="mt-0.5 text-sm text-ink-faint">{s.provider}</p>
                  <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                    <div>
                      <dt className={LABEL}>Tutar</dt>
                      <dd className="mt-1">
                        {s.amount ? (
                          <span className="font-semibold text-ink">{s.amount}</span>
                        ) : (
                          <span className="text-ink-faint">Tutar yok (eğitim)</span>
                        )}
                      </dd>
                    </div>
                    <div>
                      <dt className={LABEL}>Son başvuru</dt>
                      <dd className="mt-1">
                        {s.deadline ? (
                          <span className="font-semibold text-ink">{s.deadline}</span>
                        ) : (
                          <span className={MISSING_CHIP}>Belirtilmemiş</span>
                        )}
                      </dd>
                    </div>
                  </dl>
                  <p className={`${LABEL} mt-4`}>Kimler başvurabilir</p>
                  <p className="mt-1 text-sm text-ink-soft">{s.who}</p>
                  <p className={`${LABEL} mt-3`}>Bu işe neden uyuyor</p>
                  <p className="mt-1 text-sm text-ink-soft">{s.fit}</p>
                  {s.possiblyClosed && (
                    <p className="mt-3 text-xs text-warn">Kaynaktaki tarih geçmiş görünüyor. Güncel çağrıyı kontrol et.</p>
                  )}
                  <p className="mt-auto pt-4 text-xs text-ink-faint">
                    Kaynak
                    <Refs refs={s.refs} />
                  </p>
                </article>
              ))}
            </div>
          </section>

          <div className="grid gap-4 md:grid-cols-2">
            <section className={CARD}>
              <h3 className="font-display text-xl font-bold text-ink">Riskler</h3>
              <ul className="mt-3 space-y-2 text-sm text-ink-soft">
                {RISKS.map((r) => (
                  <li key={r.text}>
                    — {r.text}
                    <Refs refs={r.refs} />
                  </li>
                ))}
              </ul>
            </section>
            <section className="rounded-card border border-dashed border-line-strong p-5">
              <h3 className="font-display text-xl font-bold text-ink">Bulunamayan bilgiler</h3>
              <ul className="mt-3 space-y-2 text-sm text-ink-soft">
                {MISSING.map((m) => (
                  <li key={m}>— {m}</li>
                ))}
              </ul>
            </section>
          </div>

          <section className={CARD}>
            <h3 className="font-display text-xl font-bold text-ink">Kaynaklar</h3>
            <ol className="mt-3 space-y-2 text-sm">
              {SOURCES.map((s, i) => (
                <li key={s.url} id={`yerel-kaynak-${i + 1}`} className="flex gap-2">
                  <span className="font-mono text-xs text-brand">[{i + 1}]</span>
                  <span className="min-w-0">
                    <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-ink underline-offset-2 hover:underline">
                      {s.title}
                    </a>
                    <span className="block break-all font-mono text-xs text-ink-faint">{new URL(s.url).hostname.replace(/^www\./, "")}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </section>
  );
}
