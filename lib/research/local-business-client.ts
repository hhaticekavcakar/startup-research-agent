import { pick, type Language } from "@/lib/i18n";

import type { LocalBusinessApiError, LocalBusinessRequest, LocalBusinessResult } from "./local-business";

/** A live local research is a few searches and model calls; the server times out earlier. */
const CLIENT_TIMEOUT_MS = 120_000;

export class LocalBusinessRequestError extends Error {
  constructor(
    message: string,
    readonly fieldErrors?: LocalBusinessApiError["fieldErrors"],
  ) {
    super(message);
    this.name = "LocalBusinessRequestError";
  }
}

/** Browser-side entry point: `POST /api/local-business` (live web search, uses the research quota). */
export async function startLocalBusinessResearch(
  request: LocalBusinessRequest,
  options: { language: Language; signal?: AbortSignal },
): Promise<LocalBusinessResult> {
  const lang = options.language;
  const timeout = AbortSignal.timeout(CLIENT_TIMEOUT_MS);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;

  let response: Response;
  try {
    response = await fetch("/api/local-business", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request),
      signal,
    });
  } catch (err) {
    if (options.signal?.aborted) throw err;
    throw new LocalBusinessRequestError(
      timeout.aborted
        ? pick(lang, "Araştırma 2 dakika içinde tamamlanamadı. Lütfen tekrar deneyin.", "The research did not finish within 2 minutes. Please try again.")
        : pick(lang, "Sunucuya bağlanılamadı. İnternet bağlantını kontrol et.", "Could not reach the server. Check your internet connection."),
    );
  }

  if (response.status === 404) {
    throw new LocalBusinessRequestError(
      pick(
        lang,
        "Gerçek yerel araştırma henüz açılmadı. Şimdilik Bostanlı örneğine bakabilirsin.",
        "Live local research is not open yet. For now you can look at the Bostanlı example.",
      ),
    );
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as LocalBusinessApiError | null;
    throw new LocalBusinessRequestError(
      body?.error ?? pick(lang, `Araştırma başarısız oldu (HTTP ${response.status}).`, `Research failed (HTTP ${response.status}).`),
      body?.fieldErrors,
    );
  }
  return (await response.json()) as LocalBusinessResult;
}
