import type { BaseAnalysisRequest, BattleInputRequest } from "./api/types";

export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const ACCEPTED_TYPES = ["image/jpeg", "image/png"];
const ACCEPTED_EXTENSIONS = /\.(jpe?g|png)$/i;

/** Returns the reason a screenshot cannot be used, or null when it is fine. */
export function validateImageFile(file: { name: string; type: string; size: number }): string | null {
  const typeOk = file.type ? ACCEPTED_TYPES.includes(file.type) : true;
  if (!typeOk || !ACCEPTED_EXTENSIONS.test(file.name)) {
    return "Only JPG, JPEG and PNG images are accepted.";
  }
  if (file.size > MAX_IMAGE_BYTES) return "The image is larger than 10 MB.";
  if (file.size === 0) return "The file is empty.";
  return null;
}

export interface DetectionDraft {
  id: string;
  className: string;
  confidence: string;
  x1: string;
  y1: string;
  x2: string;
  y2: string;
}

export interface AnalysisDraft {
  imageWidth: string;
  imageHeight: string;
  left: string;
  top: string;
  right: string;
  bottom: string;
  detections: DetectionDraft[];
}

export type DraftErrors = Record<string, string>;

export type DraftValidation =
  | { ok: true; payload: BaseAnalysisRequest }
  | { ok: false; errors: DraftErrors };

function toNumber(text: string): number | null {
  if (text.trim() === "") return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/** Checks everything the user typed in Experimental Mode before it is sent. */
export function validateAnalysisDraft(draft: AnalysisDraft): DraftValidation {
  const errors: DraftErrors = {};
  const width = toNumber(draft.imageWidth);
  const height = toNumber(draft.imageHeight);
  if (width === null || !Number.isInteger(width) || width <= 0) {
    errors["imageWidth"] = "Enter a whole number above 0.";
  }
  if (height === null || !Number.isInteger(height) || height <= 0) {
    errors["imageHeight"] = "Enter a whole number above 0.";
  }

  const left = toNumber(draft.left);
  const top = toNumber(draft.top);
  const right = toNumber(draft.right);
  const bottom = toNumber(draft.bottom);
  if (left === null || top === null || right === null || bottom === null) {
    errors["boundaries"] = "Fill in all four board boundaries.";
  } else if (left < 0 || top < 0) {
    errors["boundaries"] = "Boundaries cannot be negative.";
  } else if (left >= right || top >= bottom) {
    errors["boundaries"] = "Left must be below right, and top below bottom.";
  } else if (width !== null && height !== null && (right > width || bottom > height)) {
    errors["boundaries"] = "Boundaries must fit inside the image.";
  }

  if (draft.detections.length === 0) errors["detections"] = "Add at least one detection.";

  const detections: BaseAnalysisRequest["detections"] = [];
  for (const row of draft.detections) {
    const className = row.className.trim();
    if (!className) errors[`${row.id}.className`] = "Enter a building class.";
    const confidence = toNumber(row.confidence);
    if (confidence === null || confidence < 0 || confidence > 1) {
      errors[`${row.id}.confidence`] = "Between 0 and 1.";
    }
    const x1 = toNumber(row.x1);
    const y1 = toNumber(row.y1);
    const x2 = toNumber(row.x2);
    const y2 = toNumber(row.y2);
    if (x1 === null || y1 === null || x2 === null || y2 === null) {
      errors[`${row.id}.bbox`] = "Fill in all four coordinates.";
    } else if (x1 < 0 || y1 < 0) {
      errors[`${row.id}.bbox`] = "Coordinates cannot be negative.";
    } else if (x1 >= x2 || y1 >= y2) {
      errors[`${row.id}.bbox`] = "x1 must be below x2, and y1 below y2.";
    } else if (width !== null && height !== null && (x2 > width || y2 > height)) {
      errors[`${row.id}.bbox`] = "The box must fit inside the image.";
    } else if (confidence !== null && className) {
      detections.push({ class_name: className, confidence, bbox: [x1, y1, x2, y2] });
    }
  }

  if (
    Object.keys(errors).length > 0 ||
    width === null ||
    height === null ||
    left === null ||
    top === null ||
    right === null ||
    bottom === null
  ) {
    return { ok: false, errors };
  }
  return {
    ok: true,
    payload: {
      image_width: width,
      image_height: height,
      board_boundaries: { left, top, right, bottom },
      detections,
    },
  };
}

export interface BattleDraft {
  enemyTownHall: string;
  playerTownHall: string;
  armyCapacity: string;
  troops: Array<{ id: string; name: string; level: string }>;
  /** Comma-separated spell names. */
  spells: string;
  notes: string;
}

export type BattleValidation =
  | { ok: true; payload: BattleInputRequest }
  | { ok: false; errors: DraftErrors };

function isTownHall(value: number | null): value is number {
  return value !== null && Number.isInteger(value) && value >= 1 && value <= 5;
}

/** Mirrors the backend's AnalysisRequest rules: Town Halls 1 to 5, army capacity above 0. */
export function validateBattleDraft(draft: BattleDraft): BattleValidation {
  const errors: DraftErrors = {};
  const enemy = toNumber(draft.enemyTownHall);
  const player = toNumber(draft.playerTownHall);
  const capacity = toNumber(draft.armyCapacity);
  if (!isTownHall(enemy)) errors["enemyTownHall"] = "Town Hall must be 1 to 5.";
  if (!isTownHall(player)) errors["playerTownHall"] = "Town Hall must be 1 to 5.";
  if (capacity === null || !Number.isInteger(capacity) || capacity <= 0) {
    errors["armyCapacity"] = "Enter a whole number above 0.";
  }
  const troopLevels: Record<string, number> = {};
  for (const troop of draft.troops) {
    const name = troop.name.trim();
    const level = toNumber(troop.level);
    if (!name) errors[`${troop.id}.name`] = "Enter a troop name.";
    else if (name in troopLevels) errors[`${troop.id}.name`] = "This troop is listed twice.";
    if (level === null || !Number.isInteger(level) || level < 1) errors[`${troop.id}.level`] = "Whole number, 1 or more.";
    if (name && level !== null) troopLevels[name] = level;
  }
  if (Object.keys(errors).length > 0 || !isTownHall(enemy) || !isTownHall(player) || capacity === null) {
    return { ok: false, errors };
  }
  const notes = draft.notes.trim();
  return {
    ok: true,
    payload: {
      enemy_town_hall: enemy,
      player_town_hall: player,
      army_capacity: capacity,
      troop_levels: troopLevels,
      available_spells: draft.spells
        .split(",")
        .map((spell) => spell.trim())
        .filter(Boolean),
      ...(notes ? { notes } : {}),
    },
  };
}
