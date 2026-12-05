import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import {
  API_BASE_URL_STORAGE_KEY,
  defaultApiBaseUrl,
  getApiBaseUrl,
  normalizeBaseUrl,
} from "@/lib/api/config";
import type { BaseAnalysisRequest } from "@/lib/api/types";
import { type HistoryEntry, loadHistory, saveHistory } from "@/lib/history";

export type Theme = "dark" | "light";
const THEME_STORAGE_KEY = "warroom.theme";

export interface CurrentAnalysis {
  historyId: string;
  createdAt: string;
  request: BaseAnalysisRequest | null;
  response: unknown;
}

interface WarRoomContextValue {
  /** False until browser storage has been read. */
  ready: boolean;
  apiBaseUrl: string;
  isCustomApiBaseUrl: boolean;
  setApiBaseUrl: (url: string) => void;
  resetApiBaseUrl: () => void;
  theme: Theme;
  setTheme: (theme: Theme) => void;
  history: HistoryEntry[];
  addHistory: (entry: Omit<HistoryEntry, "id" | "createdAt">) => HistoryEntry;
  deleteHistory: (id: string) => void;
  clearHistory: () => void;
  currentAnalysis: CurrentAnalysis | null;
  setCurrentAnalysis: (analysis: CurrentAnalysis | null) => void;
}

const WarRoomContext = createContext<WarRoomContextValue | null>(null);

function toCurrent(entry: HistoryEntry): CurrentAnalysis {
  return {
    historyId: entry.id,
    createdAt: entry.createdAt,
    request: (entry.request as BaseAnalysisRequest | null) ?? null,
    response: entry.response,
  };
}

export function WarRoomProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [apiBaseUrl, setApiBaseUrlState] = useState(defaultApiBaseUrl);
  const [theme, setThemeState] = useState<Theme>("dark");
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [currentAnalysis, setCurrentAnalysis] = useState<CurrentAnalysis | null>(null);

  // Browser storage is read after the first render so server and browser markup match.
  useEffect(() => {
    setApiBaseUrlState(getApiBaseUrl());
    const storedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (storedTheme === "light" || storedTheme === "dark") setThemeState(storedTheme);
    const stored = loadHistory();
    setHistory(stored);
    const latest = stored.find((entry) => entry.kind === "base-analysis");
    if (latest) setCurrentAnalysis(toCurrent(latest));
    setReady(true);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Preference just won't persist.
    }
  }, []);

  const setApiBaseUrl = useCallback((url: string) => {
    const normalized = normalizeBaseUrl(url);
    window.localStorage.setItem(API_BASE_URL_STORAGE_KEY, normalized);
    setApiBaseUrlState(normalized);
  }, []);

  const resetApiBaseUrl = useCallback(() => {
    window.localStorage.removeItem(API_BASE_URL_STORAGE_KEY);
    setApiBaseUrlState(defaultApiBaseUrl());
  }, []);

  const addHistory = useCallback((entry: Omit<HistoryEntry, "id" | "createdAt">) => {
    const full: HistoryEntry = {
      ...entry,
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      createdAt: new Date().toISOString(),
    };
    setHistory((previous) => saveHistory([full, ...previous]));
    return full;
  }, []);

  const deleteHistory = useCallback((id: string) => {
    setHistory((previous) => saveHistory(previous.filter((entry) => entry.id !== id)));
    setCurrentAnalysis((current) => (current?.historyId === id ? null : current));
  }, []);

  const clearHistory = useCallback(() => {
    setHistory(saveHistory([]));
    setCurrentAnalysis(null);
  }, []);

  const value = useMemo<WarRoomContextValue>(
    () => ({
      ready,
      apiBaseUrl,
      isCustomApiBaseUrl: apiBaseUrl !== defaultApiBaseUrl(),
      setApiBaseUrl,
      resetApiBaseUrl,
      theme,
      setTheme,
      history,
      addHistory,
      deleteHistory,
      clearHistory,
      currentAnalysis,
      setCurrentAnalysis,
    }),
    [
      ready,
      apiBaseUrl,
      setApiBaseUrl,
      resetApiBaseUrl,
      theme,
      setTheme,
      history,
      addHistory,
      deleteHistory,
      clearHistory,
      currentAnalysis,
    ],
  );

  return <WarRoomContext.Provider value={value}>{children}</WarRoomContext.Provider>;
}

export function useWarRoom(): WarRoomContextValue {
  const context = useContext(WarRoomContext);
  if (!context) throw new Error("useWarRoom must be used inside WarRoomProvider");
  return context;
}

export { toCurrent as historyEntryToAnalysis };
