/**
 * Reads the backend's JSON without assuming exact field names. Every function
 * here only picks values that are present in the response: anything missing
 * comes back as null so the UI can say "Not returned by backend".
 */
import type {
  BaseAnalysisView,
  GameKnowledge,
  GenericDetection,
  GridMarker,
  HealthInfo,
  ThreatCell,
  ThreatGrid,
  ThreatLayerId,
  UnknownRecord,
} from "./types";

export function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/** The response object and the objects nested in it, nearest first. Lists are not entered. */
function collectRecords(root: unknown, maxDepth = 4): UnknownRecord[] {
  const out: UnknownRecord[] = [];
  const queue: Array<[unknown, number]> = [[root, 0]];
  while (queue.length > 0) {
    const item = queue.shift();
    if (!item) break;
    const [node, depth] = item;
    if (!isRecord(node)) continue;
    out.push(node);
    if (depth < maxDepth) {
      for (const value of Object.values(node)) {
        if (isRecord(value)) queue.push([value, depth + 1]);
      }
    }
  }
  return out;
}

function findValue<T>(
  root: unknown,
  keys: readonly string[],
  accept: (value: unknown) => value is T,
): T | null {
  const records = collectRecords(root);
  for (const key of keys) {
    for (const record of records) {
      const value = record[key];
      if (accept(value)) return value;
    }
  }
  return null;
}

export function findNumber(root: unknown, keys: readonly string[]): number | null {
  return findValue(root, keys, isNumber);
}

export function findString(root: unknown, keys: readonly string[]): string | null {
  return findValue(root, keys, (v): v is string => typeof v === "string" && v.trim() !== "");
}

function isRecordArray(value: unknown): value is UnknownRecord[] {
  return Array.isArray(value) && value.every(isRecord);
}

export function findRecordArray(root: unknown, keys: readonly string[]): UnknownRecord[] | null {
  return findValue(root, keys, isRecordArray);
}

/** First present value among several possible field names. */
export function pick(record: UnknownRecord, keys: readonly string[]): unknown {
  for (const key of keys) {
    const value = record[key];
    if (value !== undefined && value !== null && value !== "") return value;
  }
  return undefined;
}

/* ---------- Health ---------- */

export function extractHealth(raw: unknown): HealthInfo {
  return {
    status: findString(raw, ["status", "state", "health"]),
    projectName: findString(raw, ["project_name", "project", "app_name", "name", "service", "title"]),
    version: findString(raw, ["version", "app_version", "backend_version", "api_version"]),
  };
}

/* ---------- Generic object detection ---------- */

function toBbox(value: unknown): [number, number, number, number] | null {
  if (Array.isArray(value) && value.length === 4 && value.every(isNumber)) {
    const [a, b, c, d] = value as [number, number, number, number];
    return [a, b, c, d];
  }
  if (isRecord(value)) {
    const x1 = pick(value, ["x1", "xmin", "left"]);
    const y1 = pick(value, ["y1", "ymin", "top"]);
    const x2 = pick(value, ["x2", "xmax", "right"]);
    const y2 = pick(value, ["y2", "ymax", "bottom"]);
    if (isNumber(x1) && isNumber(y1) && isNumber(x2) && isNumber(y2)) return [x1, y1, x2, y2];
    const x = value["x"];
    const y = value["y"];
    const w = pick(value, ["width", "w"]);
    const h = pick(value, ["height", "h"]);
    if (isNumber(x) && isNumber(y) && isNumber(w) && isNumber(h)) return [x, y, x + w, y + h];
  }
  return null;
}

/** null means the response held no recognisable detection list; [] means zero objects. */
export function extractDetections(raw: unknown): GenericDetection[] | null {
  const list = isRecordArray(raw)
    ? raw
    : findRecordArray(raw, ["detections", "predictions", "objects", "results", "boxes"]);
  if (!list) return null;
  return list.map((item) => {
    const label = pick(item, ["class_name", "label", "class", "name", "category"]);
    const confidence = pick(item, ["confidence", "score", "conf", "probability"]);
    return {
      label: label === undefined ? "Unlabelled" : String(label),
      confidence: isNumber(confidence) ? confidence : null,
      bbox: toBbox(pick(item, ["bbox", "box", "xyxy", "bounding_box"]) ?? item),
    };
  });
}

/* ---------- Base analysis ---------- */

const COORD_KEYS = new Set(["x", "y", "row", "col", "column", "grid_x", "grid_y", "gx", "gy"]);
const MIN_GRID_SIDE = 8;
const MAX_GRID_SIDE = 200;

function layerFromText(text: string): ThreatLayerId | null {
  const lower = text.toLowerCase();
  const ground = lower.includes("ground");
  const air = /(^|[^a-z])air/.test(lower);
  if (ground && !air) return "ground";
  if (air && !ground) return "air";
  return null;
}

