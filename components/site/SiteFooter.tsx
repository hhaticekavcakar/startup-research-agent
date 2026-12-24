import Link from "next/link";

import { L } from "@/components/i18n/Language";
import { INSTAGRAM_URL, ROUTES, SITE_NAME } from "@/lib/site";

import { Logo } from "./Logo";

const LINK = "text-ink-soft underline-offset-4 transition-colors hover:text-brand hover:underline";

export function SiteFooter() {
  return (
    <footer className="border-t border-line-strong/30 bg-surface/50">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm sm:grid-cols-[1fr_auto] sm:items-end sm:px-6">
        <div className="space-y-2">
          <Logo />
          <p className="max-w-sm text-xs leading-5 text-ink-soft">
            <L
              tr="İlk girişimin için kaynaklı araştırma: rakipler, pazar, hibeler ve ilk adımlar."
              en="Sourced research for your first startup: competitors, market, grants and first steps."
            />
          </p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <Link href={ROUTES.workspace} className={LINK}>
            <L tr="Araştır" en="Research" />
          </Link>
          <Link href={ROUTES.privacy} className={LINK}>
            <L tr="Gizlilik" en="Privacy" />
          </Link>
          <Link href={ROUTES.terms} className={LINK}>
            <L tr="Kullanım koşulları" en="Terms of use" />
          </Link>
          <a href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer" className={LINK}>
            Instagram ↗
          </a>
        </nav>
        <p className="border-t border-line pt-4 text-xs text-ink-faint sm:col-span-2">
          © 2026 {SITE_NAME} ·{" "}
          <L
            tr="Yapay zekâ sonuçlarını karar vermeden önce kaynaklarından kontrol et."
            en="Check AI results against their sources before you decide."
          />
        </p>
      </div>
    </footer>
  );
}
