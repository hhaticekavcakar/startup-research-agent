/**
 * DEMO / MOCK DATA — NOT REAL RESEARCH.
 *
 * Every competitor below is fictional. Names, prices and features are invented
 * for the Week 1 interface prototype. All source links point to example.com,
 * a domain reserved for documentation. Replace this module with a real
 * provider (see lib/research/providers) once the AI backend is ready.
 */
import type {
  Competitor,
  GrantResearchResult,
  MarketFinding,
  InterviewQuestion,
  MarketResearchResult,
  SwotAnalysis,
} from "./types";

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
    revenue: {
      kind: "reported",
      value: "12 milyon TL (örnek)",
      year: "2025",
      sourceHost: "example.com",
      sources: [{ title: "Örnek kaynak — basın haberi", url: "https://example.com/demo-rakip-a/ciro" }],
    },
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
    revenue: {
      kind: "estimate",
      value: "4,5 milyon USD (örnek)",
      year: null,
      sourceHost: "example.com",
      sources: [{ title: "Örnek kaynak — şirket veri sitesi tahmini", url: "https://example.com/demo-rakip-b/tahmin" }],
    },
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
    revenue: null,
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

/**
 * Fictional grant programs for the demo. Names, amounts and dates are invented
 * (never real program names). One program has no amount and one is marked
 * "possibly closed" to show how those states are displayed.
 */
const DEMO_CALL = { title: "Örnek kaynak — destek programı çağrısı", url: "https://example.com/demo-hibe-cagrisi" };
const DEMO_ACCELERATOR = { title: "Örnek kaynak — hızlandırıcı programı", url: "https://example.com/demo-hizlandirici" };
const DEMO_CONTEST = { title: "Örnek kaynak — girişim yarışması", url: "https://example.com/demo-yarisma" };

export const MOCK_GRANT: GrantResearchResult = {
  status: "completed",
  summary:
    "Kurgusal örnek: Bu bölümdeki programlar arayüzü göstermek için uydurulmuştur; gerçek hibe veya destek programı değildir.",
  programs: [
    {
      name: "Demo Girişim Hibesi",
      provider: "Kurgusal Kalkınma Kurumu",
      kind: "grant",
      amount: "Kurgusal 500.000 ₺",
      deadline: "Sürekli açık (kurgusal)",
      eligibility: "Kurgusal örnek: Kuruluşunun ilk iki yılındaki teknoloji girişimleri.",
      fit: "Kurgusal örnek: Fikir, programın desteklediği dijital tarım alanında.",
      possiblyClosed: false,
      sources: [DEMO_CALL],
    },
    {
      name: "Demo Öğrenci Hızlandırıcısı",
      provider: "Kurgusal Üniversite Teknoparkı",
      kind: "accelerator",
      amount: null,
      deadline: "15 Mart 2099 (kurgusal)",
      eligibility: "Kurgusal örnek: Lisans ve yüksek lisans öğrencilerinden oluşan ekipler.",
      fit: "Kurgusal örnek: Öğrenci ekiplerinin mobil uygulama fikirlerini destekliyor.",
      possiblyClosed: false,
      sources: [DEMO_ACCELERATOR],
    },
    {
      name: "Demo İnovasyon Yarışması",
      provider: "Kurgusal Teknoloji Vakfı",
      kind: "competition",
      amount: "Kurgusal 100.000 ₺ ödül",
      deadline: "1 Şubat 2020 (kurgusal)",
      eligibility: "Kurgusal örnek: Erken aşama girişimler.",
      fit: "Kurgusal örnek: Tarım teknolojisi kategorisi var.",
      possiblyClosed: true,
      sources: [DEMO_CONTEST],
    },
  ],
  missingData: ["Demo Öğrenci Hızlandırıcısı için destek tutarı bulunamadı (demo modunda araştırılmadı)"],
};

/**
 * Fictional SWOT + Opportunity & Risk Matrix for the demo (Week 5). Every
 * item is invented; the sources are the same example.com demo links.
 */
