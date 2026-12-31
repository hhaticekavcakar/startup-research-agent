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
import { bestOpening, topThreat } from "./opening";
import { PATENT_EMPTY, PATENT_ENDED, PATENT_NOTE, PATENT_STATUS } from "./patent";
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

/**
 * Print styles: the site's identity (navy ink, pink accent, serif headings) on
 * white paper. System fonts only, so nothing has to load before printing.
 */
const REPORT_CSS = `
  @page { size: A4; margin: 16mm 16mm 18mm; }
  /* Tints and tags must print even when the browser's "background graphics" is off. */
  * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; color: #1a1533; background: #fff; font: 10pt/1.5 "Segoe UI", -apple-system, Roboto, Arial, "Noto Sans", sans-serif; }
  h1, h2, .vt { font-family: Georgia, "Noto Serif", "Times New Roman", serif; font-variant-numeric: lining-nums; }
  h1 { font-size: 20pt; line-height: 1.25; font-weight: 700; margin: 0 0 10pt; }
  h1.long { font-size: 12.5pt; line-height: 1.4; }
  h2 { font-size: 14.5pt; line-height: 1.3; margin: 20pt 0 7pt; padding-bottom: 4pt; border-bottom: 0.8pt solid #1a1533; }
  h2 .no { display: inline-block; min-width: 14pt; margin-right: 4pt; color: #c9215f; }
  h3 { font-size: 10.5pt; margin: 10pt 0 3pt; }
  h2, h3, .lead { break-after: avoid; }
  p { margin: 3pt 0; orphans: 3; widows: 3; }
  ul, ol { margin: 3pt 0 6pt; padding-left: 15pt; }
  li { margin: 2.5pt 0; break-inside: avoid; }
  li::marker { color: #c9215f; }
  a { color: inherit; text-decoration: none; }
  .muted { color: #5d587a; }
  .lead { color: #3d3759; margin-bottom: 7pt; break-inside: avoid; }
  .label { font-weight: 600; }
  .warn { color: #b3311c; font-weight: 600; }
  .note { margin-top: 8pt; color: #5d587a; font-size: 8.5pt; }
  .cite { color: #c9215f; font-size: 8pt; font-weight: 400; white-space: nowrap; }
  .cite.muted { color: #5d587a; }
  .quote { display: block; margin: 2pt 0 4pt; padding-left: 7pt; border-left: 1.5pt solid #d9d3e3; color: #5d587a; font-size: 8.5pt; line-height: 1.45; font-style: italic; }

  .band { background: #1a1533; color: #fffdf9; border-radius: 5pt; padding: 9pt 12pt; margin-bottom: 16pt; }
  .band svg { vertical-align: middle; }
  .band .brand { font-size: 13pt; font-weight: 700; vertical-align: middle; margin-left: 6pt; }
  .band .kind { float: right; font-size: 9.5pt; line-height: 24px; }
  .kicker { color: #c9215f; font-size: 9pt; font-weight: 600; margin: 0 0 3pt; }
  table { border-collapse: collapse; }
  table.meta { width: 100%; }
  table.meta th { text-align: left; font-size: 8pt; font-weight: 400; color: #5d587a; padding: 0 8pt 0 0; }
  table.meta td { font-size: 9.5pt; font-weight: 600; padding: 0 8pt 0 0; vertical-align: top; }
  .first { break-after: page; }
  .first h2 { font-size: 12.5pt; margin: 14pt 0 5pt; }
  .summary { font-size: 10.5pt; }
  table.glance { width: 100%; }
  table.glance th { width: 31%; text-align: left; vertical-align: top; padding: 4.5pt 8pt 4.5pt 0; color: #5d587a; font-weight: 400; }
  table.glance td { padding: 4.5pt 0; font-weight: 600; }
  table.glance tr + tr th, table.glance tr + tr td { border-top: 0.6pt solid #d9d3e3; }
  .notes { white-space: pre-wrap; background: #fff6dc; padding: 7pt 10pt; border-radius: 4pt; }
  .toc { columns: 2; column-gap: 20pt; font-size: 9.5pt; }
  .toc li { margin: 1.5pt 0; }
  section:first-of-type h2 { margin-top: 0; }

  .card { border: 0.8pt solid #d9d3e3; border-radius: 5pt; padding: 8pt 11pt; margin: 7pt 0; break-inside: avoid; }
  .card h3 { font-size: 11.5pt; margin: 0 0 2pt; }
  .pill { display: inline-block; font-size: 8pt; font-weight: 600; line-height: 1.4; padding: 1.5pt 7pt; border-radius: 9pt; background: #f1eef7; color: #3d3759; }
  .card .pill { float: right; margin-left: 5pt; }
  .pill.closed { background: #fbe6e0; color: #b3311c; }
  .pill.viable { background: #e2f1e8; color: #1f6540; } .pill.conditional { background: #ffe9a8; color: #5a3d00; } .pill.weak { background: #fbe6e0; color: #b3311c; }
  table.facts { width: 100%; margin-top: 4pt; font-size: 9.5pt; }
  table.facts th { width: 25%; text-align: left; vertical-align: top; color: #5d587a; font-weight: 400; padding: 1.5pt 8pt 1.5pt 0; }
  table.facts td { padding: 1.5pt 0; vertical-align: top; }

  .stats { display: flex; flex-wrap: wrap; gap: 8pt; margin: 4pt 0 6pt; break-inside: avoid; }
  .stat { flex: 1 1 40%; background: #f6f4fa; border-radius: 5pt; padding: 8pt 11pt; font-size: 9pt; }
  .figure { font-size: 15pt; font-weight: 700; line-height: 1.25; margin: 0 0 2pt; }

  table.swot { border-collapse: separate; border-spacing: 5pt; margin: 0 -5pt; width: calc(100% + 10pt); break-inside: avoid; }
  table.swot td.q { width: 50%; vertical-align: top; border-radius: 5pt; padding: 8pt 11pt; }
  table.swot ul { margin-bottom: 0; }
  .qt { font-weight: 700; margin: 0; }
  td.s { background: #e9f4ee; } td.s .qt { color: #1f6540; }
  td.w { background: #fff4d9; } td.w .qt { color: #7a4d00; }
  td.o { background: #e8f0fa; } td.o .qt { color: #1b508f; }
  td.t { background: #fbebe7; } td.t .qt { color: #a12a12; }

  table.grid { width: 100%; margin: 6pt 0 4pt; break-inside: avoid; break-after: avoid; }
  table.grid th { font-size: 8.5pt; font-weight: 600; color: #5d587a; padding: 4pt 8pt; text-align: center; }
  table.grid td { width: 27%; height: 13mm; border: 2pt solid #fff; border-radius: 4pt; text-align: center; }
  .now { background: #f9cddc; } .plan { background: #ffefc2; } .watch { background: #f1eef7; }
  .legend { font-size: 8.5pt; color: #5d587a; text-align: center; margin-bottom: 10pt; }
  .legend .tag, .legend .key { margin-left: 9pt; }
  .key { display: inline-block; width: 9pt; height: 9pt; border-radius: 2pt; vertical-align: -1pt; }
  .tag { display: inline-block; font-size: 8pt; font-weight: 700; line-height: 1.5; padding: 0 4pt; border-radius: 3pt; color: #fff; }
  .tag.opp { background: #1b508f; } .tag.threat { background: #a12a12; }
  ul.scored { list-style: none; padding: 0; }
  ul.scored > li { margin: 0; padding: 7pt 0; border-top: 0.6pt solid #d9d3e3; }
  .todo { margin-top: 3pt; }
  .todo ol { margin: 0; }
  .todo li { margin: 1pt 0; }
  .criteria { font-size: 8.5pt; color: #5d587a; border-top: 0.6pt solid #d9d3e3; padding-top: 5pt; break-inside: avoid; }

  .verdict { border-radius: 5pt; padding: 9pt 12pt; break-inside: avoid; }
  .vt { font-size: 13pt; font-weight: 700; margin: 0 0 2pt; }
  .verdict.viable { background: #e2f1e8; } .verdict.viable .vt { color: #1f6540; }
  .verdict.conditional { background: #fff0c4; } .verdict.conditional .vt { color: #5a3d00; }
  .verdict.weak { background: #fbe6e0; } .verdict.weak .vt { color: #a12a12; }
  .questions li { margin: 6pt 0; }

  .sources { list-style: none; padding: 0; columns: 2; column-gap: 18pt; font-size: 8.5pt; line-height: 1.4; }
  .sources li { margin: 0 0 6pt; }
  .num { color: #c9215f; font-weight: 600; }
  .url { color: #5d587a; font-size: 7.5pt; word-break: break-all; }
  .disclaimer { margin-top: 12pt; padding: 8pt 11pt; border: 0.8pt solid #b3311c; border-radius: 5pt; font-weight: 600; font-size: 9pt; break-inside: avoid; }
`;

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
  const date = new Date(result.generatedAt).toLocaleDateString(lang === "en" ? "en-GB" : "tr-TR", {
    dateStyle: "long",
  });

  // Numbered sections in reading order; also the contents list on page 1.
  const sections: { title: string; html: string }[] = [];
  const section = (title: string, html: string) => sections.push({ title, html });
  const muted = (text: string) => `<p class="muted">${esc(text)}</p>`;
  /** Label/value rows of a card; rows without a value are left out. */
  const facts = (rows: [string, string][]) =>
    `<table class="facts">${rows
      .filter(([, value]) => value)
      .map(([label, value]) => `<tr><th>${esc(label)}</th><td>${value}</td></tr>`)
      .join("")}</table>`;

  // --- Competitors
  const competitors = result.competitors
    .map((c) => {
      const pricing = c.pricing
        ? `${esc(c.pricing.details)}${
            c.pricing.sourceHost
              ? ` · ${esc(t(`${c.pricing.sourceHost} sitesinden; güncel fiyatı kontrol et`, `from ${c.pricing.sourceHost}; check the current price`))}`
              : ""
          }`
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
        ${c.pricing ? `<span class="pill">${esc(pair(PRICING[c.pricing.model] ?? PRICING.unknown))}</span>` : ""}
        <h3>${esc(c.name)}${cite(c.sources)}</h3>
        ${c.sourceMismatch ? `<p class="warn">${esc(t("Kaynak ürünle eşleşmedi.", "The source does not name the product."))}</p>` : ""}
        <p>${esc(c.description)}</p>${quotes(c.sources)}
        ${facts([
          [t("Özellikler", "Features"), c.mainFeatures.map((f) => esc(f)).join(" · ")],
          [t("Fiyat", "Pricing"), pricing],
          [t("Ciro", "Revenue"), revenue],
        ])}
      </div>`;
    })
    .join("");
  section(
    `${t("Rakipler", "Competitors")} (${result.competitors.length})`,
    competitors || muted(t("Rakip bulunamadı.", "No competitors found.")),
  );
  if (result.gaps && result.gaps.length > 0) {
    section(
      t("Rakiplerin eksikleri", "Competitor gaps"),
      `<ul>${result.gaps.map((f) => `<li>${esc(f.text)}${citeQ(f.sources)}</li>`).join("")}</ul>`,
    );
  }

  // --- Market
  const m = result.market;
  if (m) {
    section(
      t("Pazar araştırması", "Market research"),
      `<p class="lead">${esc(m.summary)}</p>
        <h3>${esc(t("Pazar büyüklüğü", "Market size"))}</h3>
        ${
          m.marketSize.length > 0
            ? `<div class="stats">${m.marketSize
                .map(
                  (s) =>
                    `<div class="stat"><p class="figure">${esc(s.value)}</p><p>${esc(s.scope)} · ${esc(s.period)}${cite(
                      s.sources,
                    )}</p>${s.growth ? `<p class="muted">${esc(t("Büyüme", "Growth"))}: ${esc(s.growth)}</p>` : ""}${quotes(
                      s.sources,
                    )}</div>`,
                )
                .join("")}</div>`
            : muted(t("Kaynaklı pazar büyüklüğü bulunamadı.", "No sourced market size found."))
        }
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
        ${findings(t("Riskler", "Risks"), m.risks)}`,
    );
  }

  // --- Grants
  const g = result.grant;
  if (g) {
    const unstated = t("Kaynakta belirtilmemiş", "Not stated in the source");
    section(
      t("Hibe ve destekler", "Grants and support"),
      `<p class="lead">${esc(g.summary)}</p>
        ${g.programs
          .map(
            (p) => `<div class="card">
              <span class="pill">${esc(pair(GRANT_KINDS[p.kind] ?? GRANT_KINDS.other))}</span>${
                p.possiblyClosed ? `<span class="pill closed">${esc(t("Kapanmış olabilir", "May be closed"))}</span>` : ""
              }
              <h3>${esc(p.name)}${cite(p.sources)}</h3>
              <p class="muted">${esc(p.provider)}</p>
              ${facts([
                [t("Tutar", "Amount"), esc(p.amount ?? unstated)],
                [t("Son başvuru", "Deadline"), esc(p.deadline ?? unstated)],
                [t("Kimler başvurabilir", "Eligibility"), esc(p.eligibility)],
                [t("Fikre uygunluğu", "Fit"), esc(p.fit)],
              ])}
              ${quotes(p.sources)}
            </div>`,
          )
          .join("")}`,
    );
  }

  // --- SWOT (2×2) and the Opportunity & Risk Matrix (3×3 grid + scored list)
  const a = result.analysis;
  if (a) {
    const quadrant = (title: string, cls: string, items: SwotItem[]) =>
      `<td class="q ${cls}"><p class="qt">${esc(title)}</p>${
        items.length > 0
          ? `<ul>${items.map((i) => `<li>${esc(i.text)}${cite(i.sources)}</li>`).join("")}</ul>`
          : muted(t("Kaynaklı madde yok.", "No sourced item."))
      }</td>`;
    section(
      t("SWOT analizi", "SWOT analysis"),
      `${a.summary ? `<p class="lead">${esc(a.summary)}</p>` : ""}
        <table class="swot"><tr>${quadrant(t("Güçlü yönler", "Strengths"), "s", a.strengths)}${quadrant(
          t("Zayıf yönler", "Weaknesses"),
          "w",
          a.weaknesses,
        )}</tr><tr>${quadrant(t("Fırsatlar", "Opportunities"), "o", a.opportunities)}${quadrant(
          t("Tehditler", "Threats"),
          "t",
          a.threats,
        )}</tr></table>`,
    );

    // Labels O1, T1… link the grid cells to the list below.
    const scored = [
      ...a.opportunities.map((item, i) => ({ item, label: `${t("F", "O")}${i + 1}`, threat: false })),
      ...a.threats.map((item, i) => ({ item, label: `T${i + 1}`, threat: true })),
    ];
    if (scored.length > 0) {
      const levels: MatrixLevel[] = ["low", "medium", "high"];
      const cell = (impact: MatrixLevel, likelihood: MatrixLevel) => {
        const priority = matrixPriority({ impact, likelihood } as MatrixItem);
        return `<td class="${priority >= 9 ? "now" : priority >= 4 ? "plan" : "watch"}">${scored
          .filter((s) => s.item.impact === impact && s.item.likelihood === likelihood)
          .map((s) => `<span class="tag ${s.threat ? "threat" : "opp"}">${s.label}</span>`)
          .join(" ")}</td>`;
      };
      const grid = `<table class="grid">
        <tr><th class="blank"></th><th class="blank"></th>${levels
          .map((l) => `<th>${esc(levelLabel(l, lang))}</th>`)
          .join("")}</tr>
        ${(["high", "medium", "low"] as const)
          .map(
            (impact, i) =>
              `<tr>${i === 0 ? `<th rowspan="3" class="axis">${esc(t("Etki", "Impact"))} ↑</th>` : ""}<th>${esc(
                levelLabel(impact, lang),
              )}</th>${levels.map((likelihood) => cell(impact, likelihood)).join("")}</tr>`,
          )
          .join("")}
        <tr><th class="blank"></th><th class="blank"></th><th colspan="3" class="axis">${esc(
          t("Olasılık", "Likelihood"),
        )} →</th></tr>
      </table>
      <p class="legend"><span class="tag opp">${t("F", "O")}</span> ${esc(t("Fırsat", "Opportunity"))}
        <span class="tag threat">T</span> ${esc(t("Tehdit", "Threat"))}
        <span class="key now"></span> ${esc(t("Önce ilgilen", "Act first"))}
        <span class="key plan"></span> ${esc(t("Planla", "Plan"))}
        <span class="key watch"></span> ${esc(t("Takip et", "Keep an eye on it"))}</p>`;
      const row = (s: (typeof scored)[number]) =>
        `<li><span class="tag ${s.threat ? "threat" : "opp"}">${s.label}</span> <strong>${esc(s.item.text)}</strong>${cite(
          s.item.sources,
        )}<br><span class="muted">${esc(t("Etki", "Impact"))}: ${esc(levelLabel(s.item.impact, lang))} · ${esc(
          t("Olasılık", "Likelihood"),
        )}: ${esc(levelLabel(s.item.likelihood, lang))}${s.item.reason ? ` · ${esc(s.item.reason)}` : ""}</span>${
          s.item.actions && s.item.actions.length > 0
            ? `<div class="todo"><span class="label">${esc(t("Ne yapmalı", "What to do"))}:</span><ol>${s.item.actions
                .map((step) => `<li>${esc(step)}</li>`)
                .join("")}</ol></div>`
            : ""
        }</li>`;
      const criteria = (title: string, c: typeof IMPACT_CRITERIA) =>
        `<p><span class="label">${esc(title)}:</span> ${(["high", "medium", "low"] as const)
          .map((l) => `${esc(levelLabel(l, lang))}: ${esc(c[l][lang])}`)
          .join(" · ")}</p>`;
      section(
        t("Fırsat ve risk matrisi", "Opportunity and risk matrix"),
        `${grid}
        <ul class="scored">${[...scored]
          .sort((x, y) => matrixPriority(y.item) - matrixPriority(x.item))
          .map(row)
          .join("")}</ul>
        <div class="criteria">${criteria(t("Etki", "Impact"), IMPACT_CRITERIA)}${criteria(
          t("Olasılık", "Likelihood"),
          LIKELIHOOD_CRITERIA,
        )}${muted(MATRIX_NOTE[lang])}</div>`,
      );
    }
  } else if (result.analysisError) {
    section(t("SWOT analizi", "SWOT analysis"), muted(result.analysisError.message));
  }

  // --- Deep Analysis: feasibility report (after the SWOT, before the interview questions)
  const f = result.feasibility;
  if (f) {
    const items = (entries: SwotItem[]) =>
      `<ul>${entries.map((i) => `<li>${esc(i.text)}${cite(i.sources)}</li>`).join("")}</ul>`;
    section(
      t("Fizibilite raporu", "Feasibility report"),
      `<div class="verdict ${f.verdict}"><p class="vt">${esc(t("Sonuç", "Verdict"))}: ${esc(
        FEASIBILITY_VERDICTS[f.verdict][lang],
      )}</p><p>${esc(f.verdictReason.text)}${cite(f.verdictReason.sources)}</p></div>
      ${f.conditions.length > 0 ? `<h3>${esc(t("Koşullar", "Conditions"))}</h3>${items(f.conditions)}` : ""}
      ${FEASIBILITY_SECTIONS.map(
        ({ key, label }) =>
          `<h3>${esc(label[lang])}</h3>${f[key].length > 0 ? items(f[key]) : muted(FEASIBILITY_EMPTY[lang])}`,
      ).join("")}
      <p class="note">${esc(FEASIBILITY_NOTE[lang])}</p>`,
    );
  } else if (result.feasibilityError) {
    section(t("Fizibilite raporu", "Feasibility report"), muted(result.feasibilityError.message));
  }

  // --- Deep Analysis: similar patents
  const pt = result.patent;
  const patentTitle = t("Benzer patentler", "Similar patents");
  if (pt) {
    const unstated = esc(t("Kaynakta belirtilmemiş", "Not stated in the source"));
    section(
      pt.patents.length > 0 ? `${patentTitle} (${pt.patents.length})` : patentTitle,
      `${pt.summary ? `<p class="lead">${esc(pt.summary)}</p>` : ""}
        ${pt.patents
          .map(
            (p) => `<div class="card">
              <span class="pill">${esc(PATENT_STATUS[p.status][lang])}</span>
              <h3>${esc(p.title)}${cite(p.sources)}</h3>
              <p class="muted">${esc(p.number)}</p>
              ${facts([
                [t("Sahibi / başvuran", "Owner / applicant"), p.owner ? esc(p.owner) : unstated],
                [t("Tarih", "Date"), p.date ? esc(p.date) : unstated],
                [t("Neyi anlatıyor", "What it describes"), esc(p.about)],
                [t("Fikre benzeyen yanı", "Similarity to the idea"), esc(p.similarity)],
              ])}
              ${quotes(p.sources)}
            </div>`,
          )
          .join("")}
        ${pt.patents.length === 0 ? muted(PATENT_EMPTY[lang]) : ""}
        ${
          pt.patents.some((p) => p.status === "ended")
            ? `<p><span class="label">${esc(PATENT_ENDED.title[lang])}</span> ${esc(PATENT_ENDED.text[lang])}</p>`
            : ""
        }
        <p class="note">${esc(PATENT_NOTE[lang])}</p>`,
    );
  } else if (result.agentErrors?.patent) {
    section(patentTitle, muted(result.agentErrors.patent.message));
  }

  // --- Deep Analysis: customer interview questions
  const interviewTitle = t("Müşteri görüşme soruları", "Customer interview questions");
  if (result.interviewQuestions && result.interviewQuestions.length > 0) {
    section(
      interviewTitle,
      `<p class="lead">${esc(
        t(
          "Bu sorular müşterinin geçmişte ne yaptığını sorar; “kullanır mısınız?” gibi yönlendiren sorular bilerek yok. Her soru, altında yazan kaynaklı bulguya dayanır.",
          "These questions ask what customers did in the past; leading questions like “would you use it?” are left out on purpose. Each question rests on the sourced finding below it.",
        ),
      )}</p>
      <ol class="questions">${result.interviewQuestions
        .map(
          (q) =>
            `<li><strong>${esc(q.question)}</strong><br><span class="muted">${esc(
              t("Dayandığı bulgu", "Based on"),
            )}: ${esc(q.basedOn)}</span>${cite(q.sources)}</li>`,
        )
        .join("")}</ol>`,
    );
  } else if (result.interviewError) {
    section(interviewTitle, muted(result.interviewError.message));
  }

  // --- Missing information
  const missing = [
    ...result.missingData,
    ...(m?.missingData ?? []),
    ...(g?.missingData ?? []),
    ...(pt?.missingData ?? []),
  ].filter((item, i, all) => all.indexOf(item) === i);
  if (missing.length > 0) {
    section(
      t("Eksik / bulunamayan bilgiler", "Missing information"),
      `<ul>${missing.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`,
    );
  }

  // --- Page 1: the answer at a glance. Plain text, no source marks (they follow in the details).
  const opportunity = bestOpening(result);
  const threat = topThreat(result);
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
  const glance = `<h2>${esc(t("Bir bakışta", "At a glance"))}</h2>
    <table class="glance">
      ${glanceRow(t("Fizibilite sonucu", "Feasibility verdict"), f ? `<span class="pill ${f.verdict}">${esc(FEASIBILITY_VERDICTS[f.verdict][lang])}</span>` : "")}
      ${glanceRow(t("Önce bunu kanıtla", "Prove this first"), f?.conditions[0] ? esc(f.conditions[0].text) : "")}
      ${glanceRow(t("En yakın rakipler", "Closest competitors"), result.competitors.slice(0, 3).map((c) => esc(c.name)).join(", ") || esc(t("Bulunamadı", "None found")))}
      ${glanceRow(t("En büyük fırsat", "Biggest opportunity"), opportunity ? esc(opportunity.text) : "")}
      ${glanceRow(t("En büyük risk", "Biggest risk"), threat ? esc(threat.text) : "")}
      ${glanceRow(t("Başvurabileceğin destek", "Support you could apply for"), openGrant ? esc(openGrant.name) : "")}
    </table>
    <h2>${esc(t("Sıradaki adımların", "Your next steps"))}</h2>
    <ol class="steps">${nextSteps.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>
    ${notes.trim() ? `<h2>${esc(t("Notlarım", "My notes"))}</h2><p class="notes">${esc(notes.trim())}</p>` : ""}`;

  // Sources are numbered while the sections above are built, so this comes last.
  // Only web addresses become links; anything else stays plain text.
  const sources = list
    .map((s, i) => {
      const url = esc(s.url);
      const address = /^https?:\/\//i.test(s.url) ? `<a href="${url}">${url}</a>` : url;
      return `<li><span class="num">[${i + 1}]</span> ${esc(s.title)}<br><span class="url">${address}</span></li>`;
    })
    .join("");
  section(
    `${t("Ek: Kaynakça", "Appendix: Sources")} (${list.length})`,
    list.length > 0
      ? `<ol class="sources">${sources}</ol>`
      : `<ol class="sources"></ol>${muted(t("Kaynak bulunamadı.", "No sources found."))}`,
  );

  const reportName = t("Araştırma raporu", "Research report");
  const meta = [
    [t("Pazar", "Market"), getMarketLabel(req.targetMarket, lang)],
    [t("Tarih", "Date"), date],
    [t("Analiz", "Analysis"), req.analysisType === "deep" ? "Deep" : "Quick"],
    [t("Kaynak", "Sources"), String(list.length)],
    [
      t("Hazırlanışı", "Prepared by"),
      result.dataOrigin === "mock" ? t("Demo rapor", "Demo report") : t("Yapay zekâ + web araması", "AI + web search"),
    ],
  ];

  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<title>${esc(t("Rivalfolio araştırma raporu", "Rivalfolio research report"))}</title>
<style>${REPORT_CSS}
  /* Page footer; browsers without margin boxes simply leave it out. */
  @page {
    @bottom-left { content: "Rivalfolio · ${reportName}"; font: 8pt "Segoe UI", Roboto, Arial, sans-serif; color: #5d587a; }
    @bottom-right { content: counter(page) " / " counter(pages); font: 8pt "Segoe UI", Roboto, Arial, sans-serif; color: #5d587a; }
  }
</style>
</head>
<body>
  <header class="cover">
    <div class="band">
      <svg aria-hidden="true" viewBox="0 0 36 36" width="24" height="24"><rect x="4" y="6" width="28" height="4.8" rx="2.4" fill="#fffdf9"/><rect x="4" y="15" width="18" height="4.8" rx="2.4" fill="#ffc94d"/><rect x="4" y="24" width="24" height="4.8" rx="2.4" fill="#ff6b9a"/></svg>
      <span class="brand">Rivalfolio</span><span class="kind">${esc(reportName)}</span>
    </div>
    <p class="kicker">${esc(t("Araştırılan fikir", "Researched idea"))}</p>
    <h1${req.idea.length > 160 ? ' class="long"' : ""}>${esc(req.idea)}</h1>
    <table class="meta"><tr>${meta.map(([label]) => `<th>${esc(label)}</th>`).join("")}</tr><tr>${meta
      .map(([, value]) => `<td>${esc(value)}</td>`)
      .join("")}</tr></table>
  </header>

  <main class="first">
    <h2>${esc(t("Özet", "Summary"))}</h2><p class="summary">${esc(result.summary)}</p>
    ${glance}
    <h2>${esc(t("İçindekiler", "Contents"))}</h2>
    <ol class="toc">${sections.map((s, i) => `<li><a href="#s${i + 1}">${esc(s.title)}</a></li>`).join("")}</ol>
    <p class="note">${esc(
      t(
        "Metindeki [1] gibi numaralar, bilginin dayandığı kaynağı rapor sonundaki kaynakçada gösterir.",
        "Numbers like [1] in the text point to the source of the information, listed at the end of the report.",
      ),
    )}</p>
  </main>

  ${sections
    .map((s, i) => `<section id="s${i + 1}"><h2><span class="no">${i + 1}</span> ${esc(s.title)}</h2>${s.html}</section>`)
    .join("\n  ")}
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
