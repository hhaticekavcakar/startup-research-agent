/**
 * The user's own notes for one report. Kept only in this browser
 * (localStorage), never sent to the server; added to the PDF on download.
 */
const PREFIX = "rivalfolio:notes:";
const POSITION_KEY = "rivalfolio:notes-position";

export interface NotesPosition {
  x: number;
  y: number;
}

export function readNotes(reportId: string): string {
  try {
    return localStorage.getItem(PREFIX + reportId) ?? "";
  } catch {
    return "";
  }
}

export function writeNotes(reportId: string, text: string): void {
  try {
    if (text.trim()) localStorage.setItem(PREFIX + reportId, text);
    else localStorage.removeItem(PREFIX + reportId);
  } catch {
    // Storage full or blocked: the notes still stay on screen.
  }
}

export function readNotesPosition(): NotesPosition | null {
  try {
    const raw = localStorage.getItem(POSITION_KEY);
    if (!raw) return null;
    const value = JSON.parse(raw) as Partial<NotesPosition>;
    return typeof value.x === "number" && typeof value.y === "number" ? { x: value.x, y: value.y } : null;
  } catch {
    return null;
  }
}

export function writeNotesPosition(position: NotesPosition): void {
  try {
    localStorage.setItem(POSITION_KEY, JSON.stringify(position));
  } catch {
    // Not important enough to report.
  }
}
