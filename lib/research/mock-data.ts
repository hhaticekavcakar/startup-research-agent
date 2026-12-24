/**
 * SAMPLE REPORT — real research, prepared by hand.
 *
 * One fixed idea (second-hand textbooks on campus), researched on
 * 17 December 2026 from public web pages; every finding links to its page.
 * It is shown for every sample request, whatever the visitor typed, so the
 * report carries its own idea (SAMPLE_IDEA) and date. Prices, dates and apps
 * change: re-check the sources when updating this file.
 */
import type {
  Competitor,
  FeasibilityReport,
  GrantResearchResult,
  InterviewQuestion,
  MarketFinding,
  MarketResearchResult,
  PatentResearchResult,
  SourceLink,
  SwotAnalysis,
} from "./types";

export const SAMPLE_IDEA =
  "Üniversite öğrencilerinin ikinci el ders kitaplarını kampüs içinde alıp satabildiği bir pazaryeri uygulaması kurmak istiyorum.";

/** The day the sample was researched. */
export const SAMPLE_DATE = "2026-12-17T12:00:00.000Z";

export const SAMPLE_SUMMARY =
  "İkinci el ders kitabı için talep gerçek: öğrenciler fiyatlar yüzünden kitap alamıyor ya da fotokopiye yöneliyor. Ama kampüse özel en az beş uygulama aynı öğrencilere sesleniyor. Hepsi genel eşya satıyor; derse göre doğru kitabı bulmaya odaklanan birini görmedik.";

const SRC = {
  unip: { title: "Ünipazarı — resmî site", url: "https://unipazari.com/" },
  unigo: { title: "UniGo — resmî site", url: "https://www.unigoasu.com/" },
  esinti: { title: "Esinti — App Store sayfası", url: "https://apps.apple.com/us/app/esinti/id6831756020" },
  unimarket: { title: "UniMarket — App Store sayfası", url: "https://apps.apple.com/us/app/unimarket/id6752544491" },
  kampusx: { title: "KampüsX — resmî site", url: "https://kampusx.app/" },
  dolap: { title: "Ticimax — Dolap komisyon oranları", url: "https://www.ticimax.com/blog/dolap-komisyon-oranlari" },
  senden: { title: "SendenBenden — App Store sayfası", url: "https://apps.apple.com/tr/app/sendenbenden/id6510969423" },
  forum: { title: "DonanımHaber — ikinci el kitap konusu (2024)", url: "https://forum.donanimhaber.com/okunmus-2-el-kitaplari-hangi-siteden-alabilirim--158681849" },
  sabanci: { title: "gazeteSU — Salgitsin haberi (2020)", url: "https://gazetesu.sabanciuniv.edu/en/student-develops-online-platform-second-hand-selling-universities" },
  bianet: { title: "Bianet — öğrenciler ders kitaplarına ulaşamıyor (2022)", url: "https://bianet.org/haber/universite-ogrencileri-temel-ders-kitaplarina-ulasamiyor-269323" },
  evrensel: { title: "Evrensel — İÜ hazırlık kitapları (Ekim 2026)", url: "https://www.evrensel.net/haber/6004936/iu-de-hazirlik-kitaplari-cep-yakiyor-ogrenci-ucuz-kitap-almasin-diye-kod-oyunu" },
  kdk: { title: "Memurlar.net — KDK ders kitabı kararı (Nisan 2026)", url: "https://www.memurlar.net/haber/1163785/kdk-dan-16-bin-tl-lik-universite-ders-kitabi-icin-tavsiye-karari.html" },
  trt: { title: "TRT Haber — YÖK öğrenci sayıları (2025)", url: "https://www.trthaber.com/haber/egitim/yuksekogretimde-67-milyon-ogrenci-egitim-goruyor-925192.html" },
  eko: { title: "Ekonomist — ikinci el pazarı", url: "https://www.ekonomist.com.tr/makale/ikinci-el-in-altin-cagi-63204" },
  itu: { title: "İTÜ Çekirdek — 2027 başvuruları", url: "https://basvuru.itucekirdek.com/tr" },
  bigg: { title: "TÜBİTAK — BiGG Yatırım 2026-2 çağrısı", url: "https://tubitak.gov.tr/tr/duyuru/turkiyenin-ilk-yatirim-tabanli-girisimcilik-destek-programi-olan-bigg-yatirim-programinin-2026-2-cagrisi-acildi" },
  kosgeb: { title: "Türkgün — KOSGEB destek şartları (Kasım 2026)", url: "https://www.turkgun.com/ekonomi/kosgeb-225-milyon-tl-girisimci-destegi-basvuru/417317" },
  patent1: { title: "US8498907B1 — Google Patents", url: "https://patents.google.com/patent/US8498907B1/en" },
  patent2: { title: "US20070033112A1 — Google Patents", url: "https://patents.google.com/patent/US20070033112A1/en" },
  patent3: { title: "US20160343053A1 — Google Patents", url: "https://patents.google.com/patent/US20160343053A1/en" },
} satisfies Record<string, SourceLink>;

