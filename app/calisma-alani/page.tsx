import type { Metadata } from "next";

import { L } from "@/components/i18n/Language";
import { ResearchWorkspace } from "@/components/research/ResearchWorkspace";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Çalışma alanı — ${SITE_NAME}`,
  description: "Yeni araştırma başlat; araştırma geçmişi ve hesaplar yakında.",
};

/** Placeholder entries that only show how the history list will look. */
const HISTORY_PREVIEW = [
  {
    market: { tr: "TÜRKİYE", en: "TURKEY" },
    title: { tr: "Bitki hastalığı tespit uygulaması", en: "Plant disease detection app" },
  },
  {
    market: { tr: "AVRUPA", en: "EUROPE" },
    title: { tr: "Ön muhasebe asistanı", en: "Bookkeeping assistant" },
  },
  {
    market: { tr: "TÜRKİYE", en: "TURKEY" },
    title: { tr: "İkinci el ders kitabı pazaryeri", en: "Second-hand textbook marketplace" },
  },
];

export default function WorkspacePage() {
  return (
    <div className="flex flex-1 flex-col">
      <WorkspaceShell>
        <div className="space-y-12">
          <header>
            <p className="font-mono text-xs tracking-wider text-ink-faint">
              <L tr="ÇALIŞMA ALANI · MİSAFİR" en="WORKSPACE · GUEST" />
            </p>
            <h1 className="mt-2 font-display text-4xl font-black leading-tight tracking-tight text-ink sm:text-5xl">
              <L tr="Bugün " en="Which idea are we " />
              <em className="text-brand">
                <L tr="hangi fikri" en="researching" />
              </em>
              <L tr=" araştırıyoruz?" en=" today?" />
            </h1>
            <p className="mt-3 max-w-2xl text-ink-soft">
              <L
                tr="Hesap açmadan araştırma yapabilirsin. Sonuçlar şimdilik kaydedilmez; sayfayı yenileyince ya da kapatınca kaybolur."
                en="You can research without an account. Results are not saved for now; they disappear when you refresh or close the page."
              />
            </p>
          </header>

          <ResearchWorkspace />

          {/* Preview only: there is no account, storage or history yet. */}
          <section aria-labelledby="history-heading">
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="history-heading" className="font-display text-2xl font-bold tracking-tight text-ink">
                <L tr="Son araştırmaların" en="Your recent research" />
              </h2>
              <span className="rounded-full bg-tag px-2.5 py-0.5 text-xs font-semibold text-tag-ink">
                <L tr="Yakında" en="Soon" />
              </span>
            </div>
            <div className="mt-4 rounded-card border-[1.5px] border-dashed border-line-strong bg-surface/50 p-5">
              <p className="max-w-2xl text-sm leading-6 text-ink-soft">
                <L
                  tr="Hesaplar ve araştırma geçmişi henüz geliştirilmedi. Aşağıdaki kartlar yalnızca bu bölümün ileride nasıl görüneceğini gösteren örneklerdir; gerçek araştırmaların değildir."
                  en="Accounts and research history have not been built yet. The cards below only show how this section will look; they are not your real research."
                />
              </p>
              <ul className="mt-4 grid gap-4 md:grid-cols-3">
                {HISTORY_PREVIEW.map((item) => (
                  <li
                    key={item.title.en}
                    className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4"
                  >
                    <div className="flex items-center justify-between font-mono text-[11px] tracking-wider text-ink-faint">
                      <span>
                        <L tr={item.market.tr} en={item.market.en} />
                      </span>
                      <span className="rounded-ctl border border-line px-1.5 py-px">
                        <L tr="ÖRNEK" en="SAMPLE" />
                      </span>
                    </div>
                    <span className="font-display text-lg font-bold leading-snug text-ink">
                      <L tr={item.title.tr} en={item.title.en} />
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="rounded-card bg-tag px-5 py-4 text-tag-ink">
            <p className="font-mono text-[11px] font-medium tracking-wider"><L tr="YOL HARİTASINDA" en="ON THE ROADMAP" /></p>
            <p className="mt-1 font-display text-xl font-bold leading-snug">
              <L tr="Patent ve hibe araştırması" en="Patent and grant research" />
            </p>
            <p className="mt-1 text-sm leading-6">
              <L
                tr="Bugün rakip ve pazar araştırması çalışıyor."
                en="Competitor and market research work today."
              />
            </p>
          </section>
        </div>
      </WorkspaceShell>
    </div>
  );
}
