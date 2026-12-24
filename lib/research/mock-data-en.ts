/**
 * SAMPLE REPORT (English) — real research, prepared by hand.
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

export const SAMPLE_IDEA_EN =
  "I want to build a marketplace app where university students can buy and sell second-hand textbooks on campus.";

export const SAMPLE_SUMMARY_EN =
  "The demand for second-hand textbooks is real: prices make students go without the book or photocopy it. But at least five campus apps already target the same students. They all deal in general items; we did not see one focused on finding the right book for a course.";

const SRC = {
  unip: { title: "Unipazari — official site", url: "https://unipazari.com/" },
  unigo: { title: "UniGo — official site", url: "https://www.unigoasu.com/" },
  esinti: { title: "Esinti — App Store page", url: "https://apps.apple.com/us/app/esinti/id6831756020" },
  unimarket: { title: "UniMarket — App Store page", url: "https://apps.apple.com/us/app/unimarket/id6752544491" },
  kampusx: { title: "KampusX — official site", url: "https://kampusx.app/" },
  dolap: { title: "Ticimax — Dolap commission rates", url: "https://www.ticimax.com/blog/dolap-komisyon-oranlari" },
  senden: { title: "SendenBenden — App Store page", url: "https://apps.apple.com/tr/app/sendenbenden/id6510969423" },
  forum: { title: "DonanimHaber forum — second-hand book thread (2024)", url: "https://forum.donanimhaber.com/okunmus-2-el-kitaplari-hangi-siteden-alabilirim--158681849" },
  sabanci: { title: "gazeteSU — article on Salgitsin (2020)", url: "https://gazetesu.sabanciuniv.edu/en/student-develops-online-platform-second-hand-selling-universities" },
  bianet: { title: "Bianet — students cannot afford textbooks (2022)", url: "https://bianet.org/haber/universite-ogrencileri-temel-ders-kitaplarina-ulasamiyor-269323" },
  evrensel: { title: "Evrensel — prep-class books at Istanbul University (October 2026)", url: "https://www.evrensel.net/haber/6004936/iu-de-hazirlik-kitaplari-cep-yakiyor-ogrenci-ucuz-kitap-almasin-diye-kod-oyunu" },
  kdk: { title: "Memurlar.net — Ombudsman decision on a textbook (April 2026)", url: "https://www.memurlar.net/haber/1163785/kdk-dan-16-bin-tl-lik-universite-ders-kitabi-icin-tavsiye-karari.html" },
  trt: { title: "TRT Haber — national student numbers (2025)", url: "https://www.trthaber.com/haber/egitim/yuksekogretimde-67-milyon-ogrenci-egitim-goruyor-925192.html" },
  eko: { title: "Ekonomist — the second-hand market", url: "https://www.ekonomist.com.tr/makale/ikinci-el-in-altin-cagi-63204" },
  itu: { title: "ITU Cekirdek — 2027 applications", url: "https://basvuru.itucekirdek.com/tr" },
  bigg: { title: "TUBITAK — BiGG Investment 2026-2 call", url: "https://tubitak.gov.tr/tr/duyuru/turkiyenin-ilk-yatirim-tabanli-girisimcilik-destek-programi-olan-bigg-yatirim-programinin-2026-2-cagrisi-acildi" },
  kosgeb: { title: "Turkgun — KOSGEB support terms (November 2026)", url: "https://www.turkgun.com/ekonomi/kosgeb-225-milyon-tl-girisimci-destegi-basvuru/417317" },
  patent1: { title: "US8498907B1 — Google Patents", url: "https://patents.google.com/patent/US8498907B1/en" },
  patent2: { title: "US20070033112A1 — Google Patents", url: "https://patents.google.com/patent/US20070033112A1/en" },
  patent3: { title: "US20160343053A1 — Google Patents", url: "https://patents.google.com/patent/US20160343053A1/en" },
} satisfies Record<string, SourceLink>;

/** True from the day after `date`, so an old deadline is never shown as open. */
const isPast = (date: string) => Date.now() > Date.parse(date) + 24 * 60 * 60 * 1000;

