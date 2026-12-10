"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useState, type FormEvent } from "react";

import { useLang } from "@/components/i18n/Language";
import { ResearchRequestError } from "@/lib/research/client";
import { ROUTES } from "@/lib/site";
import { useHydrated } from "@/lib/use-hydrated";

import { SignOutButton } from "./SignOutButton";
import { signIn, useAuth } from "./useAuth";

const PRIMARY =
  "rounded-ctl border border-line-strong bg-brand px-5 py-2.5 text-sm font-bold text-brand-ink shadow-hard-sm transition-transform hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0";
const SECONDARY =
  "rounded-ctl border border-line-strong bg-surface px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-surface-2";
const INPUT =
  "mt-2 block w-full rounded-ctl border border-line-strong bg-surface-2 px-4 py-3 text-base text-ink outline-none transition-colors placeholder:text-ink-faint focus:border-brand focus:ring-4 focus:ring-brand-soft disabled:cursor-not-allowed disabled:opacity-70";

function Heading({ tr, en }: { tr: string; en: string }) {
  const { t } = useLang();
  return (
    <h1 className="mt-2 font-display text-4xl font-black leading-tight tracking-tight text-ink">
      {t(tr, en)}
    </h1>
  );
}

/** Sign-in form. Sign-up is closed: accounts are opened by the team. */
export function LoginPanel() {
  const { lang, t } = useLang();
  const auth = useAuth();
  const router = useRouter();
  const hydrated = useHydrated();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Next.js keeps this page in memory after navigating away; the password and
  // an old error must not stay in it.
  useLayoutEffect(
    () => () => {
      setPassword("");
      setError(null);
    },
    [],
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError(t("E-posta ve şifreni yaz.", "Enter your email and password."));
      return;
    }
    setPending(true);
    setError(null);
    try {
      const switchedAccount = await signIn(email.trim(), password, lang);
      setPassword("");
      // Another account used this tab before: drop its pages from memory.
      if (switchedAccount) window.location.assign(ROUTES.workspace);
      else router.replace(ROUTES.workspace);
    } catch (err) {
      const known = err instanceof ResearchRequestError ? err : null;
      const wait = known?.retryAfterSeconds;
      setError(
        (known?.message ?? t("Giriş yapılamadı.", "Could not sign in.")) +
          (wait
            ? t(
                ` Yaklaşık ${wait} saniye sonra tekrar dene.`,
                ` Try again in about ${wait} seconds.`,
              )
            : ""),
      );
    } finally {
      setPending(false);
    }
  }

  const backLink = (
    <Link href="/#arastir" className={SECONDARY}>
      {t("Araştırmaya dön", "Back to research")}
    </Link>
  );

  if (auth.status === "signed-in") {
    return (
      <>
        <Heading tr="Giriş yapıldı" en="You are signed in" />
        <p className="mt-4 text-ink-soft [overflow-wrap:anywhere]">{auth.user.email}</p>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link href={ROUTES.workspace} className={PRIMARY}>
            {t("Çalışma alanına git", "Go to the workspace")}
          </Link>
          <SignOutButton className={SECONDARY} />
        </div>
      </>
    );
  }

  if (auth.status === "off") {
    return (
      <>
        <Heading tr="Hesaplar kapalı" en="Accounts are off" />
        <p className="mt-4 text-ink-soft">
          {t(
            "Bu sunucuda hesap sistemi kapalı. Giriş yapmadan araştırma yapabilirsin; sonuçlar kaydedilmez.",
            "The account system is off on this server. You can research without signing in; results are not saved.",
          )}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">{backLink}</div>
      </>
    );
  }

  const errorProps = {
    "aria-invalid": Boolean(error),
    "aria-describedby": error ? "login-error" : undefined,
  };

  return (
    <>
      <Heading tr="Hesabına giriş yap" en="Sign in to your account" />
      <p className="mt-4 text-ink-soft">
        {t(
          "Gerçek araştırma yapmak ve geçmişini görmek için giriş yap. Demo modu girişsiz çalışır.",
          "Sign in to run real research and see your history. Demo mode works without signing in.",
        )}
      </p>
      {/* method="post": even a native submit would never put the password into the URL. */}
      <form method="post" onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
        <div>
          <label htmlFor="login-email" className="text-sm font-semibold text-ink">
            {t("E-posta", "Email")}
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            autoComplete="username"
            maxLength={254}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            disabled={pending}
            {...errorProps}
            className={INPUT}
          />
        </div>
        <div>
          <label htmlFor="login-password" className="text-sm font-semibold text-ink">
            {t("Şifre", "Password")}
          </label>
          <input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            disabled={pending}
            {...errorProps}
            className={INPUT}
          />
        </div>
        {error && (
          <p
            id="login-error"
            role="alert"
            className="rounded-ctl border border-warn bg-warn-soft px-4 py-3 text-sm font-medium text-warn"
          >
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <button type="submit" disabled={pending || !hydrated} className={PRIMARY}>
            {pending ? t("Giriş yapılıyor…", "Signing in…") : t("Giriş yap", "Sign in")}
          </button>
          {backLink}
        </div>
      </form>
      <p className="mt-6 border-t border-line pt-4 text-xs leading-5 text-ink-faint">
        {t(
          "Yeni hesap kaydı kapalı; hesaplar proje ekibi tarafından açılıyor.",
          "Sign-up is closed; accounts are opened by the project team.",
        )}
      </p>
    </>
  );
}
