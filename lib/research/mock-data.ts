/**
 * DEMO / MOCK DATA — NOT REAL RESEARCH.
 *
 * Every competitor below is fictional. Names, prices and features are invented
 * for the Week 1 interface prototype. All source links point to example.com,
 * a domain reserved for documentation. Replace this module with a real
 * provider (see lib/research/providers) once the AI backend is ready.
 */
import type { Competitor } from "./types";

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

export const MOCK_MISSING_DATA: string[] = [
  "Rakiplerin pazar payı verileri (demo modunda araştırılmadı)",
  "Demo Rakip C için fiyatlandırma bilgisi bulunamadı",
  "Kullanıcı yorumları ve puanları (gerçek araştırma ile eklenecek)",
];
