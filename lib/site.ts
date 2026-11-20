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
export const COVERAGE: {
  name: { tr: string; en: string };
  note: { tr: string; en: string };
  available: boolean;
}[] = [
  {
    name: { tr: "Rakip araştırması", en: "Competitor research" },
    note: {
      tr: "Rakipler, özellikler, fiyatlar, kaynaklar",
      en: "Competitors, features, pricing, sources",
    },
    available: true,
  },
  {
    name: { tr: "Pazar araştırması", en: "Market research" },
    note: {
      tr: "Müşteri segmentleri, ihtiyaçlar, eğilimler, giriş engelleri, kaynaklı pazar büyüklüğü",
      en: "Customer segments, needs, trends, barriers to entry, sourced market size",
    },
    available: true,
  },
  {
    name: { tr: "Patent ön araştırması", en: "Patent pre-search" },
    note: { tr: "İlgili patentler ve başvurular", en: "Related patents and applications" },
    available: false,
  },
  {
    name: { tr: "Hibe ve destek programları", en: "Grants and support programs" },
    note: { tr: "Uygun fonlar ve başvuru tarihleri", en: "Suitable funds and deadlines" },
    available: false,
  },
  {
    name: { tr: "Derin analiz ve PDF rapor", en: "Deep analysis and PDF report" },
    note: {
      tr: "Tüm bulguların tek raporda birleşmesi",
      en: "All findings combined in one report",
    },
    available: false,
  },
];
