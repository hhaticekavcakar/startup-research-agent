import type { Metadata } from "next";

import { ResearchWorkspace } from "@/components/research/ResearchWorkspace";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Çalışma alanı — ${SITE_NAME}`,
  description: "Yeni araştırma başlat; araştırma geçmişi ve hesaplar yakında.",
};

/** Placeholder entries that only show how the history list will look. */
const HISTORY_PREVIEW = [
  { market: "TÜRKİYE", title: "Bitki hastalığı tespit uygulaması" },
  { market: "AVRUPA", title: "Ön muhasebe asistanı" },
  { market: "TÜRKİYE", title: "İkinci el ders kitabı pazaryeri" },
];

export default function WorkspacePage() {
  return (
    <div className="flex flex-1 flex-col">
      <WorkspaceShell>
        <div className="space-y-12">
          <header>
            <p className="font-mono text-xs tracking-wider text-ink-faint">
              ÇALIŞMA ALANI · MİSAFİR
            </p>
            <h1 className="mt-2 font-display text-4xl font-black leading-tight tracking-tight text-ink sm:text-5xl">
              Bugün <em className="text-brand">hangi fikri</em> araştırıyoruz?
            </h1>
            <p className="mt-3 max-w-2xl text-ink-soft">
              Hesap açmadan araştırma yapabilirsin. Sonuçlar şimdilik kaydedilmez; sayfayı yenileyince
              ya da kapatınca kaybolur.
            </p>
          </header>

          <ResearchWorkspace />

          {/* Preview only: there is no account, storage or history yet. */}
          <section aria-labelledby="history-heading">
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="history-heading" className="font-display text-2xl font-bold tracking-tight text-ink">
                Son araştırmaların
              </h2>
              <span className="rounded-full bg-tag px-2.5 py-0.5 text-xs font-semibold text-tag-ink">
                Yakında
              </span>
            </div>
            <div className="mt-4 rounded-card border-[1.5px] border-dashed border-line-strong bg-surface/50 p-5">
              <p className="max-w-2xl text-sm leading-6 text-ink-soft">
                Hesaplar ve araştırma geçmişi henüz geliştirilmedi. Aşağıdaki kartlar yalnızca bu
                bölümün ileride nasıl görüneceğini gösteren örneklerdir; gerçek araştırmaların değildir.
              </p>
              <ul className="mt-4 grid gap-4 md:grid-cols-3">
                {HISTORY_PREVIEW.map((item) => (
                  <li
                    key={item.title}
                    className="flex flex-col gap-3 rounded-card border border-line bg-surface p-4"
                  >
                    <div className="flex items-center justify-between font-mono text-[11px] tracking-wider text-ink-faint">
                      <span>{item.market}</span>
                      <span className="rounded-ctl border border-line px-1.5 py-px">ÖRNEK</span>
                    </div>
                    <span className="font-display text-lg font-bold leading-snug text-ink">
                      {item.title}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="rounded-card bg-tag px-5 py-4 text-tag-ink">
            <p className="font-mono text-[11px] font-medium tracking-wider">YOL HARİTASINDA</p>
            <p className="mt-1 font-display text-xl font-bold leading-snug">
              Pazar, patent ve hibe araştırması
            </p>
            <p className="mt-1 text-sm leading-6">Bugün yalnızca rakip araştırması çalışıyor.</p>
          </section>
        </div>
      </WorkspaceShell>
    </div>
  );
}
