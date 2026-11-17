import { SITE_NAME } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="border-t border-line-strong/30 bg-surface/50">
      <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-xs leading-5 text-ink-soft sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <p>{SITE_NAME} — üniversite projesi prototipi.</p>
        <p>Yapay zekâ ile üretilen sonuçları karar vermeden önce kaynaklarından kontrol et.</p>
      </div>
    </footer>
  );
}