/** True from the day after `date`, so an old deadline is never shown as open. */
const isPast = (date: string) => Date.now() > Date.parse(date) + 24 * 60 * 60 * 1000;

/** The first five are shown in Quick, all eight in Deep. */
export const MOCK_COMPETITORS: Competitor[] = [
  {
    id: "sample-unipazari",
    name: "Ünipazarı",
    description: "Öğrenciler için ikinci el pazar yerini kampüs etkinlikleri, işletme sayfaları ve üniversite kulüpleriyle tek uygulamada birleştiriyor.",
    mainFeatures: ["Ders kitabı kategorisi", "Konuma göre ilan arama", "Öğrenci doğrulaması ve uygulama içi mesajlaşma"],
    pricing: { model: "freemium", details: "Doğrulanmış öğrenciye ayda 30 ilan ücretsiz; ek haklar için ücretli planlar var" },
    sources: [SRC.unip],
    verification: "unverified",
  },
  {
    id: "sample-unigo",
    name: "UniGo",
    description: "Öğrencilerin ders kitaplarını ve kampüs eşyalarını para kullanmadan takas ettiği platform.",
    mainFeatures: ["Ders kitabı ve laboratuvar önlüğü takası", "Belirlenmiş kampüs teslim noktaları", "Öğrenci e-postasıyla doğrulama"],
    pricing: { model: "free", details: "Kargo ve komisyon yok" },
    sources: [SRC.unigo],
    verification: "unverified",
  },
  {
    id: "sample-esinti",
    name: "Esinti",
    description: "Yurtta ve kampüste yaşayan öğrencilere özel, kimliği gizli tutan ikinci el pazaryeri.",
    mainFeatures: ["Kitap, giyim, ev aleti ve elektronik ilanları", "Yalnızca .edu.tr e-postasıyla kayıt", "Satıcı puanlama"],
    pricing: { model: "free", details: "Komisyon bilgisi bulunamadı" },
    sources: [SRC.esinti],
    verification: "unverified",
  },
  {
    id: "sample-unimarket",
    name: "UniMarket",
    description: "Üniversite e-postasıyla girilen, kampüs içi alışverişe odaklı ilan uygulaması.",
    mainFeatures: ["Kendi üniversitendeki ilanları filtreleme", "Anlık mesajlaşma", "Favoriler"],
    pricing: { model: "free", details: "Komisyon bilgisi bulunamadı" },
    sources: [SRC.unimarket],
    verification: "unverified",
  },
  {
    id: "sample-kampusx",
    name: "KampüsX",
    description: "Öğrencilerin ikinci el ürünleri sattığı ve takas ettiği, konum bazlı pazar yeri.",
    mainFeatures: ["Satış ve takas birlikte", "Anlık mesajlaşma", "Konum bazlı alışveriş"],
    pricing: null,
    sources: [SRC.kampusx],
    verification: "unverified",
  },
  {
    id: "sample-dolap",
    name: "Dolap",
    description: "Trendyol'a ait, geniş kitleli genel ikinci el alışveriş uygulaması.",
    mainFeatures: ["Geniş kullanıcı kitlesi", "Alıcı öder kargo seçeneği"],
    pricing: { model: "unknown", details: "Komisyon: 100–249 TL arası ürünlerde 9,99 TL, 500–3.499 TL arasında %5" },
    sources: [SRC.dolap, SRC.eko],
    verification: "unverified",
  },
  {
    id: "sample-sendenbenden",
    name: "SendenBenden",
    description: "Giyimden elektroniğe ve kitaba kadar her ürüne açık genel ikinci el uygulaması.",
    mainFeatures: ["Satıcıyla doğrudan mesajlaşma", "Kendi mağazanı oluşturma"],
    pricing: { model: "free", details: "Komisyon bilgisi bulunamadı" },
    sources: [SRC.senden],
    verification: "unverified",
  },
  {
    id: "sample-nadirkitap",
    name: "Nadir Kitap",
    description: "Sahafların kitap sattığı site; forumda en çok önerilen ikinci el kitap adresi.",
    mainFeatures: ["Sahaflardan geniş kitap seçkisi", "Kargoyla teslim"],
    pricing: null,
    sources: [SRC.forum],
    verification: "unverified",
  },
];

