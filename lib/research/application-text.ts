import type { Language } from "../i18n";
import type { CompetitorResearchResult, SourceLink } from "./types";

/**
 * "Başvuru modu": turns a finished report into draft paragraphs for the
 * "market and competitor analysis" parts of a grant / incubator / competition
 * application (TÜBİTAK BiGG, KOSGEB, university competitions). Built only from
 * the report's own findings, with no extra AI call; numbered references point
 * to the report's sources. The parts only the founder can write are left as
 * [brackets] to fill in.
 */

export interface ApplicationSection {
  id: string;
  title: string;
  body: string;
}

export interface ApplicationText {
  sections: ApplicationSection[];
  /** Every section in one block, ready to copy. */
  all: string;
}

type T = (tr: string, en: string) => string;

/** Collects sources in order of first use and returns "[n]" markers. */
function makeRefs() {
  const list: SourceLink[] = [];
  const index = new Map<string, number>();
  function cite(sources: SourceLink[] | undefined): string {
    const nums: number[] = [];
    for (const src of sources ?? []) {
      if (!src?.url) continue;
      let n = index.get(src.url);
      if (!n) {
        list.push(src);
        n = list.length;
        index.set(src.url, n);
      }
      if (!nums.includes(n)) nums.push(n);
      if (nums.length >= 2) break;
    }
    return nums.length ? ` [${nums.join(", ")}]` : "";
  }
  return { list, cite };
}

const sentence = (text: string) => {
  const s = text.trim();
  return s && !/[.!?…]$/.test(s) ? `${s}.` : s;
};

