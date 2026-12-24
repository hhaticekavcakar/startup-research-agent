# Hafta 5 — Deep Analysis: arayüz için veri sözleşmesi

Backend hazır. Formda **Deep** seçilince (`analysisType: "deep"`) sunucu iki şey ekler.
**Quick** seçilirse bunların hiçbiri gelmez ve maliyet aynı kalır.

| Ne | Nerede | Ek maliyet |
|---|---|---|
| Kaynaktan alıntı ("Bu bilgi nereden geldi?") | Her `SourceLink` içinde `quote?: string` | Yok: model çağrısı veya yeni arama yapılmaz |
| Müşteri görüşme soruları | `result.interviewQuestions?: InterviewQuestion[]` | 1 Gemini çağrısı, web araması yok |

## 1. Alıntılar — `SourceLink.quote`

```ts
interface SourceLink { title: string; url: string; quote?: string }
```

- **Kaynağı:** ajanların okuduğu arama metni (Tavily). Alıntı bu metinden **kelimesi kelimesine** alınır, en fazla 280 karakterdir.
- **Eşleşme yoksa:** `quote` alanı hiç gelmez. Bu durumda arayüzde bir şey göstermeyin. Yer tutucu metin koymayın.
- **Nerelerde olabilir:** bir bulgunun `sources` listesindeki her kaynakta:
  - rakip kartı (`competitor.sources`, `competitor.revenue.sources`);
  - eksikler (`gaps`);
  - pazar: segment, ihtiyaç, trend, fırsat, engel, risk, büyüklük;
  - hibe programları.
- **Nerelerde olmaz:** SWOT maddeleri ve görüşme soruları. Bunların kaynaklarında `quote` yoktur.
- **Çeviri:** alıntılar **çevrilmez**; kaynağın kendi dilinde kalır.
- **Öneri:** bulgunun altında küçük, italik ve sol kenarlıklı bir blok kullanın, yanında kaynak numarası olsun. PDF'te de böyle görünüyor: `“…alıntı…” [3]`.

## 2. Görüşme soruları — `interviewQuestions`

```ts
interface InterviewQuestion {
  question: string;      // "Geçen ay bu sorunu nasıl çözdünüz?"
  basedOn: string;       // dayandığı bulgunun metni (kullanıcıya gösterilebilir)
  sources: SourceLink[]; // o bulgunun kaynakları
}
```

- **Sayı:** 3–8 soru.
- **Soru türü:** müşterinin geçmişte ve bugün ne yaptığını sorar. "Kullanır mısınız?", "Öder misiniz?", "…olsaydı?" gibi yönlendiren sorular backend'de elenir.
- **Hata:** adım başarısız olursa `interviewError: { code, message }` gelir. Raporun geri kalanı geçerlidir. `message` kullanıcıya gösterilebilir.
- **Yeterli bulgu yoksa:** soru üretilmez ve `missingData` listesine şu satır eklenir: "Müşteri görüşme soruları için yeterli kaynaklı bulgu bulunamadı".
- **Bir ajanı tekrar deneyince** (retry) sorular korunur. Bunun için `mergeRetryResult` kullanılıyor; ek iş gerekmiyor.
- **Dil değiştirince** `question` ve `basedOn` çevrilir.

## 3. Sıra (rapor sayfası = PDF)

1. Özet
2. Rakipler (alıntılar her kartta)
3. Rakiplerin eksikleri
4. Pazar
5. Hibeler
6. SWOT / Fırsat-Risk matrisi
7. **Müşteri görüşme soruları** ← yeni, SWOT'un hemen ardından
8. Eksik bilgiler
9. Kaynakça

PDF (`lib/research/print-report.ts`) bu sırayla güncellendi.

## 4. Form

`lib/research/options.ts` içinde Deep artık `available: true`. Açıklamasından patent kısmı çıkarıldı: "Quick'teki her şey, artı alıntılar ve görüşme soruları."

## 5. Kredisiz deneme

Demo modunda (`RESEARCH_PROVIDER=mock`) Deep seçildiğinde 5 kurgusal soru ve birkaç alıntı gelir. Arayüzü kredi harcamadan bununla deneyebilirsiniz.

Testler: `node scripts/check-deep.mjs`
