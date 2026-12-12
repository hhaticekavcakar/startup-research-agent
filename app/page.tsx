import { L } from "@/components/i18n/Language";
import { ExampleReport } from "@/components/research/ExampleReport";
import { ResearchWorkspace } from "@/components/research/ResearchWorkspace";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { LandingNav } from "@/components/site/LandingNav";
import { WhyRivalfolio } from "@/components/site/WhyRivalfolio";

const STEPS = [
  {
    title: <L tr="Fikrini anlat" en="Describe your idea" />,
    body: (
      <L
        tr="Ürünü, kimin için olduğunu ve hangi pazarda düşündüğünü birkaç cümleyle yaz."
        en="Write a few sentences about the product, who it is for and which market you have in mind."
      />
    ),
  },
  {
    title: <L tr="Web'de kaynak aranır" en="Sources are searched on the web" />,
    body: (
      <L
        tr="Fikrine benzer ürünler, hedef pazar ve hibe programları için web araması yapılır. Araştırma yalnızca bulunan sayfalara dayanır."
        en="The web is searched for products similar to your idea, your target market and grant programs. The research relies only on the pages found."
      />
    ),
  },
  {
    title: <L tr="Raporun ve ilk adımların hazır" en="Your report and first steps are ready" />,
    body: (
      <L
        tr="Yapay zekâ bu kaynakları okur; rakipleri, pazarı, hibeleri, SWOT ve risk matrisini kaynaklarıyla rapora dizer ve ilk adımlarını önerir."
        en="AI reads these sources and builds your report — competitors, market, grants, SWOT and risk matrix, with sources — and suggests your first steps."
      />
    ),
  },
];

const PRINCIPLES = [
  {
    title: <L tr="Kaynak bağlantıları uydurulmaz" en="Source links are never made up" />,
    body: (
      <L
        tr="Bağlantılar yalnızca web araması sonuçlarından alınır; yapay zekâ kendi bağlantısını ekleyemez."
        en="Links come only from web search results; the AI cannot add a link of its own."
      />
    ),
  },
  {
    title: <L tr="Belirsizlik gizlenmez" en="Uncertainty is not hidden" />,
    body: (
      <L
        tr="Bağımsız olarak doğrulanmamış bulgular “Kaynaktan” etiketiyle gösterilir, bulunamayan bilgiler ayrıca listelenir."
        en="Findings that are not independently verified are labeled “From sources”, and missing information is listed separately."
      />
    ),
  },
  {
    title: <L tr="Demo ile gerçek karışmaz" en="Demo and real are never mixed" />,
    body: (
      <L
        tr="Gerçek araştırma başarısız olursa yerine sessizce örnek veri konmaz; demo sonuçları her zaman açıkça etiketlenir."
        en="If a real research run fails, sample data is never silently shown instead; demo results are always clearly labeled."
      />
    ),
  },
];

function SquiggleUnderline() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 250 26"
      preserveAspectRatio="none"
      fill="none"
      className="absolute -bottom-3 left-0 h-4 w-full sm:-bottom-4 sm:h-5"
    >
      <path
        className="draw-line"
        pathLength={1}
        d="M4 16 C 40 2, 70 24, 108 12 S 180 4, 246 14"
        stroke="var(--c-mark)"
        strokeWidth="7"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />

      {/* Contents on the left (wide screens) or a strip on top (phones). */}
      <div className="flex-1 xl:grid xl:grid-cols-[12rem_minmax(0,1fr)] xl:gap-2 xl:pl-4">
      <aside className="contents xl:block">
        <div className="contents xl:sticky xl:top-6 xl:block xl:pt-10">
          <LandingNav />
        </div>
      </aside>
      <main className="min-w-0 flex-1">
        <section id="top" className="mx-auto max-w-6xl scroll-mt-16 px-4 pb-16 pt-6 sm:px-6 sm:pt-10 xl:scroll-mt-6">
          <p className="flex items-center gap-3.5 font-mono text-xs tracking-wider text-ink-soft">
            <span aria-hidden className="h-0.5 w-10 bg-brand" />
            <L tr="İLK GİRİŞİMİN İÇİN YAPAY ZEKÂ ARAŞTIRMA ASİSTANI" en="AN AI RESEARCH ASSISTANT FOR YOUR FIRST STARTUP" />
          </p>
          <h1 className="mt-4 font-display text-[clamp(2.75rem,9.5vw,6.75rem)] font-black leading-[0.98] tracking-[-0.04em] text-ink">
            <L tr="Fikrini anlat." en="Describe your idea." />
            <br />
            <em className="text-brand">
              <L tr="Rakiplerini" en="Know your" />
            </em>{" "}
            <span className="relative inline-block">
              <L tr="tanı." en="rivals." />
              <SquiggleUnderline />
            </span>
          </h1>

          <div className="mt-12 sm:mt-14">
            <ResearchWorkspace
              intro={
                <p className="max-w-md text-pretty text-lg leading-8 text-ink-soft">
                  <L
                    tr={
                      <>
                        Fikrini yaz; rakipleri <strong className="font-semibold text-ink">kaynaklarıyla</strong>{" "}
                        bulalım. Başvurunun pazar ve rakip bölümü de{" "}
                        <strong className="font-semibold text-ink">hazır gelsin</strong>.
                      </>
                    }
                    en={
                      <>
                        Write your idea; we find the competitors{" "}
                        <strong className="font-semibold text-ink">with sources</strong>. The market and
                        competitor part of your application comes{" "}
                        <strong className="font-semibold text-ink">ready too</strong>.
                      </>
                    }
                  />
                  <span className="mt-2 block font-mono text-xs tracking-wider text-ink-faint">
                    TÜBİTAK BiGG · KOSGEB · <L tr="YARIŞMALAR" en="COMPETITIONS" />
                  </span>
                </p>
              }
              aside={<ExampleReport />}
            />
          </div>
        </section>

        <WhyRivalfolio />

        {/* How it works */}
        <section
          id="nasil-calisir"
          aria-labelledby="how-heading"
          className="scroll-mt-16 border-t border-line-strong/30 bg-surface/40 xl:scroll-mt-6"
        >
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16">
            <h2 id="how-heading" className="font-display text-3xl font-bold tracking-tight text-ink">
              <L tr="Nasıl çalışır" en="How it works" />
            </h2>
            <ol className="mt-8 grid gap-8 md:grid-cols-3">
              {STEPS.map((step, index) => (
                <li key={index} className="flex gap-4 border-t border-line-strong pt-5">
                  <span className="font-display text-4xl font-black italic leading-none text-brand">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h3 className="font-display text-xl font-bold text-ink">{step.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-ink-soft">{step.body}</p>
                  </div>
                </li>
              ))}
            </ol>

            {/* Trust: titles on phones, details from md up (keeps the page short). */}
            <h3 className="mt-12 font-display text-2xl font-bold tracking-tight text-ink">
              <L tr="Sonuçlara ne kadar güvenebilirsin?" en="How far can you trust the results?" />
            </h3>
            <dl className="mt-4 grid gap-3 md:grid-cols-3 md:gap-6">
              {PRINCIPLES.map((item, index) => (
                <div key={index} className="flex gap-2 md:block md:border-l-2 md:border-brand md:pl-4">
                  <span aria-hidden className="font-bold text-brand md:hidden">✓</span>
                  <div>
                    <dt className="text-[15px] font-semibold text-ink">{item.title}</dt>
                    <dd className="mt-1 hidden text-sm leading-6 text-ink-soft md:block">{item.body}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </div>
        </section>
      </main>
      </div>

      <SiteFooter />
    </div>
  );
}
