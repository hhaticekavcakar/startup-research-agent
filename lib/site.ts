/** Site-wide constants. The product name is defined once, here. */
export const SITE_NAME = "Rivalfolio";

export const SITE_DESCRIPTION =
  "Girişim fikrini anlat; web'de bulunan rakipleri özellikleri, fiyatları ve kaynak bağlantılarıyla birlikte incele.";

/**
 * Page routes. `login` is a placeholder page: there is no authentication yet.
 * When real auth is added, guard `workspace` and send signed-out users to
 * `login` from this one place.
 */
export const ROUTES = {
  home: "/",
  workspace: "/calisma-alani",
  login: "/giris",
} as const;

/** What the product covers today and what is only planned. */
export const COVERAGE: { name: string; note: string; available: boolean }[] = [
  { name: "Rakip araştırması", note: "Rakipler, özellikler, fiyatlar, kaynaklar", available: true },
  {
    name: "Pazar araştırması",
    note: "Müşteri segmentleri, ihtiyaçlar, eğilimler, giriş engelleri, kaynaklı pazar büyüklüğü",
    available: true,
  },
  { name: "Patent ön araştırması", note: "İlgili patentler ve başvurular", available: false },
  { name: "Hibe ve destek programları", note: "Uygun fonlar ve başvuru tarihleri", available: false },
  { name: "Derin analiz ve PDF rapor", note: "Tüm bulguların tek raporda birleşmesi", available: false },
];
