import Link from "next/link";

import { AuthNav } from "@/components/auth/AuthNav";
import { L, LanguageToggle } from "@/components/i18n/Language";
import { ROUTES } from "@/lib/site";

import { Logo } from "./Logo";
import { ThemeToggle } from "./ThemeToggle";

const NAV_LINK = "hidden text-ink-soft transition-colors hover:text-brand";

/** Header for the landing and login pages. The workspace has its own sidebar. */
export function SiteHeader() {
  return (
    <header className="relative z-10">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-5 sm:px-6">
        <Logo />
        <nav aria-label="Main navigation" className="flex items-center gap-3 text-sm font-medium sm:gap-5">
          <Link href="/#nasil-calisir" className={`${NAV_LINK} md:inline`}>
            <L tr="Nasıl çalışır" en="How it works" />
          </Link>
          <Link href="/#neden" className={`${NAV_LINK} md:inline`}>
            <L tr="Neden Rivalfolio" en="Why Rivalfolio" />
          </Link>
          <Link href={ROUTES.workspace} className={`${NAV_LINK} md:inline`}>
            <L tr="Çalışma alanı" en="Workspace" />
          </Link>
          <LanguageToggle />
          <ThemeToggle />
          <AuthNav emailClassName="lg:inline" />
          <Link
            href="/#arastir"
            className="inline-block rounded-ctl border border-line-strong bg-chip px-3 py-1.5 font-semibold text-chip-ink shadow-hard-sm transition-transform hover:-translate-y-0.5 sm:px-4 sm:py-2"
          >
            <L tr="Araştır" en="Research" />
          </Link>
        </nav>
      </div>
    </header>
  );
}
