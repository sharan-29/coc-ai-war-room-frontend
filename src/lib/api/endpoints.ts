import { apiRequest } from "./client";
import type { BaseAnalysisRequest, BattleInputRequest } from "./types";

/** Every backend call the app makes. Responses are returned as received. */
export const api = {
  health: (baseUrl?: string) =>
    apiRequest("/health", { timeoutMs: 8_000, ...(baseUrl ? { baseUrl } : {}) }),
  project: () => apiRequest("/project", { timeoutMs: 8_000 }),
  /** Not part of the original backend: see docs/BACKEND_INTEGRATION.md. */
  gameKnowledge: () => apiRequest("/game/knowledge", { timeoutMs: 10_000 }),
  validateAnalysis: (payload: BattleInputRequest) =>
    apiRequest("/analysis/validate", { method: "POST", json: payload, timeoutMs: 20_000 }),
  analyzeBase: (payload: BaseAnalysisRequest) =>
    apiRequest("/analysis/base", { method: "POST", json: payload, timeoutMs: 30_000 }),
  detect: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return apiRequest("/vision/detect", { method: "POST", formData, timeoutMs: 60_000 });
  },
};