/** The first five are shown in Quick, all eight in Deep. */
export const MOCK_COMPETITORS_EN: Competitor[] = [
  {
    id: "sample-unipazari",
    name: "Unipazari",
    description: "Combines a second-hand marketplace for students with campus events, local business pages and university clubs in one app.",
    mainFeatures: ["Textbook category", "Location-based listings", "Student verification and in-app chat"],
    pricing: { model: "freemium", details: "30 free listings a month for verified students; paid plans add more" },
    sources: [SRC.unip],
    verification: "unverified",
  },
  {
    id: "sample-unigo",
    name: "UniGo",
    description: "A platform where students swap textbooks and campus items without using money.",
    mainFeatures: ["Swaps of textbooks and lab coats", "Fixed campus hand-over points", "Student email verification"],
    pricing: { model: "free", details: "No shipping and no commission" },
    sources: [SRC.unigo],
    verification: "unverified",
  },
  {
    id: "sample-esinti",
    name: "Esinti",
    description: "A second-hand marketplace for students in dorms and on campus that keeps identities private.",
    mainFeatures: ["Listings for books, clothes, appliances and electronics", "Sign-up only with a .edu.tr email", "Seller ratings"],
    pricing: { model: "free", details: "No commission information found" },
    sources: [SRC.esinti],
    verification: "unverified",
  },
  {
    id: "sample-unimarket",
    name: "UniMarket",
    description: "A listings app for on-campus trade, open only with a university email.",
    mainFeatures: ["Filter listings from your own university", "Instant messaging", "Favourites"],
    pricing: { model: "free", details: "No commission information found" },
    sources: [SRC.unimarket],
    verification: "unverified",
  },
  {
    id: "sample-kampusx",
    name: "KampusX",
    description: "A location-based marketplace where students sell and swap second-hand items.",
    mainFeatures: ["Both sales and swaps", "Instant messaging", "Location-based trade"],
    pricing: null,
    sources: [SRC.kampusx],
    verification: "unverified",
  },
  {
    id: "sample-dolap",
    name: "Dolap",
    description: "A large general second-hand shopping app owned by Trendyol.",
    mainFeatures: ["Broad audience", "Buyer-paid shipping option"],
    pricing: { model: "unknown", details: "Commission: 9.99 TL on items of 100-249 TL, 5% between 500 and 3,499 TL" },
    sources: [SRC.dolap, SRC.eko],
    verification: "unverified",
  },
  {
    id: "sample-sendenbenden",
    name: "SendenBenden",
    description: "A general second-hand app open to everything from clothes to electronics and books.",
    mainFeatures: ["Direct messages with the seller", "Your own shop page"],
    pricing: { model: "free", details: "No commission information found" },
    sources: [SRC.senden],
    verification: "unverified",
  },
  {
    id: "sample-nadirkitap",
    name: "Nadir Kitap",
    description: "A site where second-hand booksellers sell; the one forum users recommend for used books.",
    mainFeatures: ["Wide selection from booksellers", "Delivery by post"],
    pricing: null,
    sources: [SRC.forum],
    verification: "unverified",
  },
];

export const MOCK_GAPS_EN: MarketFinding[] = [
    { text: "The campus apps we checked sell everything; we saw no search by course code or ISBN in their descriptions.", sources: [SRC.unip, SRC.unimarket, SRC.esinti] },
    { text: "On Nadir Kitap the buyer pays for shipping, which users find expensive.", sources: [SRC.forum] },
];

export const MOCK_MISSING_DATA_EN: string[] = [
  "User numbers and market shares of the competitors were not found",
  "No commission information was found for KampusX and Nadir Kitap",
  "Competitor revenue was not researched for this sample",
];

