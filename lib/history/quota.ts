import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { ResearchQuota } from "../research/types";

/**
 * Per-user research credits (supabase/migrations/002_research_quota.sql).
 * The limit and the counting live in the database, so the browser cannot
 * change them; these calls run with the signed-in user's session.
 */

function toQuota(raw: unknown): ResearchQuota {
  const r = (raw ?? {}) as Record<string, unknown>;
  const used = Number(r.used) || 0;
  const limit = Number(r.limit) || 0;
  return { used, limit, remaining: Math.max(limit - used, 0) };
}

export type ConsumeResult = { allowed: boolean; quota: ResearchQuota };

/**
 * Uses one credit if one is left (atomic in the database). Throws when the
 * check itself fails (e.g. the migration was not run): callers must then
 * refuse the research rather than run it unlimited.
 */
export async function consumeResearchCredit(supabase: SupabaseClient): Promise<ConsumeResult> {
  const { data, error } = await supabase.rpc("consume_research_credit");
  if (error) throw new Error(`consume_research_credit failed: ${error.message}`);
  const raw = (data ?? {}) as Record<string, unknown>;
  return { allowed: raw.allowed === true, quota: toQuota(raw) };
}

/** The user's credits, or null when they cannot be read (never throws). */
export async function getResearchQuota(supabase: SupabaseClient): Promise<ResearchQuota | null> {
  const { data, error } = await supabase.rpc("get_research_quota");
  if (error) {
    console.warn("[quota] read failed:", error.message);
    return null;
  }
  return toQuota(data);
}
