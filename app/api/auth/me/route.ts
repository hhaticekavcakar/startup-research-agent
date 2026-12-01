import { connection } from "next/server";

import { getResearchQuota } from "@/lib/history/quota";
import type { AuthMeResponse } from "@/lib/research/types";
import { privateJson } from "@/lib/server/api-response";
import { isAuthEnabled } from "@/lib/supabase/config";
import { createSupabaseServerClient, getSessionUser } from "@/lib/supabase/server";

/** GET /api/auth/me → { user: { id, email } | null, authEnabled, quota: { used, limit, remaining } | null } */
export async function GET() {
  // Per-visitor answer: always run at request time, never prerender at build.
  await connection();
  const supabase = await createSupabaseServerClient();
  const user = await getSessionUser(supabase);
  const response: AuthMeResponse = {
    user,
    authEnabled: isAuthEnabled(),
    quota: user && supabase ? await getResearchQuota(supabase) : null,
  };
  return privateJson(response);
}