/** Files one returned value under the right cell field, going by its field name. */
function assignField(cell: ThreatCell, key: string, value: unknown): void {
  const k = key.toLowerCase();
  if (typeof value === "string") {
    if (k.includes("level") || k.includes("threat") || k.includes("severity")) {
      cell.level = value.toLowerCase();
    }
    return;
  }
  if (!isNumber(value)) return;
  if (k.includes("count") || k.includes("coverage") || k.includes("overlap")) {
    cell.defenseCount = value;
  } else if (k.includes("level")) {
    cell.level = String(value);
  } else if (k.includes("score") || k.includes("threat")) {
    cell.score = value;
  } else if (k.includes("defense")) {
    cell.defenseCount = value;
  }
}

class GridBuilder {
  readonly layers: Partial<Record<ThreatLayerId, ThreatGrid>> = {};

  cell(layer: ThreatLayerId, rows: number, cols: number, y: number, x: number): ThreatCell | null {
    let grid = this.layers[layer];
    if (!grid) {
      grid = {
        rows,
        cols,
        cells: Array.from({ length: rows }, () =>
          Array.from({ length: cols }, (): ThreatCell => ({ defenseCount: null, score: null, level: null })),
        ),
      };
      this.layers[layer] = grid;
    }
    return grid.cells[y]?.[x] ?? null;
  }

  readRecord(record: UnknownRecord, pathText: string, rows: number, cols: number, y: number, x: number) {
    for (const [key, value] of Object.entries(record)) {
      if (isRecord(value)) {
        const nestedLayer = layerFromText(key);
        if (!nestedLayer) continue;
        const cell = this.cell(nestedLayer, rows, cols, y, x);
        if (cell) for (const [k2, v2] of Object.entries(value)) assignField(cell, k2, v2);
        continue;
      }
      if (COORD_KEYS.has(key.toLowerCase())) continue;
      const layer = layerFromText(key) ?? layerFromText(pathText) ?? "combined";
      const cell = this.cell(layer, rows, cols, y, x);
      if (cell) assignField(cell, key, value);
    }
  }
}

function is2dGrid(node: unknown): node is unknown[][] {
  if (!Array.isArray(node) || node.length < MIN_GRID_SIDE || node.length > MAX_GRID_SIDE) return false;
  const first: unknown = node[0];
  if (!Array.isArray(first) || first.length < MIN_GRID_SIDE || first.length > MAX_GRID_SIDE) return false;
  return node.every((row) => Array.isArray(row) && row.length === first.length);
}

function cellCoords(record: UnknownRecord): [number, number] | null {
  const x = pick(record, ["grid_x", "x", "col", "column", "gx"]);
  const y = pick(record, ["grid_y", "y", "row", "gy"]);
  return isNumber(x) && isNumber(y) && Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0
    ? [x, y]
    : null;
}

function looksLikeCellList(node: unknown): node is UnknownRecord[] {
  if (!isRecordArray(node) || node.length < MIN_GRID_SIDE * MIN_GRID_SIDE) return false;
  const first = node[0];
  if (!first || !cellCoords(first)) return false;
  return Object.keys(first).some((key) => /threat|score|level|coverage/i.test(key));
}

function collectGrids(node: unknown, path: string[], builder: GridBuilder, root: unknown, depth = 0) {
  const pathText = path.join(".");
  if (is2dGrid(node)) {
    const rows = node.length;
    const cols = node[0]?.length ?? 0;
    node.forEach((row, y) => {
      row.forEach((value, x) => {
        if (isRecord(value)) {
          builder.readRecord(value, pathText, rows, cols, y, x);
        } else {
          const layer = layerFromText(pathText) ?? "combined";
          const cell = builder.cell(layer, rows, cols, y, x);
          if (cell) assignField(cell, pathText || "threat", value);
        }
      });
    });
    return;
  }
  if (looksLikeCellList(node)) {
    let maxX = 0;
    let maxY = 0;
    for (const record of node) {
      const coords = cellCoords(record);
      if (coords) {
        maxX = Math.max(maxX, coords[0]);
        maxY = Math.max(maxY, coords[1]);
      }
    }
    const declared = findNumber(root, ["grid_size", "grid_width", "grid_dimension"]) ?? 0;
    const cols = Math.min(MAX_GRID_SIDE, Math.max(maxX + 1, declared));
    const rows = Math.min(MAX_GRID_SIDE, Math.max(maxY + 1, declared));
    for (const record of node) {
      const coords = cellCoords(record);
      if (coords) builder.readRecord(record, pathText, rows, cols, coords[1], coords[0]);
    }
    return;
  }
  if (isRecord(node) && depth < 6) {
    for (const [key, value] of Object.entries(node)) {
      collectGrids(value, [...path, key], builder, root, depth + 1);
    }
  }
}

