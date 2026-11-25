"use client";

import { useAuth } from "@/components/auth/useAuth";
import { useLang } from "@/components/i18n/Language";

/** Workspace title; the text below it follows the sign-in state. */
export function WorkspaceIntro() {
  const { t } = useLang();
  const { status } = useAuth();

  return (
    <header>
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
              "Tamamlanan gerçek araştırmaların geçmişine kaydedilir; aşağıdaki listeden yeniden açabilirsin. Demo sonuçları kaydedilmez.",
              "Your completed real research is saved to your history; you can reopen it from the list below. Demo results are not saved.",
            )
          : status === "signed-out"
            ? t(
                "Demo modunu girişsiz kullanabilirsin. Gerçek araştırma ve geçmiş için giriş yapman gerekir.",
                "You can use Demo mode without signing in. Real research and history need you to sign in.",
              )
            : status === "off"
              ? t(
                  "Hesap açmadan araştırma yapabilirsin. Bu sunucuda sonuçlar kaydedilmez; sayfayı yenileyince ya da kapatınca kaybolur.",
                  "You can research without an account. Results are not saved on this server; they disappear when you refresh or close the page.",
                )
              : null}
      </p>
    </header>
  );
}
