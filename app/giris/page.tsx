import type { Metadata } from "next";
import { Suspense } from "react";

import { LoginPanel } from "@/components/auth/LoginPanel";
import { L } from "@/components/i18n/Language";
import { SiteFooter } from "@/components/site/SiteFooter";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Giriş yap — ${SITE_NAME}`,
};

export default function LoginPage() {
  return (
    <div className="flex flex-1 flex-col">
      <SiteHeader />
      <main className="flex-1">
        <div className="mx-auto max-w-xl px-4 py-14 sm:py-24">
          <div className="rounded-card border-[1.5px] border-line-strong bg-surface p-6 shadow-hard-lg sm:p-8">
            <p className="font-mono text-xs tracking-wider text-ink-faint">
              <L tr="GİRİŞ" en="SIGN IN" />
            </p>
            {/* LoginPanel reads ?kayit=1 (useSearchParams), which needs a Suspense boundary. */}
            <Suspense>
              <LoginPanel />
            </Suspense>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
