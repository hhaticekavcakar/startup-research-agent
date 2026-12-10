import "server-only";

import { isLanguage, type Language } from "../i18n";
import { ERROR_HTTP_STATUS, errorBody } from "../research/server/errors";
import type { ResearchErrorCode } from "../research/types";

/** Message language: the body's `language`, else `?lang=`, else Turkish. */
export function languageOf(request: Request, body?: unknown): Language {
  const fromBody = (body as { language?: unknown } | null | undefined)?.language;
  if (isLanguage(fromBody)) return fromBody;
  const fromQuery = new URL(request.url).searchParams.get("lang");
  return isLanguage(fromQuery) ? fromQuery : "tr";
}

/** JSON error in the shared `{ error, code }` shape with the code's HTTP status. */
export function apiError(
  code: ResearchErrorCode,
  language: Language,
  options: { retryAfterSeconds?: number } = {},
): Response {
  return Response.json(errorBody(code, {}, language), {
    status: ERROR_HTTP_STATUS[code],
    headers: {
      "Cache-Control": "no-store",
      ...(options.retryAfterSeconds ? { "Retry-After": String(options.retryAfterSeconds) } : {}),
    },
  });
}

/** JSON success that must never be cached (user-specific data). */
export function privateJson(data: unknown, init: ResponseInit = {}): Response {
  return Response.json(data, {
    ...init,
    headers: { "Cache-Control": "no-store", ...(init.headers ?? {}) },
  });
}
