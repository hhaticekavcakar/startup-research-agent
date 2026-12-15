import { checkRateLimit, clientKey } from "@/lib/research/server/rate-limit";
import type { AuthUser } from "@/lib/research/types";
import { apiError, languageOf, privateJson } from "@/lib/server/api-response";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function cleanText(value: unknown, max: number): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim().slice(0, max) : "";
}

/**
 * POST /api/auth/signup  Body: { email, password, name?, reason?, language? }
 * 200 { user | null, needsEmailConfirmation } | 409 EMAIL_TAKEN | 422 INVALID_REQUEST
 *
 * Early-access sign-up. The account is created right away but starts with a
 * research limit of 0 (migration 004): the user can sign in and see sample
 * reports, and real research opens only after the team approves the account
 * by adding a research_quota row.
 */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("INVALID_JSON", languageOf(request));
  }
  const language = languageOf(request, body);

  // Same bucket style as login: sign-up attempts cannot use up research requests.
  const limit = checkRateLimit(`signup:${clientKey(request.headers)}`);
  if (!limit.allowed) {
    return apiError("RATE_LIMITED", language, { retryAfterSeconds: limit.retryAfterSeconds });
  }

  const raw = (typeof body === "object" && body !== null ? body : {}) as Record<string, unknown>;
  const email = typeof raw.email === "string" ? raw.email.trim().toLowerCase() : "";
  const password = typeof raw.password === "string" ? raw.password : "";
  const name = cleanText(raw.name, 80);
  const reason = cleanText(raw.reason, 300);
  if (!EMAIL_RE.test(email) || email.length > 254 || password.length < 8 || password.length > 72) {
    return apiError("INVALID_REQUEST", language);
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return apiError("AUTH_UNAVAILABLE", language);

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    // Shown to the team in Supabase (Authentication → Users → user metadata) when approving.
    options: { data: { name, reason, language, waitlist: true } },
  });

  if (error) {
    const status = error.status ?? 0;
    if (error.name === "AuthRetryableFetchError" || status === 0 || status >= 500) {
      console.warn(`[auth] Supabase unavailable during sign-up: ${error.name} status=${status}`);
      return apiError("AUTH_UNAVAILABLE", language);
    }
    if (/already|registered|exists/i.test(error.message)) return apiError("EMAIL_TAKEN", language);
    console.info(`[auth] sign-up failed status=${status}`);
    return apiError("INVALID_REQUEST", language);
  }

  // With "Confirm email" on in Supabase there is no session yet: the user
  // confirms the email first. An existing confirmed address comes back with
  // no identities (Supabase hides it to prevent probing).
  if (data.user && data.user.identities && data.user.identities.length === 0) {
    return apiError("EMAIL_TAKEN", language);
  }
  const user: AuthUser | null =
    data.session && data.user ? { id: data.user.id, email: data.user.email ?? email } : null;
  return privateJson({ user, needsEmailConfirmation: !data.session });
}