export const MOCK_GAPS: MarketFinding[] = [
    { text: "İncelediğimiz kampüs uygulamaları her eşyayı satıyor; tanıtımlarında ders koduna ya da ISBN'e göre kitap arama görmedik.", sources: [SRC.unip, SRC.unimarket, SRC.esinti] },
    { text: "Nadir Kitap'ta kargo ücretini alıcı ödüyor; kullanıcılar bunu pahalı buluyor.", sources: [SRC.forum] },
];

export const MOCK_MISSING_DATA: string[] = [
  "Rakiplerin kullanıcı sayıları ve pazar payları bulunamadı",
  "KampüsX ve Nadir Kitap için komisyon bilgisi bulunamadı",
  "Rakiplerin ciroları bu örnekte araştırılmadı",
];

export const MOCK_MARKET: MarketResearchResult = {
  status: "completed",
  summary: "Türkiye'de örgün öğretimde 3,7 milyon öğrenci var ve ders kitabı fiyatları öğrencileri ikinci ele yönlendiriyor. Talep gerçek, ama kampüse özel birkaç uygulama bu alana çoktan girdi. Fark yaratacak nokta genel eşya değil, doğru kitabı doğru derste bulmak.",
  segments: [
    { name: "Kitabı zorunlu olan lisans öğrencileri", description: "Her dönem başında belirli ders kitaplarını bulması gereken öğrenciler. Örgün lisansta 2,57 milyon öğrenci var.", sources: [SRC.trt] },
    { name: "Hazırlık sınıfı öğrencileri", description: "Pahalı yabancı dil setleri alan ve sonraki yıl onları kullanmayan öğrenciler.", sources: [SRC.evrensel] },
    { name: "Dönem sonunda kitabını elden çıkaranlar", description: "Okunmuş kitabını aynı şehirde elden satmak isteyenler; forumda bunu nereden yapabileceklerini soruyorlar.", sources: [SRC.forum] },
  ],
  needs: [
    { text: "Ders kitabına uygun fiyatla ulaşmak: öğrenciler fiyat yüzünden kitabı alamadan dönüyor ya da fotokopi çektiriyor.", sources: [SRC.bianet] },
    { text: "İkinci el kitabı kolay bulmak: satıcılar ikinci el bulmanın çok zor olduğunu söylüyor.", sources: [SRC.bianet] },
    { text: "Kitabı kargo ödemeden, aynı şehirde elden teslim almak.", sources: [SRC.forum] },
  ],
  trends: [
    { text: "İkinci el e-ticaret büyüyor: 2025–2029 arasında yılda yüzde 12 büyüme bekleniyor.", sources: [SRC.eko] },
    { text: "Kampüse özel, öğrenci e-postasıyla girilen uygulamalar çoğalıyor: Esinti'nin ilk sürümü Kasım 2026'da çıktı.", sources: [SRC.esinti, SRC.unimarket] },
    { text: "Bazı derslerde kitaplar kişiye özel dijital kodla satılıyor.", sources: [SRC.evrensel, SRC.kdk] },
  ],
  opportunities: [
    { text: "Ders ve dönem bazlı kitap eşleştirme, genel eşya satan rakiplerden ayrışmanın en net yolu.", sources: [SRC.unip, SRC.unimarket] },
    { text: "Kargo şikâyeti, kampüs içinde elden teslimi güçlü bir vaade dönüştürüyor.", sources: [SRC.forum] },
  ],
  barriers: [
    { text: "Alıcı ve satıcıyı aynı anda toplamak gerekiyor; beş kampüs uygulaması aynı öğrencilere sesleniyor.", sources: [SRC.unip, SRC.unigo, SRC.esinti] },
    { text: "UniGo takası ücretsiz ve komisyonsuz sunduğu için komisyon almak zor olabilir.", sources: [SRC.unigo] },
  ],
  risks: [
    { text: "Kişiye özel kodlu kitaplar ikinci el satışı doğrudan engelliyor.", sources: [SRC.evrensel, SRC.kdk] },
    { text: "Benzer bir platform olan Salgitsin 2020'de 500 kullanıcıyı geçti, ama haberdeki App Store bağlantısı artık açılmıyor.", sources: [SRC.sabanci] },
  ],
  marketSize: [
    {
      value: "1,63 milyar dolar",
      scope: "Türkiye, tüm ikinci el e-ticaret (yalnızca kitap değil)",
      period: "2024",
      growth: "2025–2029 arası yılda %12 (tahmin)",
      sources: [SRC.eko],
    },
    {
      value: "9 milyar 800 milyon TL",
      scope: "Türkiye, Ticaret Bakanlığı'na göre ikinci el satış işlem hacmi",
      period: "2024",
      growth: null,
      sources: [SRC.eko],
    },
  ],
  missingData: ["Yalnızca ikinci el ders kitabı pazarının büyüklüğü bulunamadı"],
};

