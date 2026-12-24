"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLayoutEffect, useState, type FormEvent } from "react";

import { useLang } from "@/components/i18n/Language";
import { signup } from "@/lib/auth/client";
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

/** Sign-in form, plus early-access sign-up (accounts wait for the team's approval). */
export function LoginPanel() {
  const params = useSearchParams();
  const [mode, setMode] = useState<"login" | "signup">(params.get("kayit") ? "signup" : "login");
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

  const tabs = (
    <div role="tablist" aria-label={t("Hesap", "Account")} className="mt-1 mb-5 grid grid-cols-2 gap-1 rounded-ctl border border-line bg-surface-2 p-1">
      {(
        [
          ["login", t("Giriş yap", "Sign in")],
          ["signup", t("Erken erişim", "Early access")],
        ] as const
      ).map(([value, label]) => (
        <button
          key={value}
          type="button"
          role="tab"
          aria-selected={mode === value}
          onClick={() => {
            setMode(value);
            setError(null);
          }}
          className={`rounded-ctl px-3 py-2 text-sm ${mode === value ? "bg-ink font-semibold text-surface" : "text-ink-soft hover:text-ink"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );

  if (mode === "signup") {
    return (
      <>
        {tabs}
        <SignupForm />
      </>
    );
  }

  return (
    <>
      {tabs}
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
        {t("Hesabın yok mu? ", "No account yet? ")}
        <button type="button" onClick={() => setMode("signup")} className="font-semibold text-brand underline underline-offset-4">
          {t("Erken erişim için kayıt ol", "Sign up for early access")}
        </button>
      </p>
    </>
  );
}

/**
 * Early-access sign-up. The account is created at once, but real research
 * opens only after the team approves it (supabase/migrations/004).
 */
function SignupForm() {
  const { lang, t } = useLang();
  const hydrated = useHydrated();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [reason, setReason] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<null | { confirmEmail: boolean }>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!email.trim() || password.length < 8) {
      setError(t("E-postanı ve en az 8 karakterli bir şifre yaz.", "Enter your email and a password of at least 8 characters."));
      return;
    }
    setPending(true);
    setError(null);
    try {
      const result = await signup({ email: email.trim(), password, name: name.trim(), reason: reason.trim() }, lang);
      setPassword("");
      setDone({ confirmEmail: result.needsEmailConfirmation });
    } catch (err) {
      const known = err instanceof ResearchRequestError ? err : null;
      setError(known?.message ?? t("Kayıt yapılamadı.", "Could not sign up."));
    } finally {
      setPending(false);
    }
  }

  if (done) {
    return (
      <div role="status">
        <Heading tr="Kaydın alındı 🎉" en="You're on the list 🎉" />
        <ol className="mt-5 space-y-3 text-sm leading-6 text-ink-soft">
          {done.confirmEmail && (
            <li>
              <strong className="text-ink">1. </strong>
              {t("E-postana gelen bağlantıyla adresini doğrula.", "Confirm your address with the link we emailed you.")}
            </li>
          )}
          <li>
            <strong className="text-ink">{done.confirmEmail ? "2. " : "1. "}</strong>
            {t(
              "Ekibimiz hesabını inceleyip onaylayacak. Onaylayınca sana e-posta atarız; sonra giriş yapıp gerçek araştırma yapabilirsin.",
              "Our team will review and approve your account. We'll email you when it's approved; then sign in and run real research.",
            )}
          </li>
          <li>
            <strong className="text-ink">{done.confirmEmail ? "3. " : "2. "}</strong>
            {t("Bu sırada örnek raporlara bakabilirsin.", "Meanwhile you can look at sample reports.")}
          </li>
        </ol>
        <div className="mt-6">
          <Link href={`${ROUTES.workspace}#arastir`} className={PRIMARY}>
            {t("Örnek rapora bak", "See a sample report")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <>
      <Heading tr="Erken erişim için kayıt ol" en="Sign up for early access" />
      <p className="mt-4 text-ink-soft">
        {t(
          "Rivalfolio beta aşamasında. Kaydını alıyoruz, hesabını onaylayınca araştırmaya başlıyorsun.",
          "Rivalfolio is in beta. Sign up now; you can start researching once we approve your account.",
        )}
      </p>
      <form method="post" onSubmit={handleSubmit} noValidate className="mt-6 space-y-5">
        <div>
          <label htmlFor="signup-name" className="text-sm font-semibold text-ink">
            {t("Adın", "Your name")} <span className="font-normal text-ink-faint">({t("isteğe bağlı", "optional")})</span>
          </label>
          <input id="signup-name" autoComplete="name" maxLength={80} value={name} onChange={(e) => setName(e.target.value)} disabled={pending} className={INPUT} />
        </div>
        <div>
          <label htmlFor="signup-email" className="text-sm font-semibold text-ink">{t("E-posta", "Email")}</label>
          <input id="signup-email" type="email" autoComplete="email" maxLength={254} value={email} onChange={(e) => setEmail(e.target.value)} disabled={pending} className={INPUT} />
        </div>
        <div>
          <label htmlFor="signup-password" className="text-sm font-semibold text-ink">{t("Şifre", "Password")}</label>
          <input id="signup-password" type="password" autoComplete="new-password" minLength={8} maxLength={72} value={password} onChange={(e) => setPassword(e.target.value)} disabled={pending} className={INPUT} />
          <p className="mt-1 text-xs text-ink-faint">{t("En az 8 karakter.", "At least 8 characters.")}</p>
        </div>
        <div>
          <label htmlFor="signup-reason" className="text-sm font-semibold text-ink">
            {t("Rivalfolio'yu ne için kullanacaksın?", "What will you use Rivalfolio for?")}{" "}
            <span className="font-normal text-ink-faint">({t("isteğe bağlı", "optional")})</span>
          </label>
          <textarea
            id="signup-reason"
            rows={2}
            maxLength={300}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            disabled={pending}
            placeholder={t("Örn: Kurmak istediğim işin rakiplerini görmek", "E.g. see the competitors of the business I want to start")}
            className={INPUT}
          />
        </div>
        {error && (
          <p role="alert" className="rounded-ctl border border-warn bg-warn-soft px-4 py-3 text-sm font-medium text-warn">
            {error}
          </p>
        )}
        <button type="submit" disabled={pending || !hydrated} className={PRIMARY}>
          {pending ? t("Kaydediliyor…", "Signing up…") : t("Kayıt ol", "Sign up")}
        </button>
      </form>
      <p className="mt-6 border-t border-line pt-4 text-xs leading-5 text-ink-faint">
        {t(
          "Fikirlerin ve e-postan yalnızca hizmet için kullanılır. Ayrıntılar: ",
          "Your ideas and email are used only for the service. Details: ",
        )}
        <Link href={ROUTES.privacy} className="underline underline-offset-4">
          {t("Gizlilik", "Privacy")}
        </Link>
        {" · "}
        <Link href={ROUTES.terms} className="underline underline-offset-4">
          {t("Kullanım koşulları", "Terms of use")}
        </Link>
      </p>
    </>
  );
}
