/**
 * Supabase connection settings. Both values are public by design (the
 * "publishable"/anon key only works together with Row Level Security), so they
 * may also reach the browser. No service-role key is used by this app.
 *
 * When they are not set, accounts and history are simply off: research works
 * as before without sign-in (local development, tests).
 */
export interface SupabaseConfig {
  url: string;
  anonKey: string;
}

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
  if (!url || !anonKey) return null;
  return { url, anonKey };
}

/** Accounts (sign-in, history, "live research needs sign-in") are on only when Supabase is configured. */
export function isAuthEnabled(): boolean {
  return getSupabaseConfig() !== null;
}

/** Supabase auth cookies are named "sb-<project>-auth-token" (possibly chunked: ".0", ".1"). */
export function hasSupabaseAuthCookie(cookieNames: Iterable<string>): boolean {
  for (const name of cookieNames) if (name.startsWith("sb-") && name.includes("-auth-token")) return true;
  return false;
}

/**
 * Hardens the session cookie options. The browser never talks to Supabase
 * directly (all auth goes through our Route Handlers), so JavaScript does not
 * need to read the session: `httpOnly` keeps it out of reach of injected
 * scripts, and `secure` keeps it on HTTPS in production.
 */
export function hardenCookieOptions<T extends object>(options: T | undefined): T & {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: string;
} {
  return {
    ...(options ?? ({} as T)),
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  };
}
