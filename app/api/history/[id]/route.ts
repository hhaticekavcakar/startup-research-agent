import { deleteHistoryEntry, getHistoryEntry, isHistoryId } from "@/lib/history/store";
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
