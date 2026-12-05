import { describe, expect, it } from "vitest";

import { describeErrorBody } from "@/lib/api/client";
import { extractBaseAnalysis, extractDetections, extractHealth } from "@/lib/api/normalize";

const grid = (fill: (x: number, y: number) => unknown) =>
  Array.from({ length: 44 }, (_, y) => Array.from({ length: 44 }, (_, x) => fill(x, y)));

describe("reading backend responses", () => {
  it("never invents summary numbers or grids the backend did not send", () => {
    const view = extractBaseAnalysis({ status: "ok" });
    expect(view.summary.groundCriticalCells).toBeNull();
    expect(view.summary.buildingCount).toBeNull();
    expect(view.layers).toEqual({});
  });

  it("reads a 44x44 grid of cells with ground and air values", () => {
    const view = extractBaseAnalysis({
      summary: { building_count: 4, defense_count: 3, ground_critical_cells: 12 },
      threat_grid: grid((x, y) => ({
        ground: { defense_count: x === 3 && y === 5 ? 2 : 0, threat_score: 0.5, threat_level: "HIGH" },
        air: { defense_count: 1, threat_score: 0.1, threat_level: "low" },
      })),
    });
    expect(view.summary).toMatchObject({ buildingCount: 4, defenseCount: 3, groundCriticalCells: 12 });
    expect(view.layers.ground?.rows).toBe(44);
    expect(view.layers.ground?.cols).toBe(44);
    expect(view.layers.ground?.cells[5]?.[3]).toEqual({ defenseCount: 2, score: 0.5, level: "high" });
    expect(view.layers.air?.cells[0]?.[0]?.level).toBe("low");
  });

  it("reads separate numeric grids named by layer", () => {
    const view = extractBaseAnalysis({
      threat: { ground_threat_scores: grid(() => 3), air_coverage: grid(() => 1) },
    });
    expect(view.layers.ground?.cells[0]?.[0]?.score).toBe(3);
    expect(view.layers.air?.cells[0]?.[0]?.defenseCount).toBe(1);
  });

  it("tells an unrecognised detection response from an empty one", () => {
    expect(extractDetections({ message: "done" })).toBeNull();
    expect(extractDetections({ detections: [] })).toEqual([]);
    expect(
      extractDetections({ detections: [{ class_name: "person", confidence: 0.8, bbox: [1, 2, 3, 4] }] }),
    ).toEqual([{ label: "person", confidence: 0.8, bbox: [1, 2, 3, 4] }]);
  });

  it("leaves health fields empty when the backend omits them", () => {
    expect(extractHealth({ status: "ok" })).toEqual({ status: "ok", projectName: null, version: null });
  });

  it("turns FastAPI validation errors into a readable line", () => {
    expect(
      describeErrorBody({ detail: [{ loc: ["body", "image_width"], msg: "field required" }] }),
    ).toBe("body.image_width: field required");
  });
});
