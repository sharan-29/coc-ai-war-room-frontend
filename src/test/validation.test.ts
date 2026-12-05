import { describe, expect, it } from "vitest";

import {
  type AnalysisDraft,
  validateAnalysisDraft,
  validateBattleDraft,
  validateImageFile,
} from "@/lib/validation";

const draft = (over: Partial<AnalysisDraft> = {}): AnalysisDraft => ({
  imageWidth: "1000",
  imageHeight: "1000",
  left: "100",
  top: "100",
  right: "900",
  bottom: "900",
  detections: [
    { id: "a", className: "cannon", confidence: "0.95", x1: "200", y1: "200", x2: "250", y2: "250" },
  ],
  ...over,
});

describe("screenshot upload rules", () => {
  it("accepts JPG, JPEG and PNG up to 10 MB", () => {
    expect(validateImageFile({ name: "base.png", type: "image/png", size: 10 * 1024 * 1024 })).toBeNull();
    expect(validateImageFile({ name: "base.JPEG", type: "image/jpeg", size: 500 })).toBeNull();
  });

  it("rejects other file types and files over 10 MB", () => {
    expect(validateImageFile({ name: "base.gif", type: "image/gif", size: 500 })).toMatch(/JPG/);
    expect(validateImageFile({ name: "base.png", type: "image/png", size: 10 * 1024 * 1024 + 1 })).toMatch(
      /10 MB/,
    );
  });
});

describe("experimental analysis form", () => {
  it("builds the backend request from valid input", () => {
    const result = validateAnalysisDraft(draft());
    expect(result).toEqual({
      ok: true,
      payload: {
        image_width: 1000,
        image_height: 1000,
        board_boundaries: { left: 100, top: 100, right: 900, bottom: 900 },
        detections: [{ class_name: "cannon", confidence: 0.95, bbox: [200, 200, 250, 250] }],
      },
    });
  });

  it("blocks confidence outside 0 to 1, inverted boxes and an empty list", () => {
    const bad = validateAnalysisDraft(
      draft({
        detections: [
          { id: "a", className: "", confidence: "1.4", x1: "300", y1: "200", x2: "250", y2: "250" },
        ],
      }),
    );
    expect(bad.ok).toBe(false);
    if (!bad.ok) {
      expect(Object.keys(bad.errors).sort()).toEqual(["a.bbox", "a.className", "a.confidence"]);
    }
    const empty = validateAnalysisDraft(draft({ detections: [] }));
    expect(empty.ok).toBe(false);
  });

  it("blocks boundaries outside the image", () => {
    const result = validateAnalysisDraft(draft({ right: "1200" }));
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors["boundaries"]).toBeDefined();
  });
});

describe("battle input form", () => {
  const base = {
    enemyTownHall: "4",
    playerTownHall: "5",
    armyCapacity: "135",
    troops: [{ id: "t", name: "barbarian", level: "3" }],
    spells: "lightning, ",
    notes: "",
  };

  it("builds the backend's AnalysisRequest", () => {
    expect(validateBattleDraft(base)).toEqual({
      ok: true,
      payload: {
        enemy_town_hall: 4,
        player_town_hall: 5,
        army_capacity: 135,
        troop_levels: { barbarian: 3 },
        available_spells: ["lightning"],
      },
    });
  });

  it("only allows Town Halls 1 to 5 and an army capacity above 0", () => {
    const result = validateBattleDraft({ ...base, enemyTownHall: "6", playerTownHall: "0", armyCapacity: "0" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors).sort()).toEqual(["armyCapacity", "enemyTownHall", "playerTownHall"]);
    }
  });
});
