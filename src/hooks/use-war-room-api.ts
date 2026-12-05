import { useMutation, useQuery } from "@tanstack/react-query";

import { useWarRoom } from "@/components/war-room/war-room-provider";
import { api } from "@/lib/api/endpoints";
import type { BaseAnalysisRequest, BattleInputRequest } from "@/lib/api/types";

/**
 * The backend runs on the user's own machine, so every read happens in the
 * browser (useQuery), never in a route loader on the server.
 */
export const MUTATION_KEYS = {
  baseAnalysis: ["base-analysis"] as const,
  detect: ["vision-detect"] as const,
};

export function useHealth() {
  const { apiBaseUrl, ready } = useWarRoom();
  return useQuery({
    queryKey: ["health", apiBaseUrl],
    queryFn: () => api.health(),
    enabled: ready,
    retry: false,
    refetchInterval: 30_000,
    refetchOnWindowFocus: true,
  });
}

export function useProject() {
  const { apiBaseUrl, ready } = useWarRoom();
  return useQuery({
    queryKey: ["project", apiBaseUrl],
    queryFn: () => api.project(),
    enabled: ready,
    retry: false,
    staleTime: 60_000,
  });
}

export function useGameKnowledge() {
  const { apiBaseUrl, ready } = useWarRoom();
  return useQuery({
    queryKey: ["game-knowledge", apiBaseUrl],
    queryFn: () => api.gameKnowledge(),
    enabled: ready,
    retry: false,
    staleTime: 5 * 60_000,
  });
}

export function useDetect() {
  return useMutation({ mutationKey: MUTATION_KEYS.detect, mutationFn: (file: File) => api.detect(file) });
}

export function useBaseAnalysis() {
  return useMutation({
    mutationKey: MUTATION_KEYS.baseAnalysis,
    mutationFn: (payload: BaseAnalysisRequest) => api.analyzeBase(payload),
  });
}

export function useValidateAnalysis() {
  return useMutation({ mutationFn: (payload: BattleInputRequest) => api.validateAnalysis(payload) });
}
