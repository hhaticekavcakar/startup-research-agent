import type { Metadata } from "next";
import Link from "next/link";

import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { ROUTES, SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Giriş yap — ${SITE_NAME}`,
};

/**
 * Placeholder for the future login page. It intentionally has no form:
 * there is no authentication yet. The route exists so header links and
 * redirects already point at the right place when auth is added.
 */
export default function LoginPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-xl px-4 py-14 sm:py-24">
          <div className="rounded-card border-[1.5px] border-line-strong bg-surface p-6 shadow-hard-lg sm:p-8">
            <p className="font-mono text-xs tracking-wider text-ink-faint">GİRİŞ</p>
            <h1 className="mt-2 font-display text-4xl font-black leading-tight tracking-tight text-ink">
              Giriş sistemi <em className="text-brand">henüz yok</em>
            </h1>
            <p className="mt-4 text-ink-soft">
              Hesap açma ve giriş henüz geliştirilmedi. Şimdilik hesap olmadan araştırma yapabilirsin;
              sonuçlar kaydedilmez.
            </p>
            <p className="mt-2 text-sm text-ink-faint">
              Hesaplar eklendiğinde giriş bu sayfadan yapılacak.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/#arastir"
                className="rounded-ctl border border-line-strong bg-brand px-5 py-2.5 text-sm font-bold text-brand-ink shadow-hard-sm transition-transform hover:-translate-y-0.5"
              >
                Araştırmaya dön
              </Link>
              <Link
                href={ROUTES.workspace}
                className="rounded-ctl border border-line-strong bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-2"
              >
                Çalışma alanını gör
              </Link>
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
