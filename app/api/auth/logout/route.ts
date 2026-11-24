import { privateJson } from "@/lib/server/api-response";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** POST /api/auth/logout → 200 { ok: true } and the session cookies cleared. */
export async function POST() {
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    const { error } = await supabase.auth.signOut();
    if (error) console.warn("[auth] sign-out failed:", error.message);
  }
  return privateJson({ ok: true });
}
