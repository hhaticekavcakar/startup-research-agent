"use client";

import { useState } from "react";

import { useLang } from "@/components/i18n/Language";

import { signOut } from "./useAuth";

export function SignOutButton({ className = "" }: { className?: string }) {
  const { lang, t } = useLang();
  const [status, setStatus] = useState<"idle" | "pending" | "failed">("idle");

  async function handleClick() {
    setStatus("pending");
    try {
      await signOut(lang); // reloads the page
    } catch {
      setStatus("failed");
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={status === "pending"}
      aria-live="polite"
      className={`whitespace-nowrap disabled:cursor-wait disabled:opacity-60 ${className}`}
    >
      {status === "pending"
        ? t("Çıkılıyor…", "Signing out…")
        : status === "failed"
          ? t("Çıkılamadı, tekrar dene", "Failed, try again")
          : t("Çıkış", "Sign out")}
    </button>
  );
}