export const MOCK_ANALYSIS: SwotAnalysis = {
  summary:
    "Kurgusal örnek: Bu SWOT ve risk matrisi arayüzü göstermek için uydurulmuştur; gerçek bir analiz değildir.",
  strengths: [
    { text: "Kurgusal örnek: Fikir, rakiplerin sunmadığı yerel dil desteğini sunabilir.", sources: [DEMO_SURVEY] },
    { text: "Kurgusal örnek: Çevrimdışı çalışması, internetin zayıf olduğu köylerde avantaj sağlar.", sources: [DEMO_REPORT] },
  ],
  weaknesses: [
    { text: "Kurgusal örnek: Demo Rakip A daha geniş bir özellik setiyle pazarda zaten var.", sources: [DEMO_REPORT] },
  ],
  opportunities: [
    {
      text: "Kurgusal örnek: Tarımda akıllı telefon kullanımı artıyor.",
      sources: [DEMO_NEWS],
      impact: "high",
      likelihood: "high",
      reason: "Kurgusal örnek: Kaynak bunun şu an yaşandığını söylüyor ve talebi doğrudan etkiler.",
    },
    {
      text: "Kurgusal örnek: Kamu destekli dijital tarım programlarına başvurulabilir.",
      sources: [DEMO_CALL],
      impact: "medium",
      likelihood: "medium",
      reason: "Kurgusal örnek: Destek maliyeti azaltır ama fikri tek başına belirlemez.",
    },
  ],
  threats: [
    {
      text: "Kurgusal örnek: Köylerdeki zayıf internet bağlantısı kullanımı sınırlayabilir.",
      sources: [DEMO_SURVEY],
      impact: "high",
      likelihood: "medium",
      reason: "Kurgusal örnek: Anket bunu yaygın bir sorun olarak anlatıyor.",
    },
    {
      text: "Kurgusal örnek: Çiftçilerin ödeme yapma isteği belirsiz.",
      sources: [DEMO_SURVEY],
      impact: "medium",
      likelihood: "low",
      reason: "Kurgusal örnek: Kaynak yalnızca bir olasılık olarak anıyor.",
    },
  ],
  basedOn: ["competitor", "market", "grant"],
};

/**
 * Deep Analysis demo: pretend search result text of a few demo sources, so the
 * demo shows verbatim quotes. Fictional, like everything in this file.
 */
export const MOCK_SNIPPETS: Record<string, string> = {
  "https://example.com/demo-rakip-a":
    "Kurgusal örnek kaynak metni. Demo Rakip A, kullanıcıların fotoğraf yükleyerek sorun tespiti yapabildiği bir mobil uygulamadır. Uygulama internet olmadan çalışmıyor; çevrimdışı mod henüz yok. Topluluk forumu ve bakım hatırlatıcıları ücretsiz sürümde de var.",
  "https://example.com/demo-anket":
    "Kurgusal anket özeti. Katılımcıların çoğu hastalığın erken evrede fark edilmesini en önemli ihtiyaç olarak gösterdi. Köylerde zayıf internet bağlantısı, uygulamaların kullanımını zorlaştırıyor. Çiftçilerin ödeme yapma istekliliği ise belirsiz kaldı.",
  "https://example.com/demo-pazar-raporu":
    "Kurgusal pazar raporu. Yerel dilde ve çevrimdışı kullanılabilen araçlara talep artıyor. Kooperatifler üzerinden toplu satış, küçük üreticilere ulaşmanın en hızlı yolu olarak öne çıkıyor. Kamu destekli dijital tarım programları da yaygınlaşıyor.",
  "https://example.com/demo-haber":
    "Kurgusal sektör haberi. Tarımda akıllı telefon kullanımının artması, dijital araçların benimsenmesini hızlandırıyor.",
};

const DEMO_SURVEY_Q = { title: "Örnek kaynak — kullanıcı anketi", url: "https://example.com/demo-anket" };

/** Deep Analysis demo: customer interview questions. Fictional. */
export const MOCK_INTERVIEW: InterviewQuestion[] = [
  {
    question: "Kurgusal örnek: Bitkide bir hastalığı en son ne zaman fark ettiniz ve o an ne yaptınız?",
    basedOn: "Kurgusal örnek: Hastalığın erken evrede fark edilmesi.",
    sources: [DEMO_SURVEY_Q],
  },
  {
    question: "Kurgusal örnek: Hastalığı teşhis etmek için şu an hangi uygulamaları veya kimleri kullanıyorsunuz?",
    basedOn: "Demo Rakip A: Kurgusal örnek: Görüntü tanıma ile kullanıcıların fotoğraf yükleyerek sorun tespiti yapabildiği mobil uygulama.",
    sources: [{ title: "Örnek kaynak — ürün sayfası", url: "https://example.com/demo-rakip-a" }],
  },
  {
    question: "Kurgusal örnek: Tarlada internet yokken bir bilgiye en son ihtiyaç duyduğunuzda nasıl çözdünüz?",
    basedOn: "Kurgusal örnek: Köylerde zayıf internet bağlantısı.",
    sources: [DEMO_SURVEY_Q],
  },
  {
    question: "Kurgusal örnek: Geçen sezon ilaç ve danışmanlık için ne kadar harcadınız?",
    basedOn: "Kurgusal örnek: Çiftçilerin ödeme yapma istekliliği belirsiz.",
    sources: [DEMO_SURVEY_Q],
  },
  {
    question: "Kurgusal örnek: Kooperatifiniz en son hangi teknolojiyi satın aldı ve bu kararı kim verdi?",
    basedOn: "Kurgusal örnek: Kooperatifler üzerinden toplu satış.",
    sources: [{ title: "Örnek kaynak — pazar raporu", url: "https://example.com/demo-pazar-raporu" }],
  },
];
