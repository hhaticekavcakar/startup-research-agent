import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type {
  AuthUser,
  CompetitorResearchResult,
  HistoryListItem,
  ResearchStatus,
  TargetMarket,
} from "../research/types";

/**
 * Research history in Supabase (table `research_history`, see
 * supabase/migrations/001_research_history.sql). Every call uses the
 * signed-in user's client, so Row Level Security limits it to their rows.
 */

const TABLE = "research_history";
const LIST_LIMIT = 50;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isHistoryId(value: string): boolean {
  return UUID_RE.test(value);
}

/** Saves a finished research for `user`; returns the new id, or null if saving failed (never throws). */
export async function saveResearch(
  supabase: SupabaseClient,
  user: AuthUser,
  result: CompetitorResearchResult,
): Promise<string | null> {
  // Store the result without per-request extras that make no sense later.
  const { historyId: _ignored, ...stored } = result;
  void _ignored;
  const { data, error } = await supabase
    .from(TABLE)
    .insert({
      user_id: user.id,
      idea: result.request.idea,
      target_market: result.request.targetMarket,
      analysis_type: result.request.analysisType,
      language: result.request.language ?? "tr",
      status: result.status,
      competitor_count: Math.min(result.competitors.length, 10),
      result: stored,
    })
    .select("id")
    .single();

  if (error || !data) {
    console.warn("[history] save failed:", error?.message ?? "no row returned");
    return null;
  }
  return data.id as string;
}

interface HistoryRow {
  id: string;
  idea: string;
  target_market: TargetMarket;
  language: "tr" | "en";
  status: ResearchStatus;
  competitor_count: number;
  created_at: string;
}

/** Newest first, at most 50 entries. */
export async function listHistory(supabase: SupabaseClient): Promise<HistoryListItem[]> {
  const { data, error } = await supabase
    .from(TABLE)
    .select("id, idea, target_market, language, status, competitor_count, created_at")
    .order("created_at", { ascending: false })
    .limit(LIST_LIMIT);
  if (error) throw new Error(`history list failed: ${error.message}`);
  return (data as HistoryRow[]).map((row) => ({
    id: row.id,
    idea: row.idea,
    targetMarket: row.target_market,
    language: row.language,
    status: row.status,
    competitorCount: row.competitor_count,
    createdAt: row.created_at,
  }));
}

/** The saved result with its `historyId`, or null when it does not exist (or is not the user's). */
export async function getHistoryEntry(
  supabase: SupabaseClient,
  id: string,
): Promise<CompetitorResearchResult | null> {
  const { data, error } = await supabase.from(TABLE).select("id, result").eq("id", id).maybeSingle();
  if (error) throw new Error(`history get failed: ${error.message}`);
  if (!data) return null;
  return { ...(data.result as CompetitorResearchResult), historyId: data.id as string };
}

/** True when a row was deleted. */
export async function deleteHistoryEntry(supabase: SupabaseClient, id: string): Promise<boolean> {
  const { data, error } = await supabase.from(TABLE).delete().eq("id", id).select("id");
  if (error) throw new Error(`history delete failed: ${error.message}`);
  return Array.isArray(data) && data.length > 0;
}