export function buildApplicationText(result: CompetitorResearchResult, lang: Language): ApplicationText {
  const t: T = (tr, en) => (lang === "en" ? en : tr);
  const { list, cite } = makeRefs();
  const market = result.market;
  const analysis = result.analysis;
  const sections: ApplicationSection[] = [];

  // 1. Problem and need
  {
    const needs = (market?.needs ?? []).slice(0, 3);
    const idea = result.request.idea.replace(/\s+/g, " ").trim();
    const lines = [
      idea
        ? `${sentence(idea)} ${t("[Bu cümleyi başvurunun diline göre düzenle.]", "[Adapt this to the application's wording.]")}`
        : t(
            "[Fikrini 1–2 cümleyle anlat: ne yapıyor, kimin hangi sorununu çözüyor?]",
            "[Describe your idea in 1–2 sentences: what it does and whose problem it solves.]",
          ),
    ];
    if (needs.length) {
      lines.push(
        t("Yaptığımız ön araştırma şu ihtiyaçlara işaret etmektedir:", "Our preliminary research points to these needs:"),
        ...needs.map((n) => `• ${sentence(n.text)}${cite(n.sources)}`),
      );
    }
    sections.push({ id: "problem", title: t("Problem ve ihtiyaç", "Problem and need"), body: lines.join("\n") });
  }

  // 2. Target market
  if (market && (market.segments.length || market.marketSize.length || market.trends.length)) {
    const lines: string[] = [];
    if (market.segments.length) {
      lines.push(t("Hedef müşteri grupları:", "Target customer groups:"));
      lines.push(
        ...market.segments.slice(0, 3).map((s) => `• ${s.name}: ${sentence(s.description)}${cite(s.sources)}`),
      );
    }
    for (const size of market.marketSize.slice(0, 2)) {
      lines.push(
        t(
          `${size.scope} pazarının büyüklüğü ${size.period} için ${size.value} olarak belirtilmektedir${size.growth ? ` (büyüme: ${size.growth})` : ""}.`,
          `The ${size.scope} market is reported at ${size.value} for ${size.period}${size.growth ? ` (growth: ${size.growth})` : ""}.`,
        ) + cite(size.sources),
      );
    }
    const trends = market.trends.slice(0, 2);
    if (trends.length) {
      lines.push(t("Öne çıkan eğilimler:", "Key trends:"), ...trends.map((tr) => `• ${sentence(tr.text)}${cite(tr.sources)}`));
    }
    sections.push({ id: "market", title: t("Hedef pazar", "Target market"), body: lines.join("\n") });
  }

  // 3. Competitors
  {
    const comps = result.competitors;
    const lines: string[] = [];
    if (comps.length) {
      lines.push(
        t(
          `Pazarda benzer çözüm sunan ${comps.length} rakip belirledik:`,
          `We identified ${comps.length} competitors offering similar solutions:`,
        ),
        ...comps.map((c) => {
          const features = c.mainFeatures.slice(0, 3).join(", ");
          const price = c.pricing?.details ? t(` Fiyat: ${c.pricing.details}.`, ` Pricing: ${c.pricing.details}.`) : "";
          return `• ${c.name}: ${sentence(c.description)}${features ? t(` Öne çıkan özellikleri: ${features}.`, ` Key features: ${features}.`) : ""}${price}${cite(c.sources)}`;
        }),
      );
    } else {
      lines.push(
        t(
          "Ön araştırmamızda doğrudan aynı çözümü sunan bir rakip bulunamamıştır. [Dolaylı rakipleri ve insanların bugün bu sorunu nasıl çözdüğünü yaz.]",
          "Our preliminary research found no direct competitor offering the same solution. [Describe indirect competitors and how people solve this problem today.]",
        ),
      );
    }
    sections.push({ id: "competitors", title: t("Rakip analizi", "Competitor analysis"), body: lines.join("\n") });
  }

  // 4. Differentiation
  {
    const gaps = (result.gaps ?? []).slice(0, 3);
    const strengths = (analysis?.strengths ?? []).slice(0, 3);
    const lines: string[] = [];
    if (gaps.length) {
      lines.push(
        t("Mevcut çözümlerde şu boşluklar dikkat çekmektedir:", "Existing solutions show these gaps:"),
        ...gaps.map((g) => `• ${sentence(g.text)}${cite(g.sources)}`),
      );
    }
    if (strengths.length) {
      lines.push(
        t("Fikrimizin bu boşluklara karşı güçlü yanları:", "Our idea's strengths against these gaps:"),
        ...strengths.map((s) => `• ${sentence(s.text)}${cite(s.sources)}`),
      );
    }
    lines.push(
      t(
        "[Rakiplerden farkını kendi cümlelerinle yaz: neyi daha iyi, daha ucuz ya da farklı yapıyorsun?]",
        "[In your own words: what do you do better, cheaper or differently than the competitors?]",
      ),
    );
    sections.push({
      id: "differentiation",
      title: t("Farklılaşma ve rekabet avantajı", "Differentiation and competitive advantage"),
      body: lines.join("\n"),
    });
  }

  // 5. Risks and mitigation
  {
    const risks = [
      ...(analysis?.threats ?? []).map((x) => ({ text: x.text, sources: x.sources })),
      ...(market?.barriers ?? []),
      ...(market?.risks ?? []),
    ].slice(0, 4);
    if (risks.length) {
      const lines = [
        t("Belirlediğimiz başlıca riskler ve önlemlerimiz:", "Main risks we identified and our measures:"),
        ...risks.map(
          (r) => `• ${sentence(r.text)}${cite(r.sources)} ${t("Önlem: [bu riske karşı ne yapacağını yaz]", "Measure: [what you will do about it]")}`,
        ),
      ];
      sections.push({ id: "risks", title: t("Riskler ve önlemler", "Risks and measures"), body: lines.join("\n") });
    }
  }

  // 6. References
  if (list.length) {
    sections.push({
      id: "references",
      title: t("Kaynakça", "References"),
      body: list.map((s, i) => `[${i + 1}] ${s.title ? `${s.title} — ` : ""}${s.url}`).join("\n"),
    });
  }

  const all = sections.map((s) => `${s.title.toLocaleUpperCase(lang === "en" ? "en" : "tr")}\n${s.body}`).join("\n\n");
  return { sections, all };
}