export const MOCK_GRANT: GrantResearchResult = {
  status: "completed",
  summary: "Fikre en uygun açık program İTÜ Çekirdek'in Pazaryeri & Platformlar dikeyi. TÜBİTAK BiGG ve KOSGEB'in 2026 dönemleri kapandı; yeni takvimlerini takip et.",
  programs: [
    {
      name: "İTÜ Çekirdek — Pazaryeri & Platformlar 2027",
      provider: "İTÜ Çekirdek Kuluçka Merkezi",
      kind: "accelerator",
      amount: null,
      deadline: "3 Ocak 2027",
      eligibility: "Dijital pazar yeri ve platform geliştiren, teknoloji odaklı girişimler.",
      fit: "Fikir bir öğrenci pazaryeri; program tam olarak bu alanı destekliyor.",
      possiblyClosed: isPast("2027-01-03"),
      sources: [SRC.itu],
    },
    {
      name: "TÜBİTAK BiGG Yatırım Programı (1812) 2026-2",
      provider: "TÜBİTAK",
      kind: "other",
      amount: "%3 hisse karşılığında 1.350.000 TL yatırım",
      deadline: "30 Eylül 2026",
      eligibility: "Uygulayıcı kuruluşların hızlandırma aşamasını tamamlayan girişimciler.",
      fit: "Teknoloji tabanlı erken aşama fikirler için. Hızlandırma programları 2028'e kadar sürüyor.",
      possiblyClosed: true,
      sources: [SRC.bigg],
    },
    {
      name: "KOSGEB Girişimci Destek Programı — İş Geliştirme Desteği",
      provider: "KOSGEB",
      kind: "loan",
      amount: "2.250.000 TL'ye kadar, geri ödemeli (genç girişimciye +250.000 TL)",
      deadline: "31 Ekim 2026 (2027 takvimi açıklanmadı)",
      eligibility: "KOSGEB'in desteklediği sektörlerde kurulmuş işletmeler.",
      fit: "Şirketi kurduktan sonra yazılım ve personel giderlerini karşılayabilir.",
      possiblyClosed: true,
      sources: [SRC.kosgeb],
    },
  ],
  missingData: ["İTÜ Çekirdek için nakit destek tutarı başvuru sayfasında bulunamadı"],
};

