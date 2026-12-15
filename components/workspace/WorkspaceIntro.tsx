"use client";

import { useAuth } from "@/components/auth/useAuth";
import { useLang } from "@/components/i18n/Language";

/** Workspace title; the text below it follows the sign-in state. */
export function WorkspaceIntro() {
  const { t } = useLang();
  const { status } = useAuth();

  return (
    // Hidden while a report is open, so the report starts at the top of the screen.
    <header className="in-data-[report=open]:hidden">
      <p className="font-mono text-xs tracking-wider text-ink-faint">
        {status === "signed-out" || status === "off"
          ? t("ÇALIŞMA ALANI · MİSAFİR", "WORKSPACE · GUEST")
          : t("ÇALIŞMA ALANI", "WORKSPACE")}
      </p>
      <h1 className="mt-2 font-display text-4xl font-black leading-tight tracking-tight text-ink sm:text-5xl">
        {t("Bugün ", "Which idea are we ")}
        <em className="text-brand">{t("hangi fikri", "researching")}</em>
        {t(" araştırıyoruz?", " today?")}
      </h1>
      <p className="mt-3 min-h-12 max-w-2xl text-ink-soft">
        {status === "signed-in"
          ? t(
              "İstediğin araştırmaları hesabına kaydedebilir, aşağıdaki listeden yeniden açabilirsin.",
              "You can save the research you want to your account and reopen it from the list below.",
            )
          : status === "signed-out"
            ? t(
                "Örnek bir raporla hemen başlayabilirsin. Kendi fikrini araştırmak ve kaydetmek için giriş yap.",
                "Start right away with a sample report. Sign in to research your own idea and save it.",
              )
            : status === "off"
              ? t(
                  "Hesap açmadan araştırabilirsin. Sonuçların bu sekmede kalır; sayfayı kapatınca kaybolur, o yüzden PDF olarak indirmeyi unutma.",
                  "You can research without an account. Your results stay in this tab and disappear when you close it, so remember to download the PDF.",
                )
              : null}
      </p>
    </header>
  );
}
