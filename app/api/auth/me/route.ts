import { connection } from "next/server";

import { isDeveloperEmail } from "@/lib/auth/developers";
import { UNLIMITED_QUOTA, getResearchQuota } from "@/lib/history/quota";
import type { AuthMeResponse } from "@/lib/research/types";
import { privateJson } from "@/lib/server/api-response";
import { isAuthEnabled } from "@/lib/supabase/config";
import { createSupabaseServerClient, getSessionUser } from "@/lib/supabase/server";

/**
 * GET /api/auth/me →
 * { user: { id, email } | null, authEnabled, developer, quota: { used, limit, remaining, unlimited? } | null }
 */
export async function GET() {
  // Per-visitor answer: always run at request time, never prerender at build.
  await connection();
  const supabase = await createSupabaseServerClient();
  const user = await getSessionUser(supabase);
  const developer = isDeveloperEmail(user?.email);
  const response: AuthMeResponse = {
    user,
    authEnabled: isAuthEnabled(),
    developer,
    quota: !user || !supabase ? null : developer ? UNLIMITED_QUOTA : await getResearchQuota(supabase),
  };
  return privateJson(response);
}
