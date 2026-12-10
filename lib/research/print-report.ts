/**
 * "PDF olarak indir": builds a clean, light, printable report of a research
 * result IN THE BROWSER and opens the browser's print dialog, where the user
 * picks "Save as PDF". Nothing is sent to our server; no library is needed,
 * and Turkish characters render with the system fonts.
 */
import type { Language } from "../i18n";
import { getMarketLabel } from "./options";
import type {
  CompetitorResearchResult,
  GrantKind,
  MarketFinding,
  PricingModel,
  SourceLink,
} from "./types";

const DISCLAIMER_TR =
  "Bu sonuçlar yapay zekâ ve web araması ile üretilmiştir; karar vermeden önce kaynakları kontrol edin.";
const DISCLAIMER_EN =
  "These results were produced with AI and web search; check the sources before making decisions.";

const PRICING: Record<PricingModel, [string, string]> = {
  free: ["Ücretsiz", "Free"],
  freemium: ["Freemium", "Freemium"],
  subscription: ["Abonelik", "Subscription"],
  "one-time": ["Tek seferlik", "One-time"],
  enterprise: ["Kurumsal", "Enterprise"],
  unknown: ["Belirsiz", "Unknown"],
};
const GRANT_KINDS: Record<GrantKind, [string, string]> = {
  grant: ["Hibe", "Grant"],
  accelerator: ["Hızlandırıcı", "Accelerator"],
  competition: ["Yarışma", "Competition"],
  loan: ["Kredi", "Loan"],
  "tax-incentive": ["Vergi teşviki", "Tax incentive"],
  other: ["Diğer", "Other"],
};

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Builds the report HTML. Pure (exported for tests). */
export function buildReportHtml(result: CompetitorResearchResult, lang: Language): string {
  const t = (tr: string, en: string) => (lang === "en" ? en : tr);
  const pair = (p: [string, string]) => (lang === "en" ? p[1] : p[0]);

  // One numbered list for every source in the report, in order of first use.
  const numbers = new Map<string, number>();
  const list: SourceLink[] = [];
  const cite = (sources: SourceLink[] | undefined): string => {
    const nums = (sources ?? []).map((s) => {
      if (!numbers.has(s.url)) {
        numbers.set(s.url, list.length + 1);
        list.push(s);
      }
      return numbers.get(s.url) as number;
    });
    return nums.length > 0
      ? ` <span class="cite">[${nums.join("] [")}]</span>`
      : ` <span class="cite muted">(${esc(t("kaynak bulunamadı", "no source found"))})</span>`;
  };
  const findings = (title: string, items: MarketFinding[] | undefined) =>
    items && items.length > 0
      ? `<h3>${esc(title)}</h3><ul>${items.map((f) => `<li>${esc(f.text)}${cite(f.sources)}</li>`).join("")}</ul>`
      : "";

  const req = result.request;
  const date = new Date(result.generatedAt).toLocaleString(lang === "en" ? "en-GB" : "tr-TR", {
    dateStyle: "long",
    timeStyle: "short",
  });

  const competitors = result.competitors
    .map((c) => {
      const pricing = c.pricing
        ? `${esc(pair(PRICING[c.pricing.model] ?? PRICING.unknown))} · ${esc(c.pricing.details)}`
        : esc(t("Fiyat bilgisi bulunamadı", "No pricing found"));
      let revenue = "";
      if (c.revenue === null) revenue = esc(t("Ciro bulunamadı", "Revenue not found"));
      else if (c.revenue) {
        const kind =
          c.revenue.kind === "estimate" ? t("Tahmini", "Estimate") : t("Açıklanmış", "Reported");
        const year = c.revenue.year ?? t("Yılı belirtilmemiş", "Year not stated");
        revenue = `${esc(c.revenue.value)} · ${esc(kind)} · ${esc(year)} · ${esc(t("kaynak", "source"))}: ${esc(
          c.revenue.sourceHost,
        )}${cite(c.revenue.sources)}`;
      }
      return `<div class="card">
        <h3>${esc(c.name)}${cite(c.sources)}</h3>
        ${c.sourceMismatch ? `<p class="warn">${esc(t("Kaynak ürünle eşleşmedi.", "The source does not name the product."))}</p>` : ""}
        <p>${esc(c.description)}</p>
        ${c.mainFeatures.length > 0 ? `<p class="label">${esc(t("Özellikler", "Features"))}</p><ul>${c.mainFeatures.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}
        <p><span class="label">${esc(t("Fiyat", "Pricing"))}:</span> ${pricing}</p>
        ${revenue ? `<p><span class="label">${esc(t("Ciro", "Revenue"))}:</span> ${revenue}</p>` : ""}
      </div>`;
    })
    .join("");

  const m = result.market;
  const market = m
    ? `<section><h2>${esc(t("Pazar araştırması", "Market research"))}</h2>
        <p>${esc(m.summary)}</p>
        ${
          m.segments.length > 0
            ? `<h3>${esc(t("Hedef müşteri segmentleri", "Target customer segments"))}</h3><ul>${m.segments
                .map((s) => `<li><strong>${esc(s.name)}</strong>: ${esc(s.description)}${cite(s.sources)}</li>`)
                .join("")}</ul>`
            : ""
        }
        ${findings(t("Müşteri ihtiyaçları", "Customer needs"), m.needs)}
        ${findings(t("Pazar trendleri", "Market trends"), m.trends)}
        ${findings(t("Fırsatlar", "Opportunities"), m.opportunities)}
        ${findings(t("Giriş engelleri", "Barriers to entry"), m.barriers)}
        ${findings(t("Riskler", "Risks"), m.risks)}
        ${
          m.marketSize.length > 0
            ? `<h3>${esc(t("Pazar büyüklüğü", "Market size"))}</h3><ul>${m.marketSize
                .map(
                  (s) =>
                    `<li><strong>${esc(s.value)}</strong> · ${esc(s.scope)} · ${esc(s.period)}${
                      s.growth ? ` · ${esc(t("büyüme", "growth"))}: ${esc(s.growth)}` : ""
                    }${cite(s.sources)}</li>`,
                )
                .join("")}</ul>`
            : `<p class="muted">${esc(t("Kaynaklı pazar büyüklüğü bulunamadı.", "No sourced market size found."))}</p>`
        }
      </section>`
    : "";

  const g = result.grant;
  const grants = g
    ? `<section><h2>${esc(t("Hibe ve destekler", "Grants and support"))}</h2>
        <p>${esc(g.summary)}</p>
        ${g.programs
          .map(
            (p) => `<div class="card">
              <h3>${esc(p.name)}${cite(p.sources)}</h3>
              <p class="muted">${esc(p.provider)} · ${esc(pair(GRANT_KINDS[p.kind] ?? GRANT_KINDS.other))}</p>
              ${p.possiblyClosed ? `<p class="warn">${esc(t("Kapanmış olabilir", "May be closed"))}</p>` : ""}
              <p><span class="label">${esc(t("Tutar", "Amount"))}:</span> ${esc(p.amount ?? t("Kaynakta belirtilmemiş", "Not stated in the source"))}</p>
              <p><span class="label">${esc(t("Son başvuru", "Deadline"))}:</span> ${esc(p.deadline ?? t("Kaynakta belirtilmemiş", "Not stated in the source"))}</p>
              <p><span class="label">${esc(t("Kimler başvurabilir", "Eligibility"))}:</span> ${esc(p.eligibility)}</p>
              ${p.fit ? `<p><span class="label">${esc(t("Fikre uygunluğu", "Fit"))}:</span> ${esc(p.fit)}</p>` : ""}
            </div>`,
          )
          .join("")}
      </section>`
    : "";

  const gaps =
    result.gaps && result.gaps.length > 0
      ? `<section><h2>${esc(t("Rakiplerin eksikleri", "Competitor gaps"))}</h2><ul>${result.gaps
          .map((f) => `<li>${esc(f.text)}${cite(f.sources)}</li>`)
          .join("")}</ul></section>`
      : "";

  const missing = [
    ...result.missingData,
    ...(m?.missingData ?? []),
    ...(g?.missingData ?? []),
  ].filter((item, i, all) => all.indexOf(item) === i);

  // Sources are numbered while the sections above are built, so this comes last.
  const sources = list
    .map((s, i) => `<li><span class="num">[${i + 1}]</span> ${esc(s.title)}<br><span class="url">${esc(s.url)}</span></li>`)
    .join("");

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<title>${esc(t("Rivalfolio araştırma raporu", "Rivalfolio research report"))}</title>
<style>
  @page { size: A4; margin: 16mm 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #111; background: #fff; font: 10.5pt/1.5 -apple-system, "Segoe UI", Roboto, Arial, "Noto Sans", sans-serif; }
  h1 { font-size: 18pt; margin: 0 0 4pt; }
  h2 { font-size: 13pt; margin: 16pt 0 6pt; padding-bottom: 3pt; border-bottom: 1.5pt solid #222; }
  h3 { font-size: 11pt; margin: 8pt 0 3pt; }
  p { margin: 3pt 0; }
  ul { margin: 3pt 0 6pt; padding-left: 16pt; }
  li { margin: 2pt 0; }
  .meta { color: #444; font-size: 9.5pt; }
  .idea { border-left: 3pt solid #c9215f; padding: 4pt 8pt; margin: 8pt 0; background: #f7f7f7; }
  .card { border: 0.8pt solid #bbb; border-radius: 4pt; padding: 6pt 9pt; margin: 6pt 0; break-inside: avoid; }
  .label { font-weight: 600; }
  .muted { color: #555; }
  .warn { color: #a12a12; font-weight: 600; }
  .cite { color: #c9215f; font-size: 8.5pt; white-space: nowrap; }
  .num { color: #c9215f; font-weight: 600; }
  .url { color: #333; font-size: 8.5pt; word-break: break-all; }
  .disclaimer { margin-top: 14pt; padding: 6pt 9pt; border: 0.8pt solid #a12a12; font-weight: 600; }
  li { break-inside: avoid; }
  h2, h3 { break-after: avoid; }
</style>
</head>
<body>
  <h1>${esc(t("Rivalfolio araştırma raporu", "Rivalfolio research report"))}</h1>
  <p class="meta">${esc(t("Pazar", "Market"))}: ${esc(getMarketLabel(req.targetMarket, lang))}
    · ${esc(t("Tarih", "Date"))}: ${esc(date)}
    · ${esc(result.dataOrigin === "mock" ? t("Demo verisi (gerçek araştırma değil)", "Demo data (not real research)") : t("Yapay zekâ + web araması", "AI + web search"))}</p>
  <div class="idea"><p class="label">${esc(t("Araştırılan fikir", "Researched idea"))}</p><p>${esc(req.idea)}</p></div>

  <section><h2>${esc(t("Özet", "Summary"))}</h2><p>${esc(result.summary)}</p></section>
  <section><h2>${esc(t("Rakipler", "Competitors"))} (${result.competitors.length})</h2>${competitors || `<p class="muted">${esc(t("Rakip bulunamadı.", "No competitors found."))}</p>`}</section>
  ${gaps}
  ${market}
  ${grants}
  ${missing.length > 0 ? `<section><h2>${esc(t("Eksik / bulunamayan bilgiler", "Missing information"))}</h2><ul>${missing.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>` : ""}
  <section><h2>${esc(t("Kaynakça", "Sources"))} (${list.length})</h2><ol class="sources" style="list-style:none;padding-left:0">${sources}</ol></section>
  <p class="disclaimer">${esc(lang === "en" ? DISCLAIMER_EN : DISCLAIMER_TR)}</p>
</body>
</html>`;
}

/**
 * Opens the print dialog for the report (the user saves it as PDF). Uses a
 * hidden iframe, so no pop-up is needed and the current page stays as it is.
 */
export function printReport(result: CompetitorResearchResult, lang: Language): void {
  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  document.body.appendChild(frame);
  const doc = frame.contentDocument;
  const win = frame.contentWindow;
  if (!doc || !win) {
    frame.remove();
    return;
  }
  doc.open();
  doc.write(buildReportHtml(result, lang));
  doc.close();
  const cleanup = () => setTimeout(() => frame.remove(), 1000);
  win.addEventListener("afterprint", cleanup, { once: true });
  // Let the iframe lay out before printing (fonts, line breaks).
  setTimeout(() => {
    win.focus();
    win.print();
    // Some browsers never fire "afterprint" for iframes.
    setTimeout(() => frame.isConnected && frame.remove(), 60_000);
  }, 250);
}
