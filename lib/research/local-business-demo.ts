/**
 * Bostanlı ice cream shop example (Week 4 demo), in the shape of a live
 * local business result. Hand-checked public sources; no web search at runtime.
 */
import type { LocalBusinessResult } from "./local-business";

export const BOSTANLI_DEMO: LocalBusinessResult = {
  id: "demo-bostanli",
  request: {
    businessType: "Dondurmacı",
    country: "Türkiye",
    city: "İzmir",
    district: "Karşıyaka",
    neighborhood: "Bostanlı",
    language: "tr",
  },
  dataOrigin: "mock",
  summary:
    "Bu araştırmada Bostanlı'da 6 dondurmacı bulundu; çoğu dondurmayı tatlı ya da pastayla birlikte satıyor. Yeni bir dükkân için ilk adım girişimcilik eğitimi; ardından KOSGEB desteği ve 35 yaş altındaysan Halkbank'ın sıfır faizli kredisi değerlendirilebilir.",
  generatedAt: "2026-12-03T12:00:00.000Z",
  sources: [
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
],
  rivals: [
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
],
  steps: [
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
],
  supports: [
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
],
  market: [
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
],
  risks: [
  { text: "Bravo gibi bölgenin simgesi olmuş, yerleşik markalarla rekabet.", refs: [1] },
  { text: "Yalnızca dondurma satan bir dükkânın kışın satışları düşebilir.", refs: [6] },
],
  missingData: [
  "Bostanlı'daki dondurmacıların güncel top fiyatları (yalnızca Bravo'nun paket fiyatları bulundu)",
  "Bostanlı'da dükkân kiraları",
  "Bostanlı'ya özel dondurma tüketimi verisi",
  "Kadın girişimcilere özel sıfır faizli bir kredi (bulunan kadın girişimci kredileri bankaya göre değişen, faizli krediler) [15]",
  "KOSGEB'in kadın ve genç girişimcilere ek limit verip vermediği (resmî kaynakta doğrulanamadı)",
  "KOSGEB'in 2027 çağrı tarihleri",
],
};