export const MOCK_MARKET_EN: MarketResearchResult = {
  status: "completed",
  summary: "There are 3.7 million on-campus students in Turkey, and textbook prices push them towards used books. The demand is real, but several campus apps are already here. The difference to aim for is not general items but finding the right book for the right course.",
  segments: [
    { name: "Undergraduates with required textbooks", description: "Students who need specific textbooks at the start of each term. There are 2.57 million on-campus undergraduates.", sources: [SRC.trt] },
    { name: "Prep-class students", description: "Students who buy expensive language sets and do not need them the next year.", sources: [SRC.evrensel] },
    { name: "Students passing on last term's books", description: "People who want to sell a used book in person in their city; forum users ask where they can do this.", sources: [SRC.forum] },
  ],
  needs: [
    { text: "Affordable textbooks: students leave without the book or photocopy it because of the price.", sources: [SRC.bianet] },
    { text: "Finding used books easily: booksellers say used copies are very hard to find.", sources: [SRC.bianet] },
    { text: "Getting the book in person in the same city, without paying for shipping.", sources: [SRC.forum] },
  ],
  trends: [
    { text: "Second-hand e-commerce is growing: 12% a year is expected between 2025 and 2029.", sources: [SRC.eko] },
    { text: "Campus-only apps with student email sign-up are multiplying: Esinti released its first version in November 2026.", sources: [SRC.esinti, SRC.unimarket] },
    { text: "Some courses now sell books with a personal digital code.", sources: [SRC.evrensel, SRC.kdk] },
  ],
  opportunities: [
    { text: "Matching books by course and term is the clearest way to differ from rivals that sell general items.", sources: [SRC.unip, SRC.unimarket] },
    { text: "Complaints about shipping make in-person campus hand-over a strong promise.", sources: [SRC.forum] },
  ],
  barriers: [
    { text: "Buyers and sellers must arrive together, and five campus apps already target the same students.", sources: [SRC.unip, SRC.unigo, SRC.esinti] },
    { text: "UniGo offers swaps free and without commission, so charging one may be hard.", sources: [SRC.unigo] },
  ],
  risks: [
    { text: "Books with personal codes directly block resale.", sources: [SRC.evrensel, SRC.kdk] },
    { text: "A similar platform, Salgitsin, passed 500 users in 2020, but the App Store link in the article no longer works.", sources: [SRC.sabanci] },
  ],
  marketSize: [
    {
      value: "1.63 billion USD",
      scope: "Turkey, all second-hand e-commerce (not only books)",
      period: "2024",
      growth: "12% a year for 2025-2029 (forecast)",
      sources: [SRC.eko],
    },
    {
      value: "9.8 billion TL",
      scope: "Turkey, second-hand transaction volume per the Ministry of Trade",
      period: "2024",
      growth: null,
      sources: [SRC.eko],
    },
  ],
  missingData: ["The size of the second-hand textbook market alone was not found"],
};

export const MOCK_GRANT_EN: GrantResearchResult = {
  status: "completed",
  summary: "The best open fit is the Marketplaces & Platforms track of ITU Cekirdek. The 2026 rounds of TUBITAK BiGG and KOSGEB are closed; watch for their new dates.",
  programs: [
    {
      name: "ITU Cekirdek — Marketplaces & Platforms 2027",
      provider: "ITU Cekirdek Incubation Center",
      kind: "accelerator",
      amount: null,
      deadline: "3 January 2027",
      eligibility: "Technology-focused startups building digital marketplaces and platforms.",
      fit: "The idea is a student marketplace, which is exactly the area this track supports.",
      possiblyClosed: isPast("2027-01-03"),
      sources: [SRC.itu],
    },
    {
      name: "TUBITAK BiGG Investment Programme (1812) 2026-2",
      provider: "TUBITAK",
      kind: "other",
      amount: "1,350,000 TL investment for a 3% share",
      deadline: "30 September 2026",
      eligibility: "Entrepreneurs who completed the acceleration stage of an implementing organisation.",
      fit: "For early-stage technology ideas. The acceleration programmes run until 2028.",
      possiblyClosed: true,
      sources: [SRC.bigg],
    },
    {
      name: "KOSGEB Entrepreneur Support — Business Development",
      provider: "KOSGEB",
      kind: "loan",
      amount: "Up to 2,250,000 TL, repayable (+250,000 TL for young entrepreneurs)",
      deadline: "31 October 2026 (2027 dates not announced)",
      eligibility: "Established businesses in sectors that KOSGEB supports.",
      fit: "Can cover software and staff costs once the company is founded.",
      possiblyClosed: true,
      sources: [SRC.kosgeb],
    },
  ],
  missingData: ["No cash amount was found on the ITU Cekirdek application page"],
};

