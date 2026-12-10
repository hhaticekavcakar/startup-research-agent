import type { Metadata } from "next";

import { L } from "@/components/i18n/Language";
import { LocalBusinessDemo } from "@/components/research/LocalBusinessDemo";
import { ResearchWorkspace } from "@/components/research/ResearchWorkspace";
import { WorkspaceIntro } from "@/components/workspace/WorkspaceIntro";
import { WorkspaceShell } from "@/components/workspace/WorkspaceShell";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Çalışma alanı — ${SITE_NAME}`,
  description: "Yeni araştırma başlat, kayıtlı araştırmalarını yeniden aç.",
};

export default function WorkspacePage() {
  return (
    <div className="flex flex-1 flex-col">
      <WorkspaceShell>
        <div className="space-y-12">
          <WorkspaceIntro />

          <ResearchWorkspace showHistory beforeHistory={<div className="mt-10"><LocalBusinessDemo /></div>} />

          <section className="rounded-card bg-tag px-5 py-4 text-tag-ink">
            <p className="font-mono text-[11px] font-medium tracking-wider"><L tr="YOL HARİTASINDA" en="ON THE ROADMAP" /></p>
            <p className="mt-1 font-display text-xl font-bold leading-snug">
              <L tr="Patent araştırması" en="Patent research" />
            </p>
            <p className="mt-1 text-sm leading-6">
              <L
                tr="Bugün rakip, pazar ve hibe araştırması çalışıyor."
                en="Competitor, market and grant research work today."
              />
            </p>
          </section>
        </div>
      </WorkspaceShell>
    </div>
  );
}