function extractMarkers(buildings: UnknownRecord[] | null): GridMarker[] {
  if (!buildings) return [];
  const markers: GridMarker[] = [];
  for (const building of buildings) {
    let x = pick(building, ["grid_x", "tile_x", "grid_col"]);
    let y = pick(building, ["grid_y", "tile_y", "grid_row"]);
    const position = pick(building, ["grid_position", "grid_pos", "grid_center", "tile"]);
    if (Array.isArray(position) && position.length >= 2) {
      x = position[0];
      y = position[1];
    } else if (isRecord(position)) {
      x = pick(position, ["x", "col", "grid_x"]);
      y = pick(position, ["y", "row", "grid_y"]);
    }
    if (isNumber(x) && isNumber(y)) {
      const label = pick(building, ["class_name", "name", "building", "type"]);
      markers.push({ x: Math.floor(x), y: Math.floor(y), label: label === undefined ? "Building" : String(label) });
    }
  }
  return markers;
}

export function extractBaseAnalysis(raw: unknown): BaseAnalysisView {
  const buildings = findRecordArray(raw, [
    "buildings",
    "building_positions",
    "mapped_buildings",
    "positions",
  ]);
  const defenses = findRecordArray(raw, [
    "defenses",
    "defensive_buildings",
    "defense_coverage",
    "defensive_coverage",
    "coverage",
  ]);
  const builder = new GridBuilder();
  collectGrids(raw, [], builder, raw);

  return {
    summary: {
      buildingCount:
        findNumber(raw, ["building_count", "total_buildings", "buildings_count", "num_buildings"]) ??
        (buildings ? buildings.length : null),
      defenseCount:
        findNumber(raw, ["defense_count", "total_defenses", "defenses_count", "num_defenses"]) ??
        (defenses ? defenses.length : null),
      groundThreatenedCells: findNumber(raw, [
        "ground_threatened_cells",
        "ground_threatened_cell_count",
        "ground_threatened",
      ]),
      airThreatenedCells: findNumber(raw, [
        "air_threatened_cells",
        "air_threatened_cell_count",
        "air_threatened",
      ]),
      groundCriticalCells: findNumber(raw, [
        "ground_critical_cells",
        "ground_critical_cell_count",
        "ground_critical",
      ]),
      airCriticalCells: findNumber(raw, ["air_critical_cells", "air_critical_cell_count", "air_critical"]),
    },
    buildings,
    defenses,
    layers: builder.layers,
    markers: extractMarkers(buildings),
  };
}

/** Counts of returned cells per threat level, for charts. Only counts what the backend sent. */
export function countCellsByLevel(grid: ThreatGrid): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const row of grid.cells) {
    for (const cell of row) {
      if (cell.level !== null) counts[cell.level] = (counts[cell.level] ?? 0) + 1;
    }
  }
  return counts;
}

/** How many cells are covered by 0, 1, 2… defenses, from the returned defense counts. */
export function countCellsByDefenseCount(grid: ThreatGrid): Record<number, number> {
  const counts: Record<number, number> = {};
  for (const row of grid.cells) {
    for (const cell of row) {
      if (cell.defenseCount !== null) counts[cell.defenseCount] = (counts[cell.defenseCount] ?? 0) + 1;
    }
  }
  return counts;
}

/* ---------- Game knowledge ---------- */

function toRecordList(value: unknown, key: string): UnknownRecord[] | null {
  let node = value;
  if (isRecord(node) && key in node && Object.keys(node).length <= 3) node = node[key];
  if (isRecordArray(node)) return node;
  if (isRecord(node)) {
    const entries = Object.entries(node);
    if (entries.length > 0 && entries.every(([, v]) => isRecord(v))) {
      return entries.map(([id, v]) => ({ id, ...(v as UnknownRecord) }));
    }
  }
  return null;
}

export function extractGameKnowledge(raw: unknown): GameKnowledge {
  const root = isRecord(raw) ? raw : {};
  return {
    buildings: toRecordList(root["buildings"], "buildings"),
    troops: toRecordList(root["troops"], "troops"),
    spells: toRecordList(root["spells"], "spells"),
    townHalls: toRecordList(root["town_halls"] ?? root["townHalls"], "town_halls"),
  };
}

/* ---------- Display helpers ---------- */

export const NOT_AVAILABLE = "Not available";

export function humanizeKey(key: string): string {
  const spaced = key.replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

export function displayValue(value: unknown): string {
  if (value === undefined || value === null || value === "") return NOT_AVAILABLE;
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") return Number.isInteger(value) ? String(value) : String(Math.round(value * 1000) / 1000);
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    if (value.length === 0) return "None";
    if (value.every((v) => typeof v === "string" || typeof v === "number")) return value.join(", ");
    return JSON.stringify(value);
  }
  return JSON.stringify(value);
}
