import {
  cleanNote,
  deleteHistoryEntry,
  getHistoryEntry,
  isHistoryId,
  updateHistoryNote,
} from "@/lib/history/store";
import { apiError, languageOf, privateJson } from "@/lib/server/api-response";
import { createSupabaseServerClient, getSessionUser } from "@/lib/supabase/server";

type Context = { params: Promise<{ id: string }> };

/** Shared checks: accounts on, signed in, well-formed id. */
async function prepare(request: Request, context: Context) {
  const language = languageOf(request);
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { error: apiError("AUTH_UNAVAILABLE", language) } as const;
  if (!(await getSessionUser(supabase))) return { error: apiError("AUTH_REQUIRED", language) } as const;
  const { id } = await context.params;
  // Another user's id looks exactly like a missing one (RLS hides it): always 404.
  if (!isHistoryId(id)) return { error: apiError("NOT_FOUND", language) } as const;
  return { supabase, id, language } as const;
}

/** GET /api/history/:id → CompetitorResearchResult (with historyId) | 404 NOT_FOUND */
export async function GET(request: Request, context: Context) {
  const ready = await prepare(request, context);
  if ("error" in ready) return ready.error;
  try {
    const entry = await getHistoryEntry(ready.supabase, ready.id);
    return entry ? privateJson(entry) : apiError("NOT_FOUND", ready.language);
  } catch (err) {
    console.error("[history]", err);
    return apiError("INTERNAL_ERROR", ready.language);
  }
}

/** DELETE /api/history/:id → 204 | 404 NOT_FOUND */
export async function DELETE(request: Request, context: Context) {
  const ready = await prepare(request, context);
  if ("error" in ready) return ready.error;
  try {
    const deleted = await deleteHistoryEntry(ready.supabase, ready.id);
    return deleted
      ? new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } })
      : apiError("NOT_FOUND", ready.language);
  } catch (err) {
    console.error("[history]", err);
    return apiError("INTERNAL_ERROR", ready.language);
  }
}

/** Largest request body accepted for a note (the note itself is ≤ 1000 characters). */
const MAX_NOTE_BODY_BYTES = 8 * 1024;

/**
 * PATCH /api/history/:id  body: { note: string } (≤ 1000 characters, "" clears it)
 * → 200 { note } | 400 INVALID_JSON / INVALID_REQUEST | 404 NOT_FOUND
 * Only the note changes; the saved research result is never edited.
 */
export async function PATCH(request: Request, context: Context) {
  const ready = await prepare(request, context);
  if ("error" in ready) return ready.error;

  const text = await request.text().catch(() => "");
  if (new TextEncoder().encode(text).length > MAX_NOTE_BODY_BYTES) {
    return apiError("INVALID_REQUEST", ready.language);
  }
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return apiError("INVALID_JSON", ready.language);
  }
  const note = cleanNote((body as { note?: unknown } | null)?.note);
  if (note === null) return apiError("INVALID_REQUEST", ready.language);

  try {
    const saved = await updateHistoryNote(ready.supabase, ready.id, note);
    if (saved === "unavailable") {
      console.error("[history] note column missing: run supabase/migrations/005_research_history_note.sql");
      return apiError("INTERNAL_ERROR", ready.language);
    }
    return saved === null ? apiError("NOT_FOUND", ready.language) : privateJson({ note: saved });
  } catch (err) {
    console.error("[history]", err);
    return apiError("INTERNAL_ERROR", ready.language);
  }
}