/**
 * Similar patents, read on 24 December 2026 from their Google Patents pages
 * (number, inventors, publication date and legal status as shown there).
 */
export const MOCK_PATENT: PatentResearchResult = {
  status: "completed",
  summary: "Öğrenciler arasında ders kitabı satışı ve takası daha önce patentlerde anlatılmış. Sayfalarına göre bu üçünün hiçbiri bugün geçerli değil.",
  patents: [
    {
      title: "Method, medium, and system for an online textbook exchange",
      number: "US8498907B1",
      owner: "Luai Ali Alsadiq, Rafid Ali Alsadiq",
      date: "30 Temmuz 2013",
      status: "ended",
      about: "Satıcının girdiği ders ve kitap bilgisini alıcının aradığıyla karşılaştırıp eşleşme puanı veren bir ders kitabı pazarı.",
      similarity: "Kitabı derse göre buluşturma fikri aynı. Puanlama yöntemi ona özgü.",
      sources: [SRC.patent1],
    },
    {
      title: "Internet textbook exchange",
      number: "US20070033112A1",
      owner: "Patrick Nagle, Will DeSantis",
      date: "8 Şubat 2007",
      status: "ended",
      about: "Öğrencilerin ISBN girerek kitap takas ettiği, her kitaba puan değeri veren bir sistem.",
      similarity: "Öğrenciler arası kitap değişimi ortak. Para yerine puan kullanması farklı.",
      sources: [SRC.patent2],
    },
    {
      title: "Book exchange platform, system and method for an electronic device",
      number: "US20160343053A1",
      owner: "Christopher Taylor Scott Domey",
      date: "24 Kasım 2016",
      status: "ended",
      about: "Kitap satma ve takas uygulaması: konuma göre arama ve aranan kitap çıkınca bildirim.",
      similarity: "Yakındaki kişiler arasında kitap satışı ortak. Ders koduna ya da kampüse özel değil.",
      sources: [SRC.patent3],
    },
  ],
  missingData: ["TÜRKPATENT kayıtlarında arama yapılmadı"],
};

