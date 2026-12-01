import Link from "next/link";
import type { ReactNode } from "react";

import { AccountBox } from "@/components/auth/AccountBox";
import { AuthNav } from "@/components/auth/AuthNav";
import { L, LanguageToggle } from "@/components/i18n/Language";
import { Logo } from "@/components/site/Logo";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { ROUTES } from "@/lib/site";

function SoonItem({ label }: { label: ReactNode }) {
  return (
    <span
      aria-disabled="true"
      className="flex items-center justify-between gap-2 rounded-ctl px-3 py-2 text-sm text-ink-faint"
    >
      {label}
      <span className="rounded-full bg-tag px-1.5 py-px text-[10px] font-semibold text-tag-ink">
        <L tr="Yakında" en="Soon" />
      </span>
    </span>
  );
}

/** Sidebar + content frame for the workspace (open to guests too). */
export function WorkspaceShell({ children }: { children: ReactNode }) {
  return (
    <div className="calm flex flex-1 flex-col lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <aside className="flex items-center justify-between gap-3 border-b border-line-strong/30 bg-surface/60 px-4 py-3 lg:flex-col lg:items-stretch lg:justify-start lg:gap-6 lg:border-b-0 lg:border-r lg:px-4 lg:py-6">
        <Logo />

        {/* Small screens: a compact top bar. */}
        <div className="flex items-center gap-3 lg:hidden">
          <LanguageToggle />
          <ThemeToggle />
          <AuthNav emailClassName="sm:inline" />
        </div>

        <div className="hidden lg:flex lg:flex-1 lg:flex-col lg:gap-6">
          <a
            href="#arastir"
            className="rounded-ctl border border-line-strong bg-brand px-4 py-3 text-sm font-bold text-brand-ink shadow-hard-sm transition-transform hover:-translate-y-0.5"
          >
            <L tr="+ Yeni araştırma" en="+ New research" />
          </a>

          <nav aria-label="Workspace" className="flex flex-col gap-0.5">
            <span
              aria-current="page"
              className="rounded-ctl border border-line-strong bg-surface px-3 py-2 text-sm font-semibold text-ink"
            >
              <L tr="Çalışma alanı" en="Workspace" />
            </span>
            <a
              href="#gecmis"
              className="rounded-ctl px-3 py-2 text-sm text-ink-soft transition-colors hover:text-brand"
            >
              <L tr="Araştırma geçmişi" en="Research history" />
            </a>
            <SoonItem label={<L tr="Kaydedilenler" en="Saved" />} />
            <Link
              href={ROUTES.home}
              className="rounded-ctl px-3 py-2 text-sm text-ink-soft transition-colors hover:text-brand"
            >
              <L tr="Tanıtım sayfası" en="Landing page" />
            </Link>
          </nav>

          {/* Right under the menu, not at the bottom of the (page-tall) sidebar. */}
          <div className="flex flex-col gap-3 border-t border-line-strong/30 pt-5">
            <div className="flex items-center gap-2 self-start">
              <LanguageToggle />
              <ThemeToggle />
            </div>
            <AccountBox />
          </div>
        </div>
      </aside>

      <main className="min-w-0 px-4 py-8 sm:px-8 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
