import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { getSupabaseConfig } from "./config";

/**
 * Service-role Supabase client: bypasses Row Level Security. SERVER ONLY, and
 * used for exactly one thing: refunding a research credit after a research
 * failed completely (refund_research_credit is granted to the service role
 * only, so users can never refund their own research).
 *
 * The key lives only in the hosting provider's environment settings
 * (SUPABASE_SERVICE_ROLE_KEY), never in git and never in the browser.
 * Returns null when it is not set: refunds are then skipped (logged).
 */
let admin: SupabaseClient | null | undefined;

export function getSupabaseAdmin(): SupabaseClient | null {
  if (admin !== undefined) return admin;
  const config = getSupabaseConfig();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  admin =
    config && key
      ? createClient(config.url, key, { auth: { persistSession: false, autoRefreshToken: false } })
      : null;
  return admin;
}