export const MOCK_ANALYSIS: SwotAnalysis = {
  summary: "Talep kanıtlı ama alan boş değil. Genel bir kampüs pazarı yerine tek bir üniversitede, ders koduna göre kitap bulmayla başlamak en güçlü yol.",
  strengths: [
    { text: "Yalnızca ders kitabına odaklanmak, her eşyayı satan kampüs uygulamalarından daha net bir vaat.", sources: [SRC.unip, SRC.esinti] },
    { text: "Kampüs içi elden teslim, kargo ücretini ortadan kaldırıyor.", sources: [SRC.forum] },
  ],
  weaknesses: [
    { text: "Talep dönem başlarında yoğunlaşıyor; yılın kalanında kullanım düşebilir.", sources: [SRC.bianet] },
    { text: "Öğrenci doğrulaması ve mesajlaşma rakiplerde zaten var; tek başına fark yaratmaz.", sources: [SRC.unimarket, SRC.unip] },
    { text: "Kitabı derse göre eşleştirmek yeni bir fikir değil; benzeri daha önce bir patentte anlatılmış.", sources: [SRC.patent1] },
  ],
  opportunities: [
    {
      text: "Ders koduna göre kitap arama, incelediğimiz rakiplerin tanıtımında yok.",
      sources: [SRC.unip, SRC.unimarket],
      impact: "high",
      likelihood: "medium",
      reason: "Doğrudan fark yaratır; ama rakipler de hızla ekleyebilir.",
      actions: [
        "Tek bir bölümün zorunlu kitaplarını ders koduyla listele.",
        "O bölümden öğrencilere bu listeyle kitap arat, nerede takıldıklarını yaz.",
        "Rakip uygulamalarda aynı kitabı ara ve farkı not al.",
      ],
    },
    {
      text: "Artan kitap fiyatları öğrencileri ikinci ele yönlendiriyor.",
      sources: [SRC.bianet],
      impact: "high",
      likelihood: "high",
      reason: "Kitapçılar bunun yaşandığını söylüyor ve talebi doğrudan büyütüyor.",
      actions: [
        "Dönem başlamadan bir dersin kitabı için alıcı ve satıcı listesi topla.",
        "Kitabın yeni ve ikinci el fiyatını yan yana gösteren basit bir sayfa hazırla.",
      ],
    },
    {
      text: "İTÜ Çekirdek'in Pazaryeri & Platformlar dikeyi fikre doğrudan uyuyor.",
      sources: [SRC.itu],
      impact: "medium",
      likelihood: "medium",
      reason: "Mentorluk sağlar, ama kabul garantisi yok.",
      actions: [
        "Başvuru sayfasındaki son tarihi ve şartları kontrol et.",
        "Tek kampüslük denemenin sonucunu başvuruya kanıt olarak ekle.",
      ],
    },
  ],
  threats: [
    {
      text: "Aynı öğrencilere seslenen en az beş kampüs uygulaması var.",
      sources: [SRC.unip, SRC.unigo, SRC.esinti, SRC.unimarket],
      impact: "high",
      likelihood: "high",
      reason: "Hepsi bugün yayında ve ücretsiz kullanılabiliyor ya da indirilebiliyor.",
      actions: [
        "Bu uygulamalarda kendi kampüsün için kitap ilanı var mı, bak.",
        "Yalnızca ders kitabıyla ve tek bir kampüste başla.",
        "Bu uygulamaları kullanan öğrencilere kitap ararken neyin eksik kaldığını sor.",
      ],
    },
    {
      text: "Kişiye özel dijital kodlu kitaplar yeniden satılamıyor.",
      sources: [SRC.evrensel, SRC.kdk],
      impact: "high",
      likelihood: "medium",
      reason: "Şimdilik belirli derslerde görülüyor, ama yayılırsa arzı keser.",
      actions: [
        "Hedef bölümünde hangi derslerin kodlu kitap istediğini öğren.",
        "İlk listeni kod gerektirmeyen kitaplardan kur.",
      ],
    },
    {
      text: "Komisyonsuz takas sunan UniGo, gelir modelini zorlaştırabilir.",
      sources: [SRC.unigo],
      impact: "medium",
      likelihood: "medium",
      reason: "Öğrenciler ücretsiz seçeneği tercih edebilir.",
      actions: [
        "Satıştan komisyon almadan başla.",
        "Öğrencilere bugün kitap satarken neye para ödediklerini sor.",
        "Öne çıkan ilan gibi isteğe bağlı bir ücreti ayrıca dene.",
      ],
    },
  ],
  basedOn: ["competitor", "market", "grant", "patent"],
};

/**
 * Deep Analysis: passages copied word for word from the source pages.
 * The quote picker chooses from these; it never writes its own.
 */
