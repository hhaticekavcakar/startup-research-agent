"use client";

import Link from "next/link";

import { useLang } from "@/components/i18n/Language";
import { ROUTES } from "@/lib/site";

import { SignOutButton } from "./SignOutButton";
import { useAuth } from "./useAuth";

/**
 * "Sign in" link, or the account's email with a sign-out button. Renders
 * nothing when accounts are off or the state is not known yet. `emailClassName`
 * says from which width on there is room for the email.
 */
export function AuthNav({ emailClassName }: { emailClassName: string }) {
  const { t } = useLang();
  const auth = useAuth();

  if (auth.status === "signed-out") {
    return (
      <Link
        href={ROUTES.login}
        className="whitespace-nowrap font-semibold text-ink transition-colors hover:text-brand"
      >
        {t("Giriş yap", "Sign in")}
      </Link>
    );
  }
  if (auth.status === "signed-in") {
    return (
      <span className="flex min-w-0 items-center gap-3 text-sm">
        <span
          title={auth.user.email}
          className={`hidden max-w-44 truncate text-ink-soft ${emailClassName}`}
        >
          {auth.user.email}
        </span>
        <SignOutButton className="font-semibold text-ink transition-colors hover:text-brand" />
      </span>
    );
  }
  return null;
}
