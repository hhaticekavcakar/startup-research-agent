import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { STEP_ERROR_FIELD } from "../research/types";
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
export const MAX_NOTE_CHARS = 1000;
/** Postgres "undefined column": the note migration (005) has not been run yet. */
const NO_COLUMN = "42703";

/**
 * A note as the user typed it, made safe to store: control characters other
 * than line breaks and tabs removed, Windows line breaks unified, trimmed.
 * Returns null when it is not a string or is too long.
 */
export function cleanNote(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const note = value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim();
  return note.length <= MAX_NOTE_CHARS ? note : null;
}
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
  const { historyId: _ignored, historyNote: _note, ...stored } = result;
  void _ignored;
  void _note;
  // A step's retry token expires in minutes and repeats the whole report: not stored.
  for (const field of Object.values(STEP_ERROR_FIELD)) {
    if (stored[field]) stored[field] = { ...stored[field], retryToken: undefined };
  }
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
  note?: string;
}

/** Newest first, at most 50 entries. */
export async function listHistory(supabase: SupabaseClient): Promise<HistoryListItem[]> {
  const list = (columns: string) =>
    supabase.from(TABLE).select(columns).order("created_at", { ascending: false }).limit(LIST_LIMIT);
  const base = "id, idea, target_market, language, status, competitor_count, created_at";
  let { data, error } = await list(`${base}, note`);
  // Before migration 005 the column is missing: keep the history working without notes.
  if (error?.code === NO_COLUMN) ({ data, error } = await list(base));
  if (error) throw new Error(`history list failed: ${error.message}`);
  return (data as unknown as HistoryRow[]).map((row) => ({
    id: row.id,
    idea: row.idea,
    targetMarket: row.target_market,
    language: row.language,
    status: row.status,
    competitorCount: row.competitor_count,
    createdAt: row.created_at,
    note: row.note ?? "",
  }));
}

/** The saved result with its `historyId`, or null when it does not exist (or is not the user's). */
export async function getHistoryEntry(
  supabase: SupabaseClient,
  id: string,
): Promise<CompetitorResearchResult | null> {
  const get = (columns: string) => supabase.from(TABLE).select(columns).eq("id", id).maybeSingle();
  let { data, error } = await get("id, result, note");
  if (error?.code === NO_COLUMN) ({ data, error } = await get("id, result"));
  if (error) throw new Error(`history get failed: ${error.message}`);
  if (!data) return null;
  const row = data as unknown as { id: string; result: CompetitorResearchResult; note?: string };
  return { ...row.result, historyId: row.id, historyNote: row.note ?? "" };
}

/**
 * Changes the note of the user's own saved research. Returns the stored note,
 * null when the entry does not exist (or is not the user's), or "unavailable"
 * when the note column has not been added yet (migration 005).
 */
export async function updateHistoryNote(
  supabase: SupabaseClient,
  id: string,
  note: string,
): Promise<string | null | "unavailable"> {
  const { data, error } = await supabase.from(TABLE).update({ note }).eq("id", id).select("note");
  if (error?.code === NO_COLUMN) return "unavailable";
  if (error) throw new Error(`history note failed: ${error.message}`);
  return Array.isArray(data) && data.length > 0 ? ((data[0] as { note: string }).note ?? note) : null;
}

/** True when a row was deleted. */
export async function deleteHistoryEntry(supabase: SupabaseClient, id: string): Promise<boolean> {
  const { data, error } = await supabase.from(TABLE).delete().eq("id", id).select("id");
  if (error) throw new Error(`history delete failed: ${error.message}`);
  return Array.isArray(data) && data.length > 0;
}
