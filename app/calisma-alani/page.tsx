import type { Metadata } from "next";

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
      <WorkspaceShell active="workspace">
        <div className="space-y-12">
          <WorkspaceIntro />

          <ResearchWorkspace showHistory />
        </div>
      </WorkspaceShell>
    </div>
  );
}
