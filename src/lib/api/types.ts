/** Request contract of POST /analysis/base, as documented by the backend. */
export interface BoardBoundaries {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface DetectionInput {
  class_name: string;
  confidence: number;
  /** [x1, y1, x2, y2] in image pixels. */
  bbox: [number, number, number, number];
}

export interface BaseAnalysisRequest {
  image_width: number;
  image_height: number;
  board_boundaries: BoardBoundaries;
  detections: DetectionInput[];
}

/** Request contract of POST /analysis/validate (AnalysisRequest in app/api/schemas.py). */
export interface BattleInputRequest {
  enemy_town_hall: number;
  player_town_hall: number;
  army_capacity: number;
  troop_levels: Record<string, number>;
  available_spells: string[];
  notes?: string;
}

export type UnknownRecord = Record<string, unknown>;

/** GET /health returns {status, project, version}. Fields the backend omits stay null. */
export interface HealthInfo {
  status: string | null;
  projectName: string | null;
  version: string | null;
}

/** One object returned by the generic (COCO) detector. */
export interface GenericDetection {
  label: string;
  confidence: number | null;
  bbox: [number, number, number, number] | null;
}

export type ThreatLayerId = "ground" | "air" | "combined";

export interface ThreatCell {
  defenseCount: number | null;
  score: number | null;
  level: string | null;
}

export interface ThreatGrid {
  rows: number;
  cols: number;
  cells: ThreatCell[][];
}

export interface BaseAnalysisSummary {
  buildingCount: number | null;
  defenseCount: number | null;
  groundThreatenedCells: number | null;
  airThreatenedCells: number | null;
  groundCriticalCells: number | null;
  airCriticalCells: number | null;
}

export interface GridMarker {
  x: number;
  y: number;
  label: string;
}

export interface BaseAnalysisView {
  summary: BaseAnalysisSummary;
  buildings: UnknownRecord[] | null;
  defenses: UnknownRecord[] | null;
  layers: Partial<Record<ThreatLayerId, ThreatGrid>>;
  markers: GridMarker[];
}

export interface GameKnowledge {
  buildings: UnknownRecord[] | null;
  troops: UnknownRecord[] | null;
  spells: UnknownRecord[] | null;
  townHalls: UnknownRecord[] | null;
}
