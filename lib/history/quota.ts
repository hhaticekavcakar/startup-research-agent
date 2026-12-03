import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { ResearchQuota } from "../research/types";
import { getSupabaseAdmin } from "../supabase/admin";

/**
 * Per-user research credits (supabase/migrations/002 and 003). The limit and
 * the counting live in the database, so the browser cannot change them; the
 * calls run with the signed-in user's session. Only a counter row (user id +
 * time) is stored, never the idea text.
 */

function toQuota(raw: unknown): ResearchQuota {
  const r = (raw ?? {}) as Record<string, unknown>;
  const used = Number(r.used) || 0;
  const limit = Number(r.limit) || 0;
  return { used, limit, remaining: Math.max(limit - used, 0) };
}

/** Developers are not counted: shown as unlimited. */
export const UNLIMITED_QUOTA: ResearchQuota = { used: 0, limit: 0, remaining: 0, unlimited: true };

export type ConsumeResult = { allowed: boolean; quota: ResearchQuota; usageId: number | null };

/**
 * Uses one credit if one is left (atomic in the database, safe against
 * parallel requests). Throws when the check itself fails (e.g. a migration was
 * not run): callers must then refuse the research rather than run it unlimited.
 */
export async function consumeResearchCredit(supabase: SupabaseClient): Promise<ConsumeResult> {
  const { data, error } = await supabase.rpc("consume_research_credit");
  if (error) throw new Error(`consume_research_credit failed: ${error.message}`);
  const raw = (data ?? {}) as Record<string, unknown>;
  const usageId = Number(raw.usage_id);
  return {
    allowed: raw.allowed === true,
    quota: toQuota(raw),
    usageId: Number.isFinite(usageId) && usageId > 0 ? usageId : null,
  };
}

/**
 * Gives a credit back after a research failed completely (no result). Uses
 * the service role (users cannot call the refund function). Never throws;
 * returns false when the refund was not possible.
 */
export async function refundResearchCredit(usageId: number | null): Promise<boolean> {
  if (!usageId) return false;
  const admin = getSupabaseAdmin();
  if (!admin) {
    console.warn("[quota] refund skipped: SUPABASE_SERVICE_ROLE_KEY is not set");
    return false;
  }
  const { data, error } = await admin.rpc("refund_research_credit", { p_usage_id: usageId });
  if (error) {
    console.warn("[quota] refund failed:", error.message);
    return false;
  }
  return data === true;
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