export const MOCK_SNIPPETS: Record<string, string> = {
  [SRC.unip.url]:
    "Doğrulanmış öğrenciler ayda 30 ilanı ücretsiz yayınlar. Ders kitabından mini buzdolabına, bisikletten grafik tablete. Ünipazarı ile öğrenciler ikinci el eşyalarını alıp satar, kampüs etkinliklerini keşfeder ve etkinliklerde yeni arkadaşlar edinir, çevredeki işletmelerin sayfalarını ve kampanyalarını görür, üniversite kulüplerinin duyurularını takip eder.",
  [SRC.unigo.url]:
    "Ders kitapları, amfi notları, laboratuvar gereçleri ve elektronikleri kampüs içinde komisyonsuz takas edin. Kargo beklemeden, kampüsteki belirlenmiş kütüphane ve fakülte teslim noktalarında elden güvenle teslim alın.",
  [SRC.esinti.url]:
    "Esinti, yurtta ve kampüste yaşayan üniversite öğrencileri için tasarlanmış, doğrulanmış üyelere özel ikinci el pazaryeridir. Kayıt yalnızca .edu.tr uzantılı öğrenci e-postasıyla yapılır.",
  [SRC.unimarket.url]:
    "Sadece üniversite e-postası ile kayıt olabilen kullanıcılar sayesinde, güvenilir bir topluluk içinde alışveriş yapabilirsiniz. Kategorilere göre arama yapın, fiyat aralığı belirleyin veya sadece kendi üniversitenizdeki ilanları görüntüleyin.",
  [SRC.kampusx.url]:
    "KampüsX ile öğrenciler ikinci el ürünleri güvenle paylaşır, anlık mesajlaşır ve konum bazlı alışveriş ve takas yapar.",
  [SRC.dolap.url]:
    "Alıcı öder kargo seçeneği ve 2000 TL üstü ürünlerde sabit komisyon uygulanmaktadır.",
  [SRC.senden.url]:
    "Giyimden elektroniğe, mobilyadan kitaplara kadar geniş bir ürün yelpazesi.",
  [SRC.forum.url]:
    "Nadir kitap. Tek sorun kargo ücretleri pahalı ve sen ödüyorsun.",
  [SRC.sabanci.url]:
    "The platform launched at Sabancı University and quickly reached more than 500 users.",
  [SRC.bianet.url]:
    "okul kitaplarını almaya gelen üniversite öğrencileri, artan fiyatlar nedeniyle ya kitaplarını alamadan geri dönüyor ya da fotokopisini çektirmek zorunda kalıyor. İkinci el bulmak çok zor, bütün öğrenciler ikinci ele yöneliyor.",
  [SRC.evrensel.url]:
    "Böylece her öğrenci kitapları, üniversitenin kendi anlaştığı kitabevi üzerinden almak zorunda kalacak.",
  [SRC.trt.url]:
    "Örgün öğretimde kayıtlı 3 milyon 714 bin 449 öğrencinin 2 milyon 571 bin 297'si lisans, 1 milyon 143 bin 152'si ön lisans programlarında bulunuyor.",
  [SRC.eko.url]:
    "2024 yılı itibarıyla Türkiye’deki ikinci el e-ticaret pazarı büyüklüğü 1,63 milyar dolara ulaştı. 2025–2029 arasındaki dönem için de yüzde 12 büyüyeceği ifade ediliyor.",
  [SRC.itu.url]:
    "dijital pazar yerleri ve platformlar sunarak geniş bir yelpazede ürün ve hizmet alışverişine yönelik inovatif ve teknoloji odaklı çözümler üretiyorsa hemen başvur!",
  [SRC.bigg.url]:
    "TÜBİTAK BiGG Fonu tarafından %3 hisse karşılığında 1.350.000 TL yatırım yapılacaktır.",
  [SRC.kosgeb.url]:
    "KOSGEB'in yenilenen programında İş Geliştirme Desteği üst limiti 2 milyon 250 bin TL olarak belirlendi. Destek oranı yüzde 80 olarak uygulanıyor ve bu destek geri ödemeli olarak sağlanıyor.",
};

