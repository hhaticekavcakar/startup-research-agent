"use client";

import Link from "next/link";

import { useLang } from "@/components/i18n/Language";
import { ROUTES } from "@/lib/site";

import { SignOutButton } from "./SignOutButton";
import { useAuth } from "./useAuth";

/** Account status in the workspace sidebar. */
export function AccountBox() {
  const { t } = useLang();
  const auth = useAuth();
  if (auth.status === "loading") return null;

  const signedIn = auth.status === "signed-in";
  return (
    <div className="rounded-card border border-line bg-surface p-3.5">
      <p
        title={signedIn ? auth.user.email : undefined}
        className="truncate text-sm font-semibold text-ink"
      >
        {signedIn ? auth.user.email : t("Misafir kullanım", "Guest use")}
      </p>
      <p className="mt-1 text-xs leading-5 text-ink-faint">
        {signedIn
          ? t(
              "Tamamlanan gerçek araştırmaların kaydedilir.",
              "Your completed real research is saved.",
            )
          : auth.status === "signed-out"
            ? t(
                "Gerçek araştırma ve geçmiş için giriş yap.",
                "Sign in for real research and history.",
              )
            : auth.status === "off"
              ? t(
                  "Bu sunucuda hesap sistemi kapalı; sonuçlar kaydedilmez.",
                  "Accounts are off on this server; results are not saved.",
                )
              : t("Hesap durumu alınamadı.", "The account status could not be loaded.")}
      </p>
      {signedIn && (
        <SignOutButton className="mt-2 text-xs font-semibold text-brand hover:underline" />
      )}
      {auth.status === "signed-out" && (
        <Link
          href={ROUTES.login}
          className="mt-2 inline-block text-xs font-semibold text-brand hover:underline"
        >
          {t("Giriş yap", "Sign in")}
        </Link>
      )}
    </div>
  );
}
