import type { Metadata } from "next";

import { L } from "@/components/i18n/Language";
import { LocalBusinessDemo } from "@/components/research/LocalBusinessDemo";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Dükkân araştırması — ${SITE_NAME}`,
  description: "Mahallende açacağın dükkân için yakındaki rakipler, fiyatlar, izinler ve destekler.",
};

/** Local shop research on its own page, apart from the startup idea research. */
export default function ShopResearchPage() {
  return (
    <div className="flex flex-1 flex-col">
      <WorkspaceShell active="shop">
        <div className="space-y-10">
          <header>
            <p className="font-mono text-xs tracking-wider text-ink-faint">
              <L tr="DÜKKÂN ARAŞTIRMASI" en="SHOP RESEARCH" />
            </p>
            <h1 className="mt-2 font-display text-4xl font-black leading-tight tracking-tight text-ink sm:text-5xl">
              <L tr="Mahallende " en="Opening a " />
              <em className="text-brand">
                <L tr="dükkân" en="shop" />
              </em>
              <L tr=" mı açacaksın?" en=" near you?" />
            </h1>
            <p className="mt-3 max-w-2xl text-ink-soft">
              <L
                tr="Kafe, pastane, kuaför… İşletme türünü ve yerini yaz; yakındaki rakipleri, fiyatları, gereken izinleri ve başvurabileceğin destekleri kaynaklarıyla çıkaralım."
                en="Café, bakery, hair salon… Write the type of business and where; we find nearby competitors, prices, the permits you need and the support you can apply for, with sources."
              />
            </p>
          </header>

          <LocalBusinessDemo />
        </div>
      </WorkspaceShell>
    </div>
  );
}
