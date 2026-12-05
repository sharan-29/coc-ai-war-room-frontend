/** Browser-stored history of successful backend responses. Nothing here is saved on a server. */
export const HISTORY_STORAGE_KEY = "warroom.history.v1";
export const MAX_HISTORY_ENTRIES = 20;

export type HistoryKind = "base-analysis" | "vision-detect";

export interface HistoryEntry {
  id: string;
  createdAt: string;
  kind: HistoryKind;
  title: string;
  /** Short facts shown in the list, e.g. file name or detection count. */
  meta: Record<string, string | number>;
  request: unknown;
  response: unknown;
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = window.localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as HistoryEntry[]) : [];
  } catch {
    return [];
  }
}

/** Saves newest-first, dropping the oldest entries until the browser accepts the write. */
export function saveHistory(entries: HistoryEntry[]): HistoryEntry[] {
  let kept = entries.slice(0, MAX_HISTORY_ENTRIES);
  while (true) {
    try {
      window.localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(kept));
      return kept;
    } catch {
      if (kept.length === 0) return kept;
      kept = kept.slice(0, -1);
    }
  }
}
