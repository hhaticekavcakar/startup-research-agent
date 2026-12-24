# Son hafta — Fizibilite raporu ve "Ne yapmalı" adımları: arayüz için veri sözleşmesi

Backend, PDF ve örnek rapor hazır (`feature/feasibility`). Arayüzde yalnızca gösterim kaldı.
Tipler `lib/research/types.ts`, hazır TR/EN etiketler `lib/research/feasibility.ts` içinde.

| Ne | Nerede | Hangi modda | Ek maliyet |
|---|---|---|---|
| Fizibilite raporu | `result.feasibility?: FeasibilityReport` | Yalnızca Deep | 1 Gemini çağrısı, Tavily araması yok |
| "Ne yapmalı" adımları | `analysis.opportunities[].actions?` ve `analysis.threats[].actions?` | Quick ve Deep | Yeni çağrı yok, SWOT çağrısının içinde |

## 1. "Ne yapmalı" — `MatrixItem.actions?: string[]`

- En fazla 3 kısa adım, yapılış sırasıyla. Model 2–3 adım yazar.
- Alan **olmayabilir**: eski kayıtlı araştırmalarda yok, model kullanılabilir adım vermezse de gelmez.
  Bu durumda `AnalysisSection.tsx` içindeki `guidance()` metinleri yedek olarak kalsın.
- Bunlar öneridir, bulgu değildir; yanlarında kaynak numarası göstermeyin.
- Kaynakta olmayan bir rakam içeren adım backend'de elenir.

```ts
const steps = item.actions ?? guidance(item).steps.map((s) => s[lang]);
```

"Genel öneri; kendi durumuna göre uyarla." notu yalnızca yedek metin gösterilirken doğru olur.
Dükkân SWOT'una bu alan eklenmedi.

## 2. Fizibilite raporu — `result.feasibility`

```ts
interface FeasibilityReport {
  verdict: "viable" | "conditional" | "weak"; // Uygulanabilir / Koşullu / Zayıf
  verdictReason: SwotItem;     // tek cümlelik gerekçe + kaynakları ("kısa hüküm" için de uygun)
  conditions: SwotItem[];      // fikrin tutması için gerekenler; "conditional" ise en az 1
  market: SwotItem[];          // Pazar
  competition: SwotItem[];     // Rekabet
  revenueModel: SwotItem[];    // Gelir modeli
  startupCosts: SwotItem[];    // Başlangıç maliyetleri
  risks: SwotItem[];           // Riskler
  basedOn: ("competitor" | "market" | "grant")[];
}
interface SwotItem { text: string; sources: SourceLink[] } // her maddenin en az 1 kaynağı var
```

- Her bölümde en fazla 3 madde olur.
- **Bir bölüm boş gelebilir.** Bulgularda bilgi yoksa bölüm uydurulmaz. `FEASIBILITY_EMPTY` metnini
  gösterin ("Bu konuda kaynaklı bilgi bulunamadı."). En çok başlangıç maliyetlerinde beklenir, çünkü
  bunun için ayrı arama yapmıyoruz. Örnek raporda da bu bölüm boş.
- `FEASIBILITY_NOTE` sonucun yanında görünmeli: sonuç bir değerlendirmedir, garanti değildir.
- Bölüm sırası ve başlıklar için `FEASIBILITY_SECTIONS`, sonuç etiketleri için `FEASIBILITY_VERDICTS`:

```tsx
{FEASIBILITY_SECTIONS.map(({ key, label }) => (
  <Section key={key} title={label[lang]} items={feasibility[key]} />
))}
```

### Diğer durumlar

| Durum | Gelen veri |
|---|---|
| Quick | `feasibility` ve `feasibilityError` yok |
| Adım hata verdi | `feasibilityError: { code, message }`; raporun geri kalanı geçerli, `message` gösterilebilir |
| Yeterli kaynaklı bulgu yok | `missingData` içinde "Fizibilite raporu için yeterli kaynaklı bulgu bulunamadı" satırı |
| Eski kayıtlı araştırma | Alan yok |

Dil değişince metinler çevrilir, `verdict` aynı kalır. Çöken bir ajan tekrar denenince fizibilite korunur
(yeniden üretilmez; `basedOn` hangi bölümlerden yazıldığını söyler).

## 3. PDF

- Fizibilite raporu SWOT/matristen sonra, görüşme sorularından önce gelir.
- İlk sayfadaki "Bir bakışta" tablosunda "Fizibilite sonucu" satırı var.
- Matris maddelerinin altında "Ne yapmalı" adımları var. "Sıradaki adımların" listesi, varsa en büyük
  fırsatın ve riskin ilk adımını kullanır.

## 4. Kredisiz deneme

Örnek rapor (demo modu) Deep seçilince `conditional` sonuçlu bir fizibilite raporu ve her matris maddesi
için adımlar döndürür (TR ve EN).

Testler: `node scripts/check-feasibility.mjs`, `node scripts/check-analysis.mjs`
