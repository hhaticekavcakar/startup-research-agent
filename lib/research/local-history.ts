/**
 * "This browser" history: research that was NOT saved to the account is kept
 * only here, in localStorage. It never leaves the browser; clearing browser
 * data removes it. Every access is guarded: storage can be full, blocked or
 * unavailable (private windows), and the page must keep working then.
 */
import type { CompetitorResearchResult } from "./types";

const KEY = "rivalfolio.localHistory.v1";
const MAX_ENTRIES = 20;
const CHANGE_EVENT = "rivalfolio:local-history";

export interface LocalHistoryEntry {
  /** The result's own id (stable across retries of one of its agents). */
  id: string;
  /** ISO time of the last save. */
  savedAt: string;
  /** Account that ran it: another account on the same browser does not see it. */
  ownerId: string;
  result: CompetitorResearchResult;
}

function read(): LocalHistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter(
          (e): e is LocalHistoryEntry =>
            typeof e === "object" && e !== null && typeof e.id === "string" && typeof e.result === "object",
        )
      : [];
  } catch {
    return [];
  }
}

function write(entries: LocalHistoryEntry[]): boolean {
  // When the browser is out of space, drop the oldest entries and try again.
  for (let keep = entries.length; keep >= 0; keep--) {
    try {
      window.localStorage.setItem(KEY, JSON.stringify(entries.slice(0, keep)));
      window.dispatchEvent(new Event(CHANGE_EVENT));
      return keep === entries.length;
    } catch {
      // try with fewer entries
    }
  }
  return false;
}

/** The given account's entries, newest first. */
export function listLocalHistory(ownerId: string): LocalHistoryEntry[] {
  return read().filter((e) => e.ownerId === ownerId);
}

/** Adds or updates (same id) a result; keeps the newest 20. Returns false if it could not be stored. */
export function saveLocalHistory(result: CompetitorResearchResult, ownerId: string): boolean {
  const entries = read().filter((e) => e.id !== result.id);
  entries.unshift({ id: result.id, savedAt: new Date().toISOString(), ownerId, result });
  return write(entries.slice(0, MAX_ENTRIES));
}

export function removeLocalHistory(id: string): void {
  write(read().filter((e) => e.id !== id));
}

/** Calls `listener` when this tab or another tab changes the list. */
export function subscribeLocalHistory(listener: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === KEY) listener();
  };
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("storage", onStorage);
  };
}
