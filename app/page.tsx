import { ExampleReport } from "@/components/research/ExampleReport";
import { ResearchWorkspace } from "@/components/research/ResearchWorkspace";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { COVERAGE } from "@/lib/site";

const STEPS = [
  {
    title: "Fikrini anlat",
    body: "Ürünü, kimin için olduğunu ve hangi pazarda düşündüğünü birkaç cümleyle yaz.",
  },
  {
    title: "Web'de kaynak aranır",
    body: "Fikrine benzer ürünler ve hedef pazar için web araması yapılır. Araştırma yalnızca bulunan sayfalara dayanır.",
  },
  {
    title: "Rakipler ve pazar düzenlenir",
    body: "Yapay zekâ bu kaynakları okur; rakipleri ve pazar bulgularını kaynak bağlantılarıyla listeler.",
  },
];

const PRINCIPLES = [
  {
    title: "Kaynak bağlantıları uydurulmaz",
    body: "Bağlantılar yalnızca web araması sonuçlarından alınır; yapay zekâ kendi bağlantısını ekleyemez.",
  },
  {
    title: "Belirsizlik gizlenmez",
    body: "Bağımsız olarak doğrulanmamış bulgular “Doğrulanmadı” etiketiyle gösterilir, bulunamayan bilgiler ayrıca listelenir.",
  },
  {
    title: "Demo ile gerçek karışmaz",
    body: "Gerçek araştırma başarısız olursa yerine sessizce örnek veri konmaz; demo sonuçları her zaman açıkça etiketlenir.",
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

      <main id="top" className="flex-1">
        <section className="mx-auto max-w-6xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
          <p className="flex items-center gap-3.5 font-mono text-xs tracking-wider text-ink-soft">
            <span aria-hidden className="h-0.5 w-10 bg-brand" />
            NO. 01 — RAKİP ARAŞTIRMASI DOSYASI
          </p>
          <h1 className="mt-4 font-display text-[clamp(2.75rem,9.5vw,6.75rem)] font-black leading-[0.98] tracking-[-0.04em] text-ink">
            Fikrini anlat.
            <br />
            <em className="text-brand">Rakiplerini</em>{" "}
            <span className="relative inline-block">
              tanı.
              <SquiggleUnderline />
            </span>
          </h1>

          <div className="mt-12 sm:mt-14">
            <ResearchWorkspace
              intro={
                <p className="max-w-md text-pretty text-lg leading-8 text-ink-soft">
                  Aklındaki fikri yaz. Benzer ürünleri, fiyatlarını ve farklarını{" "}
                  <strong className="font-semibold text-ink">kaynaklarıyla birlikte</strong> bulalım.
                </p>
              }
              aside={<ExampleReport />}
            />
          </div>
        </section>

        {/* How it works */}
        <section
          id="nasil-calisir"
          aria-labelledby="how-heading"
          className="scroll-mt-6 border-t border-line-strong/30 bg-surface/40"
        >
          <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 sm:py-16">
            <h2 id="how-heading" className="font-display text-3xl font-bold tracking-tight text-ink">
              Nasıl çalışır
            </h2>
            <ol className="mt-8 grid gap-8 md:grid-cols-3">
              {STEPS.map((step, index) => (
                <li key={step.title} className="flex gap-4 border-t border-line-strong pt-5">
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
          </div>
        </section>

        {/* Principles + coverage */}
        <section id="kapsam" className="scroll-mt-6 border-t border-line-strong/30">
          <div className="mx-auto grid max-w-6xl gap-12 px-4 py-14 sm:px-6 sm:py-16 lg:grid-cols-2 lg:gap-16">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-ink">
                Sonuçlara ne kadar güvenebilirsin?
              </h2>
              <dl className="mt-6 space-y-6">
                {PRINCIPLES.map((item) => (
                  <div key={item.title} className="border-l-2 border-brand pl-4">
                    <dt className="text-[15px] font-semibold text-ink">{item.title}</dt>
                    <dd className="mt-1 text-sm leading-6 text-ink-soft">{item.body}</dd>
                  </div>
                ))}
              </dl>
            </div>

            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-ink">
                Bugün neleri araştırıyor?
              </h2>
              <p className="mt-3 text-sm leading-6 text-ink-soft">
                Platform adım adım geliştiriliyor. Şu an rakip ve pazar araştırması çalışıyor; diğer
                başlıklar yol haritasında.
              </p>
              <ul className="mt-5 divide-y divide-line border-y border-line-strong/40">
                {COVERAGE.map((item) => (
                  <li key={item.name} className="flex items-center justify-between gap-4 py-3">
                    <div className="min-w-0">
                      <p className={`text-sm font-medium ${item.available ? "text-ink" : "text-ink-soft"}`}>
                        {item.name}
                      </p>
                      <p className="text-xs text-ink-faint">{item.note}</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        item.available
                          ? "bg-tag text-tag-ink"
                          : "border border-dashed border-line-strong text-ink-faint"
                      }`}
                    >
                      {item.available ? "Kullanılabilir" : "Planlanıyor"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