export const MOCK_PATENT_EN: PatentResearchResult = {
  status: "completed",
  summary: "Selling and swapping textbooks between students has been described in patents before. According to their pages, none of these three is in force today.",
  patents: [
    {
      title: "Method, medium, and system for an online textbook exchange",
      number: "US8498907B1",
      owner: "Luai Ali Alsadiq, Rafid Ali Alsadiq",
      date: "30 July 2013",
      status: "ended",
      about: "A textbook marketplace that compares the course and book details a seller enters with what a buyer looks for, and gives a match score.",
      similarity: "The idea of matching books by course is the same. The scoring method is its own.",
      sources: [SRC.patent1],
    },
    {
      title: "Internet textbook exchange",
      number: "US20070033112A1",
      owner: "Patrick Nagle, Will DeSantis",
      date: "8 February 2007",
      status: "ended",
      about: "A system where students swap books by ISBN and each book gets a trade point value.",
      similarity: "Both let students exchange books. It uses points instead of money.",
      sources: [SRC.patent2],
    },
    {
      title: "Book exchange platform, system and method for an electronic device",
      number: "US20160343053A1",
      owner: "Christopher Taylor Scott Domey",
      date: "24 November 2016",
      status: "ended",
      about: "A book selling and swapping app with search by distance and an alert when a wanted book appears.",
      similarity: "Both sell books between people nearby. It is not specific to courses or a campus.",
      sources: [SRC.patent3],
    },
  ],
  missingData: ["TURKPATENT records were not searched"],
};

export const MOCK_ANALYSIS_EN: SwotAnalysis = {
  summary: "Demand is proven, but the field is not empty. Starting at one university with book search by course code is stronger than another general campus market.",
  strengths: [
    { text: "Focusing only on textbooks is a clearer promise than campus apps that sell everything.", sources: [SRC.unip, SRC.esinti] },
    { text: "Hand-over on campus removes the shipping cost.", sources: [SRC.forum] },
  ],
  weaknesses: [
    { text: "Demand peaks at the start of term; usage may drop for the rest of the year.", sources: [SRC.bianet] },
    { text: "Rivals already have student verification and chat; these alone will not stand out.", sources: [SRC.unimarket, SRC.unip] },
    { text: "Matching books by course is not a new idea; a patent has described something similar before.", sources: [SRC.patent1] },
  ],
  opportunities: [
    {
      text: "Book search by course code is missing from the rivals we checked.",
      sources: [SRC.unip, SRC.unimarket],
      impact: "high",
      likelihood: "medium",
      reason: "It sets you apart directly, but rivals could add it quickly.",
      actions: [
        "List the required books of one department by course code.",
        "Ask students of that department to find a book with it and note where they get stuck.",
        "Search for the same book in rival apps and write down the difference.",
      ],
    },
    {
      text: "Rising book prices push students towards used books.",
      sources: [SRC.bianet],
      impact: "high",
      likelihood: "high",
      reason: "Booksellers say this is happening, and it directly grows demand.",
      actions: [
        "Before term starts, collect buyers and sellers for one course's book.",
        "Make a simple page that shows the new and used price side by side.",
      ],
    },
    {
      text: "The Marketplaces & Platforms track of ITU Cekirdek fits the idea directly.",
      sources: [SRC.itu],
      impact: "medium",
      likelihood: "medium",
      reason: "It brings mentoring, but acceptance is not guaranteed.",
      actions: [
        "Check the deadline and the rules on the application page.",
        "Add the result of your one-campus trial to the application as proof.",
      ],
    },
  ],
  threats: [
    {
      text: "At least five campus apps already target the same students.",
      sources: [SRC.unip, SRC.unigo, SRC.esinti, SRC.unimarket],
      impact: "high",
      likelihood: "high",
      reason: "They are live today, most of them free to download or use.",
      actions: [
        "Check whether these apps have book listings for your own campus.",
        "Start with textbooks only, on a single campus.",
        "Ask students who use these apps what was missing when they looked for a book.",
      ],
    },
    {
      text: "Books with personal digital codes cannot be resold.",
      sources: [SRC.evrensel, SRC.kdk],
      impact: "high",
      likelihood: "medium",
      reason: "Seen in certain courses for now, but it would cut supply if it spreads.",
      actions: [
        "Find out which courses in your target department require a book with a code.",
        "Build your first list from books that need no code.",
      ],
    },
    {
      text: "UniGo's commission-free swaps may make the revenue model harder.",
      sources: [SRC.unigo],
      impact: "medium",
      likelihood: "medium",
      reason: "Students may prefer the free option.",
      actions: [
        "Start without a commission on sales.",
        "Ask students what they pay for today when they sell a book.",
        "Test an optional fee, such as a featured listing, separately.",
      ],
    },
  ],
  basedOn: ["competitor", "market", "grant", "patent"],
};

