# Hafta 5 — SWOT ve Fırsat & Risk Matrisi: frontend notu

Backend hazır (`feature/swot`). Arayüz tarafında yalnızca gösterim kaldı. Bu not, sonucun
hangi alanda geldiğini ve hangi durumların gösterilmesi gerektiğini anlatır.

## Nereden geliyor?

`POST /api/research` yanıtı (`CompetitorResearchResult`) iki yeni alan taşır:

| Alan | Ne zaman var |
|---|---|
| `analysis?: SwotAnalysis` | SWOT üretildiyse |
| `analysisError?: AgentFailure` | SWOT adımı hata verdiyse (raporun geri kalanı yine geçerli) |

İkisi de yoksa: ya `RESEARCH_SWOT=off`, ya da raporda yeterli kaynaklı bulgu yoktu. Bu durumda
`missingData` içine "SWOT analizi için yeterli kaynaklı bulgu bulunamadı" satırı eklenir; o liste
zaten ekranda gösteriliyor, ek iş yok.

Tipler: `lib/research/types.ts` (`SwotAnalysis`, `SwotItem`, `MatrixItem`, `MatrixLevel`).

```ts
interface SwotAnalysis {
  summary: string;               // 2 cümle; boş olabilir
  strengths: SwotItem[];         // Güçlü yönler (en fazla 4)
  weaknesses: SwotItem[];        // Zayıf yönler (en fazla 4)
  opportunities: MatrixItem[];   // Fırsatlar  → matriste
  threats: MatrixItem[];         // Tehditler  → matriste
  basedOn: ("competitor" | "market" | "grant")[];
}
interface SwotItem { text: string; sources: SourceLink[] }      // her maddenin en az 1 kaynağı var
interface MatrixItem extends SwotItem {
  impact: "low" | "medium" | "high";      // etki  (dikey eksen)
  likelihood: "low" | "medium" | "high";  // olasılık (yatay eksen)
  reason: string;                          // puanın kısa gerekçesi; boş olabilir
}
```

Bir liste boş gelebilir (ör. hiç zayıf yön yok). O kutuda "Kaynaklı madde yok" gibi bir metin yeterli.

## Önerilen gösterim

1. **SWOT kartı:** 2×2 kutu (Güçlü / Zayıf / Fırsat / Tehdit). Her maddenin yanında kaynak
   linkleri, diğer bölümlerdeki gibi.
2. **Fırsat & Risk Matrisi:** 3×3 ızgara. Dikey eksen etki (yukarı = yüksek), yatay eksen
   olasılık (sağa = yüksek). Fırsatlar bir renk, tehditler başka bir renk (PDF'te mavi/kırmızı,
   etiketler F1, F2… ve T1, T2…). Altında puanlarıyla liste.
3. **Sıralama:** `matrixPriority(item)` (1–9, etki × olasılık). Büyükten küçüğe sıralayınca
   "önce ilgilenilmesi gerekenler" üste çıkar.
4. **Açıklama (legend):** `lib/research/analysis-criteria.ts` içindeki `IMPACT_CRITERIA`,
   `LIKELIHOOD_CRITERIA`, `levelLabel(level, lang)` ve `MATRIX_NOTE` TR/EN hazır. `MATRIX_NOTE`
   ("Puanlar … yapay zekâ değerlendirmesidir; ölçülmüş veri değildir") matrisin yanında
   görünmeli: puanlar veri değil, değerlendirme.
5. **`basedOn`:** Bir ajan çöktüyse (ör. hibe) SWOT onsuz üretilir. `basedOn` 3 parçanın hepsini
   içermiyorsa küçük bir not: "Bu analiz hibe bulguları olmadan hazırlandı."
6. **`analysisError`:** `analysisError.message` gösterilsin (TR/EN hazır geliyor). Bu adım için
   "Tekrar dene" yok; yeni araştırmada yeniden üretilir.

## Bilmen gerekenler

- **Demo modu:** Mock sağlayıcı kurgusal bir SWOT döndürüyor (TR ve EN). Kredi harcamadan
  arayüzü bununla deneyebilirsin.
- **Çeviri:** `/api/research/translate` SWOT metinlerini de çeviriyor. Puanlar ve kaynaklar
  değişmiyor.
- **Tekrar dene:** Bir ajan sonradan "Tekrar dene" ile düzelirse SWOT eski haliyle kalır
  (`mergeRetryResult` korur). `basedOn` neyle üretildiğini söyler.
- **PDF:** "PDF olarak indir" SWOT tablosunu, 3×3 matrisi ve kriterleri zaten içeriyor.
- **Geçmiş:** Kaydedilen sonuçlarda `analysis` da saklanıyor. Eski kayıtlarda bu alan yok;
  arayüz alan yoksa hiçbir şey göstermemeli.

## Güvenilirlik kuralları (backend uyguluyor)

- SWOT yeni web araması yapmaz. Yalnızca raporda **kaynağı olan** bulgulardan üretilir
  (araştırma başına +1 Gemini çağrısı, 0 Tavily kredisi).
- Kaynağı olmayan bulgu modele hiç gitmez. Model, kaynaklı bir bulguya dayanmayan madde yazarsa
  o madde atılır.
- Maddede, dayandığı bulguda geçmeyen bir sayı varsa (uydurulmuş rakam veya yıl) madde atılır.
- Etki/olasılık yalnızca `low | medium | high` olabilir; başka bir değer gelirse madde atılır.

Testler: `node scripts/check-analysis.mjs` (30 kontrol, API anahtarı gerekmez).
