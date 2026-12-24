/** Site-wide constants. The product name is defined once, here. */
export const SITE_NAME = "Rivalfolio";

export const SITE_DESCRIPTION =
  "Fikrini yaz; rakiplerini, pazarını, başvurabileceğin hibeleri ve ilk adımlarını kaynaklarıyla birlikte dakikalar içinde gör.";

/** Public address, used for absolute links in link previews. */
export const SITE_URL = "https://rivalfolio.com";

/** The address the site is served from (the one above redirects here); for robots.txt and the sitemap. */
export const CANONICAL_URL = "https://www.rivalfolio.com";

/** Public Instagram account (also the contact channel during the beta). */
export const INSTAGRAM_URL = "https://www.instagram.com/rivalfolio/";

/** Page routes. `workspace` is open to guests too (demo mode works without signing in). */
export const ROUTES = {
  home: "/",
  workspace: "/calisma-alani",
  shop: "/dukkan-arastirmasi",
  privacy: "/gizlilik",
  terms: "/kullanim-kosullari",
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
    name: { tr: "Hibe ve destek programları", en: "Grants and support programs" },
    note: {
      tr: "Uygun hibeler, hızlandırıcılar ve yarışmalar; tutar ve tarih yalnızca kaynakta yazıyorsa",
      en: "Matching grants, accelerators and competitions; amounts and deadlines only when the source states them",
    },
    available: true,
  },
  {
    name: { tr: "SWOT ve risk matrisi", en: "SWOT and risk matrix" },
    note: {
      tr: "Güçlü ve zayıf yönler, fırsatlar ve tehditler; önce neyle ilgilenmen gerektiği",
      en: "Strengths and weaknesses, opportunities and threats; what to act on first",
    },
    available: true,
  },
  {
    name: { tr: "Deep analiz", en: "Deep analysis" },
    note: {
      tr: "Her bulgunun kaynakta yazan cümlesi ve müşteri görüşme soruları",
      en: "The exact sentence behind each finding and customer interview questions",
    },
    available: true,
  },
  {
    name: { tr: "PDF rapor", en: "PDF report" },
    note: { tr: "Tüm bulgular tek raporda, indirilebilir", en: "All findings in one downloadable report" },
    available: true,
  },
  {
    name: { tr: "Patent ön araştırması", en: "Patent pre-search" },
    note: {
      tr: "Deep analizde fikrine benzeyen patentler ve başvurular; hukuki görüş değildir",
      en: "In Deep analysis, patents and applications similar to your idea; not legal advice",
    },
    available: true,
  },
];
