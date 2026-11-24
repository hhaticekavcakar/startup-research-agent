import { checkRateLimit, clientKey } from "@/lib/research/server/rate-limit";
import type { AuthUser } from "@/lib/research/types";
import { apiError, languageOf, privateJson } from "@/lib/server/api-response";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * POST /api/auth/login  Body: { email, password, language? }
 * 200 { user } and the session cookies | 401 INVALID_CREDENTIALS | 503 AUTH_UNAVAILABLE
 * Accounts are created by the team (sign-up is closed), so there is no sign-up route.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", languageOf(request));
  }
  const language = languageOf(request, body);

  // Separate bucket from research, so failed logins cannot use up research requests.
  const limit = checkRateLimit(`login:${clientKey(request.headers)}`);
  if (!limit.allowed) {
    return apiError("RATE_LIMITED", language, { retryAfterSeconds: limit.retryAfterSeconds });
  }

  const raw = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const email = typeof raw.email === "string" ? raw.email.trim().toLowerCase() : "";
  const password = typeof raw.password === "string" ? raw.password : "";
  if (!EMAIL_RE.test(email) || email.length > 254 || password.length < 6 || password.length > 72) {
    return apiError("INVALID_CREDENTIALS", language);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return apiError("AUTH_UNAVAILABLE", language);

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    // Supabase unreachable or failing: not the user's fault, say so.
    const status = error?.status ?? 0;
    if (error?.name === "AuthRetryableFetchError" || status === 0 || status >= 500) {
      console.warn(`[auth] Supabase unavailable during login: ${error?.name ?? "-"} status=${status}`);
      return apiError("AUTH_UNAVAILABLE", language);
    }
    // Same answer for "no such user" and "wrong password" (no account probing).
    console.info(`[auth] login failed status=${status}`);
    return apiError("INVALID_CREDENTIALS", language);
  }

  const user: AuthUser = { id: data.user.id, email: data.user.email ?? email };
  return privateJson({ user });
}
