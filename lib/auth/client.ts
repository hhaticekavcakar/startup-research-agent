import { pick, type Language } from "@/lib/i18n";
import { ResearchRequestError } from "@/lib/research/client";
import type {
  AuthMeResponse,
  AuthUser,
  CompetitorResearchResult,
  HistoryListItem,
  ResearchApiError,
} from "@/lib/research/types";

/** Browser-side calls to the account and history API. UI components only use these. */

const TIMEOUT_MS = 20_000;

/**
 * Sends one request and returns the response when it succeeded. Failures become
 * a ResearchRequestError whose message is already in the interface language.
 */
async function send(
  path: string,
  lang: Language,
  init: { method?: string; body?: unknown; signal?: AbortSignal } = {},
): Promise<Response> {
  const timeout = AbortSignal.timeout(TIMEOUT_MS);
  let response: Response;
  try {
    response = await fetch(`${path}?${new URLSearchParams({ lang })}`, {
      method: init.method ?? "GET",
      cache: "no-store",
      ...(init.body === undefined
        ? {}
        : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(init.body) }),
      signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
    });
  } catch (err) {
    if (init.signal?.aborted) throw err;
    throw new ResearchRequestError(
      timeout.aborted
        ? pick(
            lang,
            "Sunucu zamanında yanıt vermedi. Lütfen tekrar dene.",
            "The server did not answer in time. Please try again.",
          )
        : pick(
            lang,
            "Sunucuya bağlanılamadı. İnternet bağlantını kontrol et.",
            "Could not reach the server. Check your internet connection.",
          ),
      { code: timeout.aborted ? "CLIENT_TIMEOUT" : "NETWORK_ERROR" },
    );
  }

  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as ResearchApiError | null;
    const retryAfter = Number(response.headers.get("Retry-After"));
    throw new ResearchRequestError(
      body?.error ??
        pick(
          lang,
          `İstek başarısız oldu (HTTP ${response.status}).`,
          `The request failed (HTTP ${response.status}).`,
        ),
      {
        code: body?.code,
        status: response.status,
        retryAfterSeconds: Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : undefined,
      },
    );
  }
  return response;
}

export async function fetchMe(lang: Language): Promise<AuthMeResponse> {
  return (await send("/api/auth/me", lang)).json();
}

/** The password only travels in the request body; it is never stored or logged here. */
export async function login(email: string, password: string, lang: Language): Promise<AuthUser> {
  const response = await send("/api/auth/login", lang, {
    method: "POST",
    body: { email, password, language: lang },
  });
  return ((await response.json()) as { user: AuthUser }).user;
}

/** Early-access sign-up; the account waits for the team's approval (see /api/auth/signup). */
export async function signup(
  details: { email: string; password: string; name: string; reason: string },
  lang: Language,
): Promise<{ user: AuthUser | null; needsEmailConfirmation: boolean }> {
  const response = await send("/api/auth/signup", lang, {
    method: "POST",
    body: { ...details, language: lang },
  });
  return (await response.json()) as { user: AuthUser | null; needsEmailConfirmation: boolean };
}

export async function logout(lang: Language): Promise<void> {
  await send("/api/auth/logout", lang, { method: "POST" });
}

export async function fetchHistory(
  lang: Language,
  signal?: AbortSignal,
): Promise<HistoryListItem[]> {
  return (await send("/api/history", lang, { signal })).json();
}

export async function fetchHistoryEntry(
  id: string,
  lang: Language,
): Promise<CompetitorResearchResult> {
  return (await send(`/api/history/${encodeURIComponent(id)}`, lang)).json();
}

/** Saves the user's note on a saved research ("" clears it); returns the stored note. */
export async function saveHistoryNote(id: string, note: string, lang: Language): Promise<string> {
  const response = await send(`/api/history/${encodeURIComponent(id)}`, lang, {
    method: "PATCH",
    body: { note },
  });
  return ((await response.json()) as { note: string }).note;
}

export async function deleteHistoryEntry(id: string, lang: Language): Promise<void> {
  await send(`/api/history/${encodeURIComponent(id)}`, lang, { method: "DELETE" });
}