export const MOCK_INTERVIEW: InterviewQuestion[] = [
  {
    question: "Son aldığın ders kitabını nereden, ne kadara aldın?",
    basedOn: "Ders kitabına uygun fiyatla ulaşmak",
    sources: [SRC.bianet],
  },
  {
    question: "Geçen dönemin kitaplarına ne oldu: sattın mı, verdin mi, hâlâ rafta mı?",
    basedOn: "Dönem sonunda kitabını elden çıkaranlar",
    sources: [SRC.forum],
  },
  {
    question: "İkinci el kitap ararken en son hangi uygulamayı ya da grubu kullandın? Sonunda kitabı bulabildin mi?",
    basedOn: "İkinci el kitabı kolay bulmak",
    sources: [SRC.bianet],
  },
  {
    question: "Kod gerektiren bir kitabı almak zorunda kaldığında ne yaptın?",
    basedOn: "Kişiye özel kodlu kitaplar ikinci el satışı engelliyor",
    sources: [SRC.evrensel],
  },
  {
    question: "Kampüste tanımadığın birinden en son ne aldın, teslimatı nasıl yaptınız?",
    basedOn: "Kampüs içinde elden teslim",
    sources: [SRC.unigo],
  },
];

export const MOCK_FEASIBILITY: FeasibilityReport = {
  verdict: "conditional",
  verdictReason: {
    text: "Talep gerçek, ama aynı öğrencilere seslenen kampüs uygulamaları var; fikir ancak kitaba odaklanıp ayrışırsa tutar.",
    sources: [SRC.bianet, SRC.unip, SRC.unigo, SRC.esinti],
  },
  conditions: [
    { text: "Öğrenciler ders koduna göre kitap aramayı, bugün kullandıkları uygulamalardan daha kolay bulmalı.", sources: [SRC.unip, SRC.unimarket] },
    { text: "İlk kampüste alıcı ve satıcı aynı dönem başında bir araya gelmeli.", sources: [SRC.unip, SRC.unigo, SRC.esinti] },
    { text: "Hedef derslerdeki kitapların çoğu kişiye özel kod gerektirmemeli.", sources: [SRC.evrensel, SRC.kdk] },
  ],
  market: [
    { text: "Öğrenciler fiyat yüzünden kitabı alamıyor ya da fotokopi çektiriyor; ikinci ele ihtiyaç var.", sources: [SRC.bianet] },
    { text: "Örgün lisansta 2,57 milyon öğrenci var; yalnızca ders kitabı pazarının büyüklüğü bulunamadı.", sources: [SRC.trt] },
    { text: "İkinci el e-ticaretin 2025–2029 arasında yılda yüzde 12 büyümesi bekleniyor.", sources: [SRC.eko] },
  ],
  competition: [
    { text: "Ünipazarı, UniGo ve Esinti gibi kampüs uygulamaları aynı öğrencilere sesleniyor.", sources: [SRC.unip, SRC.unigo, SRC.esinti] },
    { text: "İncelenen uygulamaların tanıtımında ders koduna ya da ISBN'e göre arama yok; boşluk burada.", sources: [SRC.unip, SRC.unimarket, SRC.esinti] },
  ],
  revenueModel: [
    { text: "UniGo komisyonsuz çalıştığı için satıştan pay almak zor olabilir.", sources: [SRC.unigo] },
    { text: "Ünipazarı ayda 30 ilanı ücretsiz verip ek haklar için ücretli plan sunuyor; benzer bir model denenebilir.", sources: [SRC.unip] },
  ],
  startupCosts: [],
  risks: [
    { text: "Benzer bir platform olan Salgitsin 500 kullanıcıyı geçti, ama uygulama bağlantısı artık açılmıyor.", sources: [SRC.sabanci] },
    { text: "Kodlu kitaplar yayılırsa satılacak ikinci el kitap azalır.", sources: [SRC.evrensel, SRC.kdk] },
    { text: "Öğrenciler arası kitap takası eski patentlerde de var; fikrin kendisi değil, uygulaması fark yaratmalı.", sources: [SRC.patent1, SRC.patent2] },
  ],
  basedOn: ["competitor", "market", "grant", "patent"],
};
