/**
 * Where the FastAPI backend lives. The single source is VITE_API_BASE_URL;
 * the Settings page can override it for this browser only.
 */
const FALLBACK_API_BASE_URL = "http://127.0.0.1:8000/api/v1";

export const API_BASE_URL_STORAGE_KEY = "warroom.apiBaseUrl";

export function defaultApiBaseUrl(): string {
  const fromEnv = import.meta.env["VITE_API_BASE_URL"] as string | undefined;
  return normalizeBaseUrl(fromEnv && fromEnv.trim() ? fromEnv : FALLBACK_API_BASE_URL);
}

export function normalizeBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, "");
}

export function isValidBaseUrl(url: string): boolean {
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/** Browser override when set, otherwise the environment default. */
export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    try {
      const stored = window.localStorage.getItem(API_BASE_URL_STORAGE_KEY);
      if (stored && isValidBaseUrl(stored)) return normalizeBaseUrl(stored);
    } catch {
      // Storage can be blocked; fall through to the default.
    }
  }
  return defaultApiBaseUrl();
}
