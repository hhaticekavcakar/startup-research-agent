import { connection } from "next/server";

import type { AuthMeResponse } from "@/lib/research/types";
import { privateJson } from "@/lib/server/api-response";
import { isAuthEnabled } from "@/lib/supabase/config";
import { getSessionUser } from "@/lib/supabase/server";

/** GET /api/auth/me → { user: { id, email } | null, authEnabled } */
export async function GET() {
  // Per-visitor answer: always run at request time, never prerender at build.
  await connection();
  const response: AuthMeResponse = {
    user: await getSessionUser(),
    authEnabled: isAuthEnabled(),
  };
  return privateJson(response);
}