/**
 * Deep Analysis: passages copied word for word from the source pages
 * (the pages are in Turkish, so an English finding rarely matches one).
 * The quote picker chooses from these; it never writes its own.
 */
export const MOCK_SNIPPETS_EN: Record<string, string> = {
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

export const MOCK_INTERVIEW_EN: InterviewQuestion[] = [
  {
    question: "Where did you get your last textbook, and what did you pay?",
    basedOn: "Affordable textbooks",
    sources: [SRC.bianet],
  },
  {
    question: "What happened to last term's books: sold, given away, still on the shelf?",
    basedOn: "Students passing on last term's books",
    sources: [SRC.forum],
  },
  {
    question: "Which app or group did you last use to look for a used book? Did you find it?",
    basedOn: "Finding used books easily",
    sources: [SRC.bianet],
  },
  {
    question: "What did you do when a course required a book with a code?",
    basedOn: "Books with personal codes block resale",
    sources: [SRC.evrensel],
  },
  {
    question: "What did you last buy from a stranger on campus, and how did you meet?",
    basedOn: "In-person campus hand-over",
    sources: [SRC.unigo],
  },
];

export const MOCK_FEASIBILITY_EN: FeasibilityReport = {
  verdict: "conditional",
  verdictReason: {
    text: "Demand is real, but campus apps already target the same students; the idea works only if it stands out by focusing on books.",
    sources: [SRC.bianet, SRC.unip, SRC.unigo, SRC.esinti],
  },
  conditions: [
    { text: "Students must find book search by course code easier than the apps they use today.", sources: [SRC.unip, SRC.unimarket] },
    { text: "Buyers and sellers must come together at the start of the same term on the first campus.", sources: [SRC.unip, SRC.unigo, SRC.esinti] },
    { text: "Most books in the target courses must not need a personal code.", sources: [SRC.evrensel, SRC.kdk] },
  ],
  market: [
    { text: "Students go without the book or photocopy it because of the price, so used books are needed.", sources: [SRC.bianet] },
    { text: "There are 2.57 million on-campus undergraduates; the size of the textbook market alone was not found.", sources: [SRC.trt] },
    { text: "Second-hand e-commerce is expected to grow 12% a year between 2025 and 2029.", sources: [SRC.eko] },
  ],
  competition: [
    { text: "Campus apps such as Unipazari, UniGo and Esinti target the same students.", sources: [SRC.unip, SRC.unigo, SRC.esinti] },
    { text: "The apps we checked do not mention search by course code or ISBN; this is the gap.", sources: [SRC.unip, SRC.unimarket, SRC.esinti] },
  ],
  revenueModel: [
    { text: "UniGo works without commission, so taking a share of sales may be hard.", sources: [SRC.unigo] },
    { text: "Unipazari gives 30 free listings a month and sells paid plans for more; a similar model could be tested.", sources: [SRC.unip] },
  ],
  startupCosts: [],
  risks: [
    { text: "A similar platform, Salgitsin, passed 500 users, but its app link no longer works.", sources: [SRC.sabanci] },
    { text: "If books with codes spread, there will be fewer used books to sell.", sources: [SRC.evrensel, SRC.kdk] },
    { text: "Old patents already describe book swaps between students; the execution has to stand out, not the idea.", sources: [SRC.patent1, SRC.patent2] },
  ],
  basedOn: ["competitor", "market", "grant", "patent"],
};
