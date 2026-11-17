import Link from "next/link";
import type { ReactNode } from "react";

import { Logo } from "@/components/site/Logo";
import { ThemeToggle } from "@/components/site/ThemeToggle";
import { ROUTES } from "@/lib/site";

function SoonItem({ label }: { label: string }) {
  return (
    <span
      aria-disabled="true"
      className="flex items-center justify-between gap-2 rounded-ctl px-3 py-2 text-sm text-ink-faint"
    >
      {label}
      <span className="rounded-full bg-tag px-1.5 py-px text-[10px] font-semibold text-tag-ink">
        Yakında
      </span>
    </span>
  );
}

/**
 * Sidebar + content frame for the signed-in workspace.
 * There are no accounts yet, so the sidebar says so instead of faking a user.
 */
export function WorkspaceShell({ children }: { children: ReactNode }) {
  return (
    <div className="calm flex flex-1 flex-col lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <aside className="flex items-center justify-between gap-3 border-b border-line-strong/30 bg-surface/60 px-4 py-3 lg:flex-col lg:items-stretch lg:justify-start lg:gap-6 lg:border-b-0 lg:border-r lg:px-4 lg:py-6">
        <Logo />

        {/* Small screens: a compact top bar. */}
        <div className="flex items-center gap-3 lg:hidden">
          <ThemeToggle />
          <Link href={ROUTES.login} className="text-sm font-semibold text-ink hover:text-brand">
            Giriş yap
          </Link>
        </div>

        <div className="hidden lg:flex lg:flex-1 lg:flex-col lg:gap-6">
          <a
            href="#arastir"
            className="rounded-ctl border border-line-strong bg-brand px-4 py-3 text-sm font-bold text-brand-ink shadow-hard-sm transition-transform hover:-translate-y-0.5"
          >
            + Yeni araştırma
          </a>

          <nav aria-label="Çalışma alanı" className="flex flex-col gap-0.5">
            <span
              aria-current="page"
              className="rounded-ctl border border-line-strong bg-surface px-3 py-2 text-sm font-semibold text-ink"
            >
              Çalışma alanı
            </span>
            <SoonItem label="Araştırmalar" />
            <SoonItem label="Kaydedilenler" />
            <Link
              href={ROUTES.home}
              className="rounded-ctl px-3 py-2 text-sm text-ink-soft transition-colors hover:text-brand"
            >
              Tanıtım sayfası
            </Link>
          </nav>

          <div className="mt-auto flex flex-col gap-3">
            <ThemeToggle className="self-start" />
            <div className="rounded-card border border-line bg-surface p-3.5">
              <p className="text-sm font-semibold text-ink">Misafir kullanım</p>
              <p className="mt-1 text-xs leading-5 text-ink-faint">
                Giriş yapılmadı. Hesap sistemi henüz geliştirilmedi.
              </p>
              <Link
                href={ROUTES.login}
                className="mt-2 inline-block text-xs font-semibold text-brand hover:underline"
              >
                Giriş yap
              </Link>
            </div>
          </div>
        </div>
      </aside>

      <main className="min-w-0 px-4 py-8 sm:px-8 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-6xl">{children}</div>
      </main>
    </div>
  );
}
