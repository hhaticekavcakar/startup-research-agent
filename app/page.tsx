import { ResearchWorkspace } from "@/components/research/ResearchWorkspace";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-8 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-8">
          <div className="max-w-2xl">
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-sm font-bold text-white"
              >
                SR
              </span>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                Startup Research Agent
              </h1>
            </div>
            <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
              Girişimcilerin iş fikirlerini değerlendirmesine yardımcı olan yapay zekâ destekli
              araştırma platformu. Fikrinizi girin; pazarı ve mevcut rakipleri kaynaklarıyla
              birlikte inceleyelim.
            </p>
          </div>
          <span className="self-start rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600 lg:self-auto">
            Prototip · Hafta 1
          </span>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <ResearchWorkspace />
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <p className="mx-auto max-w-7xl px-4 py-4 text-xs text-slate-500 sm:px-6 lg:px-8">
          Startup Research Agent — üniversite projesi prototipi. Yapay zekâ ile üretilen sonuçlar
          karar vermeden önce kaynaklarından kontrol edilmelidir.
        </p>
      </footer>
    </div>
  );
}
