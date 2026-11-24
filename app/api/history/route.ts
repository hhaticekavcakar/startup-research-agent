import { listHistory } from "@/lib/history/store";
import { apiError, languageOf, privateJson } from "@/lib/server/api-response";
import { createSupabaseServerClient, getSessionUser } from "@/lib/supabase/server";

/**
 * GET /api/history → HistoryListItem[] (the signed-in user's last 50 researches, newest first)
 * 401 AUTH_REQUIRED when signed out | 503 AUTH_UNAVAILABLE when accounts are off
 */
export async function GET(request: Request) {
  const language = languageOf(request);
  const supabase = await createSupabaseServerClient();
  if (!supabase) return apiError("AUTH_UNAVAILABLE", language);
  if (!(await getSessionUser(supabase))) return apiError("AUTH_REQUIRED", language);

  try {
    return privateJson(await listHistory(supabase));
  } catch (err) {
    console.error("[history]", err);
    return apiError("INTERNAL_ERROR", language);
  }
}
