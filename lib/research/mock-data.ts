/**
 * DEMO / MOCK DATA — NOT REAL RESEARCH.
 *
 * Every competitor below is fictional. Names, prices and features are invented
 * for the Week 1 interface prototype. All source links point to example.com,
 * a domain reserved for documentation. Replace this module with a real
 * provider (see lib/research/providers) once the AI backend is ready.
 */
import type { Competitor, MarketFinding, MarketResearchResult } from "./types";

export const MOCK_COMPETITORS: Competitor[] = [
  {
    id: "demo-competitor-a",
    name: "Demo Rakip A",
    description:
      "Kurgusal örnek: Görüntü tanıma ile kullanıcıların fotoğraf yükleyerek sorun tespiti yapabildiği mobil uygulama.",
    mainFeatures: [
      "Fotoğraftan otomatik tespit",
      "Topluluk forumu",
      "Bakım hatırlatıcıları",
    ],
    pricing: { model: "freemium", details: "Ücretsiz temel sürüm, premium aylık abonelik (örnek)" },
    sources: [
      { title: "Örnek kaynak — ürün sayfası", url: "https://example.com/demo-rakip-a" },
    ],
    verification: "unverified",
  },
  {
    id: "demo-competitor-b",
    name: "Demo Rakip B",
    description:
      "Kurgusal örnek: Kurumsal müşterilere yönelik, sensör verisi ve yapay zekâ ile izleme yapan B2B platform.",
    mainFeatures: [
      "Sensör entegrasyonu",
      "Yönetim paneli ve raporlama",
      "Uzman danışmanlık",
    ],
    pricing: { model: "enterprise", details: "Teklif üzerine fiyatlandırma (örnek)" },
    sources: [
      { title: "Örnek kaynak — şirket web sitesi", url: "https://example.com/demo-rakip-b" },
      { title: "Örnek kaynak — basın bülteni", url: "https://example.com/demo-rakip-b/basin" },
    ],
    verification: "unverified",
  },
  {
    id: "demo-competitor-c",
    name: "Demo Rakip C",
    description:
      "Kurgusal örnek: Çiftçilere yönelik, çevrimdışı kullanım odaklı basit bir mobil uygulama.",
    mainFeatures: ["Çevrimdışı çalışma", "Yerel dil desteği", "Basit arayüz"],
    pricing: null,
    sources: [
      { title: "Örnek kaynak — uygulama mağazası sayfası", url: "https://example.com/demo-rakip-c" },
    ],
    verification: "unverified",
  },
];

/** Fictional competitor weaknesses (demo). */
export const MOCK_GAPS: MarketFinding[] = [
  {
    text: "Kurgusal örnek: Demo Rakip A internet olmadan çalışmıyor.",
    sources: [{ title: "Örnek kaynak — ürün sayfası", url: "https://example.com/demo-rakip-a" }],
  },
  { text: "Kurgusal örnek: Hiçbir rakip yerel dil desteği sunmuyor.", sources: [] },
];

export const MOCK_MISSING_DATA: string[] = [
  "Rakiplerin pazar payı verileri (demo modunda araştırılmadı)",
  "Demo Rakip C için fiyatlandırma bilgisi bulunamadı",
  "Kullanıcı yorumları ve puanları (gerçek araştırma ile eklenecek)",
];

/**
 * Fictional market research for the demo. Every segment, finding and figure is
 * invented; the two market-size entries deliberately differ in scope and year
 * to show that such figures are never combined. One finding has no source to
 * show how a missing source is displayed.
 */
const DEMO_REPORT = { title: "Örnek kaynak — pazar raporu", url: "https://example.com/demo-pazar-raporu" };
const DEMO_SURVEY = { title: "Örnek kaynak — kullanıcı anketi", url: "https://example.com/demo-anket" };
const DEMO_NEWS = { title: "Örnek kaynak — sektör haberi", url: "https://example.com/demo-haber" };

export const MOCK_MARKET: MarketResearchResult = {
  status: "partial",
  summary:
    "Kurgusal örnek: Bu bölümdeki bilgiler arayüzü göstermek için uydurulmuştur ve gerçek bir pazar araştırması değildir.",
  segments: [
    {
      name: "Demo Segment: küçük ölçekli çiftçiler",
      description: "Kurgusal örnek: Sınırlı arazide çalışan, akıllı telefon kullanan üreticiler.",
      sources: [DEMO_SURVEY],
    },
    {
      name: "Demo Segment: tarım kooperatifleri",
      description: "Kurgusal örnek: Üyeleri adına teknoloji satın alan, toplu karar veren yapılar.",
      sources: [DEMO_REPORT],
    },
  ],
  needs: [
    { text: "Kurgusal örnek: Hastalığın erken evrede fark edilmesi.", sources: [DEMO_SURVEY] },
    { text: "Kurgusal örnek: Yerel dilde ve çevrimdışı kullanılabilen araçlar.", sources: [DEMO_REPORT] },
  ],
  trends: [
    { text: "Kurgusal örnek: Tarımda akıllı telefon kullanımının artması.", sources: [DEMO_NEWS] },
    { text: "Kurgusal örnek: Kamu destekli dijital tarım programları.", sources: [DEMO_REPORT, DEMO_NEWS] },
  ],
  opportunities: [
    { text: "Kurgusal örnek: Kooperatifler üzerinden toplu satış.", sources: [DEMO_REPORT] },
  ],
  barriers: [
    { text: "Kurgusal örnek: Köylerde zayıf internet bağlantısı.", sources: [DEMO_SURVEY] },
    { text: "Kurgusal örnek: Müşteri edinme maliyetinin yüksek olması.", sources: [] },
  ],
  risks: [
    { text: "Kurgusal örnek: Çiftçilerin ödeme yapma istekliliği belirsiz.", sources: [DEMO_SURVEY] },
    { text: "Kurgusal örnek: Güçlü bir rakibin ücretsiz sürüm sunması.", sources: [] },
  ],
  marketSize: [
    {
      value: "Kurgusal 1,2 milyar ₺",
      scope: "Demo kapsamı: Türkiye, tarım mobil uygulamaları",
      period: "2024 (kurgusal)",
      growth: "Yıllık %9 (kurgusal)",
      sources: [DEMO_REPORT],
    },
    {
      value: "Kurgusal 480 milyon ₺",
      scope: "Demo kapsamı: Türkiye, yalnızca bitki sağlığı uygulamaları",
      period: "2023 (kurgusal)",
      growth: null,
      sources: [DEMO_NEWS],
    },
  ],
  missingData: [
    "1 bulgu için web kaynağı bulunamadı",
    "Pazar büyüklüğü için güncel (2025) rakam bulunamadı (demo modunda araştırılmadı)",
  ],
};
