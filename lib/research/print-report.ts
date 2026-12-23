/**
 * "PDF olarak indir": builds a clean, light, printable report of a research
 * result IN THE BROWSER and opens the browser's print dialog, where the user
 * picks "Save as PDF". Nothing is sent to our server; no library is needed,
 * and Turkish characters render with the system fonts.
 */
import type { Language } from "../i18n";
import {
  IMPACT_CRITERIA,
  LIKELIHOOD_CRITERIA,
  MATRIX_NOTE,
  levelLabel,
  matrixPriority,
} from "./analysis-criteria";
import { FEASIBILITY_EMPTY, FEASIBILITY_NOTE, FEASIBILITY_SECTIONS, FEASIBILITY_VERDICTS } from "./feasibility";
import { getMarketLabel } from "./options";
import type {
  CompetitorResearchResult,
  GrantKind,
  MarketFinding,
  MatrixItem,
  MatrixLevel,
  PricingModel,
  SourceLink,
  SwotItem,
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
export function buildReportHtml(result: CompetitorResearchResult, lang: Language, notes = ""): string {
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
  // Deep Analysis: the word-for-word passage of each source a finding rests on.
  // Call after cite() for the same sources, so the numbers already exist.
  const quotes = (sources: SourceLink[] | undefined): string => {
    const lines = (sources ?? [])
      .filter((s) => s.quote)
      .map(
        (s) =>
          `<span class="quote">“${esc(s.quote)}” <span class="cite">[${numbers.get(s.url) ?? "?"}]</span></span>`,
      );
    return lines.join("");
  };
  const citeQ = (sources: SourceLink[] | undefined): string => {
    const marks = cite(sources);
    return `${marks}${quotes(sources)}`;
  };
  const findings = (title: string, items: MarketFinding[] | undefined) =>
    items && items.length > 0
      ? `<h3>${esc(title)}</h3><ul>${items.map((f) => `<li>${esc(f.text)}${citeQ(f.sources)}</li>`).join("")}</ul>`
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
        )}${citeQ(c.revenue.sources)}`;
      }
      return `<div class="card">
        <h3>${esc(c.name)}${cite(c.sources)}</h3>
        ${c.sourceMismatch ? `<p class="warn">${esc(t("Kaynak ürünle eşleşmedi.", "The source does not name the product."))}</p>` : ""}
        <p>${esc(c.description)}</p>${quotes(c.sources)}
        ${c.mainFeatures.length > 0 ? `<p><span class="label">${esc(t("Özellikler", "Features"))}:</span> ${c.mainFeatures.map((f) => esc(f)).join(" · ")}</p>` : ""}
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
                .map((s) => `<li><strong>${esc(s.name)}</strong>: ${esc(s.description)}${citeQ(s.sources)}</li>`)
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
                    }${citeQ(s.sources)}</li>`,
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
              ${quotes(p.sources)}
            </div>`,
          )
          .join("")}
      </section>`
    : "";

  // SWOT (2×2) and the Opportunity & Risk Matrix (3×3 grid + scored list).
  const a = result.analysis;
  let swot = "";
  if (a) {
    const quadrant = (title: string, cls: string, items: SwotItem[]) =>
      `<td class="q ${cls}"><p class="label">${esc(title)}</p>${
        items.length > 0
          ? `<ul>${items.map((i) => `<li>${esc(i.text)}${cite(i.sources)}</li>`).join("")}</ul>`
          : `<p class="muted">${esc(t("Kaynaklı madde yok.", "No sourced item."))}</p>`
      }</td>`;
    // Labels O1, T1… link the grid cells to the list below.
    const scored = [
      ...a.opportunities.map((item, i) => ({ item, label: `${t("F", "O")}${i + 1}`, threat: false })),
      ...a.threats.map((item, i) => ({ item, label: `T${i + 1}`, threat: true })),
    ];
    const levels: MatrixLevel[] = ["low", "medium", "high"];
    const cell = (impact: MatrixLevel, likelihood: MatrixLevel) =>
      scored
        .filter((s) => s.item.impact === impact && s.item.likelihood === likelihood)
        .map((s) => `<span class="tag ${s.threat ? "threat" : "opp"}">${s.label}</span>`)
        .join(" ");
    const grid = `<table class="grid">
        <tr><th class="blank"></th><th class="blank"></th>${levels
          .map((l) => `<th>${esc(levelLabel(l, lang))}</th>`)
          .join("")}</tr>
        ${(["high", "medium", "low"] as const)
          .map(
            (impact, i) =>
              `<tr>${i === 0 ? `<th rowspan="3" class="axis">${esc(t("Etki", "Impact"))} ↑</th>` : ""}<th>${esc(
                levelLabel(impact, lang),
              )}</th>${levels.map((likelihood) => `<td>${cell(impact, likelihood)}</td>`).join("")}</tr>`,
          )
          .join("")}
        <tr><th class="blank"></th><th class="blank"></th><th colspan="3" class="axis">${esc(
          t("Olasılık", "Likelihood"),
        )} →</th></tr>
      </table>`;
    const row = (s: { item: MatrixItem; label: string; threat: boolean }) =>
      `<li><span class="tag ${s.threat ? "threat" : "opp"}">${s.label}</span> ${esc(s.item.text)}${cite(
        s.item.sources,
      )}<br><span class="muted">${esc(t("Etki", "Impact"))}: ${esc(levelLabel(s.item.impact, lang))} · ${esc(
        t("Olasılık", "Likelihood"),
      )}: ${esc(levelLabel(s.item.likelihood, lang))}${s.item.reason ? ` · ${esc(s.item.reason)}` : ""}</span>${
        s.item.actions && s.item.actions.length > 0
          ? `<br><span class="label">${esc(t("Ne yapmalı", "What to do"))}:</span><ol class="actions">${s.item.actions
              .map((step) => `<li>${esc(step)}</li>`)
              .join("")}</ol>`
          : ""
      }</li>`;
    const criteria = (title: string, c: typeof IMPACT_CRITERIA) =>
      `<p><span class="label">${esc(title)}:</span> ${(["high", "medium", "low"] as const)
        .map((l) => `${esc(levelLabel(l, lang))}: ${esc(c[l][lang])}`)
        .join(" · ")}</p>`;
    swot = `<section class="keep"><h2>${esc(t("SWOT analizi", "SWOT analysis"))}</h2>
        ${a.summary ? `<p>${esc(a.summary)}</p>` : ""}
        <table class="swot"><tr>${quadrant(t("Güçlü yönler", "Strengths"), "s", a.strengths)}${quadrant(
          t("Zayıf yönler", "Weaknesses"),
          "w",
          a.weaknesses,
        )}</tr><tr>${quadrant(t("Fırsatlar", "Opportunities"), "o", a.opportunities)}${quadrant(
          t("Tehditler", "Threats"),
          "t",
          a.threats,
        )}</tr></table>
      </section>
      ${
        scored.length > 0
          ? `<section><h2>${esc(t("Fırsat ve risk matrisi", "Opportunity and risk matrix"))}</h2>
        ${grid}
        <ul class="plain">${[...scored]
          .sort((x, y) => matrixPriority(y.item) - matrixPriority(x.item))
          .map(row)
          .join("")}</ul>
        <div class="criteria">${criteria(t("Etki", "Impact"), IMPACT_CRITERIA)}${criteria(
          t("Olasılık", "Likelihood"),
          LIKELIHOOD_CRITERIA,
        )}<p class="muted">${esc(MATRIX_NOTE[lang])}</p></div>
      </section>`
          : ""
      }`;
  } else if (result.analysisError) {
    swot = `<section><h2>${esc(t("SWOT analizi", "SWOT analysis"))}</h2><p class="muted">${esc(
      result.analysisError.message,
    )}</p></section>`;
  }

  const gaps =
    result.gaps && result.gaps.length > 0
      ? `<section><h2>${esc(t("Rakiplerin eksikleri", "Competitor gaps"))}</h2><ul>${result.gaps
          .map((f) => `<li>${esc(f.text)}${citeQ(f.sources)}</li>`)
          .join("")}</ul></section>`
      : "";

  // Deep Analysis: customer interview questions (after the SWOT, as on the report page).
  let interview = "";
  if (result.interviewQuestions && result.interviewQuestions.length > 0) {
    interview = `<section><h2>${esc(t("Müşteri görüşme soruları", "Customer interview questions"))}</h2>
      <p class="muted">${esc(
        t(
          "Bu sorular müşterinin geçmişte ne yaptığını sorar; “kullanır mısınız?” gibi yönlendiren sorular bilerek yok. Her soru, altında yazan kaynaklı bulguya dayanır.",
          "These questions ask what customers did in the past; leading questions like “would you use it?” are left out on purpose. Each question rests on the sourced finding below it.",
        ),
      )}</p>
      <ol>${result.interviewQuestions
        .map(
          (q) =>
            `<li><strong>${esc(q.question)}</strong><br><span class="muted">${esc(
              t("Dayandığı bulgu", "Based on"),
            )}: ${esc(q.basedOn)}</span>${cite(q.sources)}</li>`,
        )
        .join("")}</ol>
    </section>`;
  } else if (result.interviewError) {
    interview = `<section><h2>${esc(t("Müşteri görüşme soruları", "Customer interview questions"))}</h2><p class="muted">${esc(
      result.interviewError.message,
    )}</p></section>`;
  }

  // Deep Analysis: feasibility report (after the SWOT, before the interview questions).
  const f = result.feasibility;
  let feasibility = "";
  if (f) {
    const items = (entries: SwotItem[]) =>
      `<ul>${entries.map((i) => `<li>${esc(i.text)}${cite(i.sources)}</li>`).join("")}</ul>`;
    feasibility = `<section><h2>${esc(t("Fizibilite raporu", "Feasibility report"))}</h2>
      <p class="verdict ${f.verdict}"><span class="label">${esc(t("Sonuç", "Verdict"))}: ${esc(
        FEASIBILITY_VERDICTS[f.verdict][lang],
      )}</span><br>${esc(f.verdictReason.text)}${cite(f.verdictReason.sources)}</p>
      ${f.conditions.length > 0 ? `<h3>${esc(t("Koşullar", "Conditions"))}</h3>${items(f.conditions)}` : ""}
      ${FEASIBILITY_SECTIONS.map(
        ({ key, label }) =>
          `<h3>${esc(label[lang])}</h3>${
            f[key].length > 0 ? items(f[key]) : `<p class="muted">${esc(FEASIBILITY_EMPTY[lang])}</p>`
          }`,
      ).join("")}
      <p class="muted">${esc(FEASIBILITY_NOTE[lang])}</p>
    </section>`;
  } else if (result.feasibilityError) {
    feasibility = `<section><h2>${esc(t("Fizibilite raporu", "Feasibility report"))}</h2><p class="muted">${esc(
      result.feasibilityError.message,
    )}</p></section>`;
  }

  const missing = [
    ...result.missingData,
    ...(m?.missingData ?? []),
    ...(g?.missingData ?? []),
  ].filter((item, i, all) => all.indexOf(item) === i);

  // Page 1: the answer at a glance. Plain text, no source marks (they follow in the details).
  const topOf = (items: MatrixItem[] | undefined) =>
    items && items.length > 0 ? [...items].sort((a, b) => matrixPriority(b) - matrixPriority(a))[0] : undefined;
  const opportunity = topOf(result.analysis?.opportunities);
  const threat = topOf(result.analysis?.threats);
  const openGrant = g?.programs.find((p) => !p.possiblyClosed);
  const glanceRow = (label: string, value: string) =>
    value ? `<tr><th>${esc(label)}</th><td>${value}</td></tr>` : "";
  const nextSteps = [
    // The item's own first step when the analysis gave one, else a general one.
    opportunity && (opportunity.actions?.[0] ?? t("En büyük fırsatı küçük bir denemeyle test et (tek sayfalık site, anket ya da 5 görüşme).", "Test the biggest opportunity with a small trial (a one-page site, a survey or 5 interviews).")),
    threat && (threat.actions?.[0] ?? t("En büyük risk için bir B planı yaz.", "Write a plan B for the biggest risk.")),
    openGrant && t(`${openGrant.name} için son tarihi ve şartları kontrol et.`, `Check the deadline and rules for ${openGrant.name}.`),
    t("En yakın 2 rakibin ürününü dene; nerede eksik kaldıklarını not al.", "Try the 2 closest competitors' products; note where they fall short."),
  ].filter(Boolean) as string[];
  const glance = `<section class="glance"><h2>${esc(t("Bir bakışta", "At a glance"))}</h2>
    <table class="glance">
      ${glanceRow(t("En yakın rakipler", "Closest competitors"), result.competitors.slice(0, 3).map((c) => esc(c.name)).join(", ") || esc(t("Bulunamadı", "None found")))}
      ${glanceRow(t("En büyük fırsat", "Biggest opportunity"), opportunity ? esc(opportunity.text) : "")}
      ${glanceRow(t("En büyük risk", "Biggest risk"), threat ? esc(threat.text) : "")}
      ${glanceRow(t("Fizibilite sonucu", "Feasibility verdict"), f ? esc(FEASIBILITY_VERDICTS[f.verdict][lang]) : "")}
      ${glanceRow(t("Başvurabileceğin destek", "Support you could apply for"), openGrant ? esc(openGrant.name) : "")}
    </table>
    <h3>${esc(t("Sıradaki adımların", "Your next steps"))}</h3>
    <ol>${nextSteps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
    ${notes.trim() ? `<h3>${esc(t("Notlarım", "My notes"))}</h3><p class="notes">${esc(notes.trim())}</p>` : ""}
  </section>`;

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
  .quote { display: block; margin: 2pt 0 3pt; padding-left: 6pt; border-left: 2pt solid #ccc; color: #333; font-size: 9pt; font-style: italic; }
  .url { color: #333; font-size: 8.5pt; word-break: break-all; }
  .disclaimer { margin-top: 14pt; padding: 6pt 9pt; border: 0.8pt solid #a12a12; font-weight: 600; }
  li { break-inside: avoid; }
  .glance { break-after: page; }
  table.glance { width: 100%; border-collapse: collapse; margin: 4pt 0 8pt; }
  table.glance th { width: 34%; text-align: left; vertical-align: top; padding: 6pt 8pt 6pt 0; color: #444; font-weight: 600; border-bottom: 0.8pt solid #ddd; }
  table.glance td { padding: 6pt 0; border-bottom: 0.8pt solid #ddd; font-size: 11pt; }
  .notes { white-space: pre-wrap; background: #fff8dc; padding: 6pt 9pt; border-radius: 3pt; }
  .appendix { break-before: page; }
  .details-title { font-size: 9pt; letter-spacing: 0.08em; color: #888; margin: 0 0 4pt; }
  h2, h3 { break-after: avoid; }
  table.swot { width: 100%; border-collapse: collapse; break-inside: avoid; }
  table.swot td.q { width: 50%; vertical-align: top; border: 0.8pt solid #bbb; padding: 5pt 8pt; }
  td.s { border-top: 3pt solid #2e7d4f !important; } td.w { border-top: 3pt solid #b26a00 !important; }
  td.o { border-top: 3pt solid #1f5fae !important; } td.t { border-top: 3pt solid #a12a12 !important; }
  table.grid { border-collapse: collapse; margin: 6pt 0; break-inside: avoid; }
  table.grid th, table.grid td { border: 0.8pt solid #bbb; padding: 4pt 8pt; text-align: center; font-size: 9pt; }
  table.grid td { width: 30mm; height: 12mm; }
  table.grid th.axis, table.grid th.blank { border: 0; color: #444; }
  section.keep { break-inside: avoid; }
  .tag { display: inline-block; font-size: 8pt; font-weight: 700; padding: 0 3pt; border-radius: 2pt; color: #fff; }
  .tag.opp { background: #1f5fae; } .tag.threat { background: #a12a12; }
  ol.actions { margin: 1pt 0 4pt; padding-left: 16pt; }
  .verdict { border: 0.8pt solid #bbb; border-left-width: 4pt; border-radius: 3pt; padding: 6pt 9pt; break-inside: avoid; }
  .verdict.viable { border-left-color: #2e7d4f; } .verdict.conditional { border-left-color: #b26a00; } .verdict.weak { border-left-color: #a12a12; }
  ul.plain { list-style: none; padding-left: 0; }
  .criteria { font-size: 9pt; border-top: 0.8pt solid #ddd; margin-top: 6pt; padding-top: 4pt; }
</style>
</head>
<body>
  <h1>${esc(t("Rivalfolio araştırma raporu", "Rivalfolio research report"))}</h1>
  <p class="meta">${esc(t("Pazar", "Market"))}: ${esc(getMarketLabel(req.targetMarket, lang))}
    · ${esc(t("Tarih", "Date"))}: ${esc(date)}
    · ${esc(result.dataOrigin === "mock" ? t("Demo rapor", "Demo report") : t("Yapay zekâ + web araması", "AI + web search"))}</p>
  <div class="idea"><p class="label">${esc(t("Araştırılan fikir", "Researched idea"))}</p><p>${esc(req.idea)}</p></div>

  <section><h2>${esc(t("Özet", "Summary"))}</h2><p>${esc(result.summary)}</p></section>
  ${glance}
  <p class="details-title">${esc(t("AYRINTILAR", "DETAILS"))}</p>
  <section><h2>${esc(t("Rakipler", "Competitors"))} (${result.competitors.length})</h2>${competitors || `<p class="muted">${esc(t("Rakip bulunamadı.", "No competitors found."))}</p>`}</section>
  ${gaps}
  ${market}
  ${grants}
  ${swot}
  ${feasibility}
  ${interview}
  ${missing.length > 0 ? `<section><h2>${esc(t("Eksik / bulunamayan bilgiler", "Missing information"))}</h2><ul>${missing.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></section>` : ""}
  <section class="appendix"><h2>${esc(t("Ek: Kaynakça", "Appendix: Sources"))} (${list.length})</h2><ol class="sources" style="list-style:none;padding-left:0">${sources}</ol></section>
  <p class="disclaimer">${esc(lang === "en" ? DISCLAIMER_EN : DISCLAIMER_TR)}</p>
</body>
</html>`;
}

/** Bridge added by the Android app (android/.../LauncherActivity.java). */
type AndroidWindow = Window & {
  RivalfolioAndroid?: { printHtml?: (html: string, title: string) => void };
};

/**
 * Opens the print dialog for the report (the user saves it as PDF). Uses a
 * hidden iframe, so no pop-up is needed and the current page stays as it is.
 */
export function printReport(result: CompetitorResearchResult, lang: Language, notes = ""): void {
  // Inside the Android app (WebView) window.print() does nothing; the app exposes
  // its own bridge that opens Android's print screen ("Save as PDF").
  const android = (window as AndroidWindow).RivalfolioAndroid;
  if (android && typeof android.printHtml === "function") {
    android.printHtml(buildReportHtml(result, lang, notes), "Rivalfolio");
    return;
  }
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
  doc.write(buildReportHtml(result, lang, notes));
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
