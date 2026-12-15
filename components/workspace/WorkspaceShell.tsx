import Link from "next/link";
import type { ReactNode } from "react";

import { AccountBox } from "@/components/auth/AccountBox";
import { AuthNav } from "@/components/auth/AuthNav";
import { L, LanguageToggle } from "@/components/i18n/Language";
import { Logo } from "@/components/site/Logo";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { ROUTES } from "@/lib/site";

function NavItem({ href, current, children }: { href: string; current: boolean; children: ReactNode }) {
  return current ? (
    <span
      aria-current="page"
      className="rounded-ctl border border-line-strong bg-surface px-3 py-2 text-sm font-semibold text-ink"
    >
      {children}
    </span>
  ) : (
    <Link href={href} className="rounded-ctl px-3 py-2 text-sm text-ink-soft transition-colors hover:text-brand">
      {children}
    </Link>
  );
}

/** Sidebar + content frame for the workspace (open to guests too). */
export function WorkspaceShell({
  children,
  active,
}: {
  children: ReactNode;
  active: "workspace" | "shop";
}) {
  // While a report is open the sidebar folds into a top bar, so the report has room (see ResearchWorkspace).
  return (
    <div className="calm flex flex-1 flex-col lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)] lg:in-data-[report=open]:grid-cols-1">
      <aside className="flex items-center justify-between gap-3 border-b border-line-strong/30 bg-surface/60 px-4 py-3 lg:flex-col lg:items-stretch lg:justify-start lg:gap-6 lg:border-b-0 lg:border-r lg:px-4 lg:py-6 lg:in-data-[report=open]:flex-row lg:in-data-[report=open]:items-center lg:in-data-[report=open]:justify-between lg:in-data-[report=open]:border-r-0 lg:in-data-[report=open]:border-b lg:in-data-[report=open]:px-8 lg:in-data-[report=open]:py-3">
        <Logo />

        {/* Small screens: a compact top bar. */}
        <div className="flex items-center gap-3 lg:hidden lg:in-data-[report=open]:flex">
          <LanguageToggle />
          <ThemeToggle />
          <AuthNav emailClassName="sm:inline" />
        </div>

        <div className="hidden lg:flex lg:flex-1 lg:flex-col lg:gap-6 lg:in-data-[report=open]:hidden">
          <Link
            href={active === "workspace" ? "#arastir" : ROUTES.workspace}
            className="rounded-ctl border border-line-strong bg-brand px-4 py-3 text-sm font-bold text-brand-ink shadow-hard-sm transition-transform hover:-translate-y-0.5"
          >
            <L tr="+ Yeni araştırma" en="+ New research" />
          </Link>

          <nav aria-label="Workspace" className="flex flex-col gap-0.5">
            <NavItem href={ROUTES.workspace} current={active === "workspace"}>
              <L tr="Startup fikri araştırması" en="Startup idea research" />
            </NavItem>
            {active === "workspace" && (
              <a
                href="#gecmis"
                className="rounded-ctl px-3 py-2 text-sm text-ink-soft transition-colors hover:text-brand"
              >
                <L tr="Araştırma geçmişi" en="Research history" />
              </a>
            )}
            <Link
              href={ROUTES.home}
              className="rounded-ctl px-3 py-2 text-sm text-ink-soft transition-colors hover:text-brand"
            >
              <L tr="Tanıtım sayfası" en="Landing page" />
            </Link>
          </nav>

          <div>
            <p className="px-3 font-mono text-[10px] font-medium tracking-wider text-ink-faint uppercase">
              <L tr="Diğer araçlar" en="Other tools" />
            </p>
            <div className="mt-1 flex flex-col gap-0.5">
              <NavItem href={ROUTES.shop} current={active === "shop"}>
                <L tr="Dükkân araştırması" en="Shop research" />
              </NavItem>
            </div>
          </div>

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
        <div className="mx-auto max-w-6xl">
          {/* Small screens: the sidebar menu is hidden; the shop tool stays a quiet link. */}
          <nav aria-label="Workspace" className="mb-6 flex justify-end text-sm lg:hidden">
            {active === "shop" ? (
              <Link href={ROUTES.workspace} className="font-semibold text-ink-soft underline underline-offset-4 hover:text-brand">
                <L tr="← Startup fikri araştırması" en="← Startup idea research" />
              </Link>
            ) : (
              <Link href={ROUTES.shop} className="text-ink-faint underline underline-offset-4 hover:text-brand">
                <L tr="Diğer araç: Dükkân araştırması →" en="Other tool: Shop research →" />
              </Link>
            )}
          </nav>
          {children}
        </div>
      </main>
    </div>
  );
}
