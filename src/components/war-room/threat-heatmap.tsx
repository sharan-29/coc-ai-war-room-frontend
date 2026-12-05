import { memo, useMemo, type MouseEvent } from "react";

import type { GridMarker, ThreatCell, ThreatGrid } from "@/lib/api/types";

export const THREAT_LEVELS = ["none", "low", "medium", "high", "critical"] as const;
export type KnownThreatLevel = (typeof THREAT_LEVELS)[number];

export function isKnownLevel(level: string | null): level is KnownThreatLevel {
  return level !== null && (THREAT_LEVELS as readonly string[]).includes(level);
}

export function gridHasLevels(grid: ThreatGrid): boolean {
  return grid.cells.some((row) => row.some((cell) => isKnownLevel(cell.level)));
}

function relativeValue(cell: ThreatCell): number | null {
  return cell.score ?? cell.defenseCount;
}

function cellBackground(cell: ThreatCell, max: number): string {
  if (isKnownLevel(cell.level)) return `var(--threat-${cell.level})`;
  const value = relativeValue(cell);
  if (value === null || value <= 0 || max <= 0) return "var(--threat-none)";
  const share = Math.round(20 + 80 * Math.min(1, value / max));
  return `color-mix(in oklab, var(--primary) ${share}%, var(--threat-none))`;
}

const Cells = memo(function Cells({ grid }: { grid: ThreatGrid }) {
  const max = useMemo(() => {
    let highest = 0;
    for (const row of grid.cells) for (const cell of row) highest = Math.max(highest, relativeValue(cell) ?? 0);
    return highest;
  }, [grid]);
  return (
    <>
      {grid.cells.map((row, y) =>
        row.map((cell, x) => (
          <button
            key={`${x}-${y}`}
            type="button"
            data-x={x}
            data-y={y}
            aria-label={`Cell ${x}, ${y}`}
            className="aspect-square shadow-[inset_0_0_0_0.5px_var(--background)] hover:brightness-125 focus-visible:relative focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-foreground"
            style={{ backgroundColor: cellBackground(cell, max) }}
          />
        )),
      )}
    </>
  );
});

export interface CellPosition {
  x: number;
  y: number;
}

export function ThreatHeatmap({
  grid,
  markers,
  selected,
  onSelect,
  label,
}: {
  grid: ThreatGrid;
  markers: GridMarker[];
  selected: CellPosition | null;
  onSelect: (position: CellPosition) => void;
  label: string;
}) {
  const handleClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = (event.target as HTMLElement).closest<HTMLElement>("[data-x]");
    if (!target) return;
    onSelect({ x: Number(target.dataset["x"]), y: Number(target.dataset["y"]) });
  };
  const box = (x: number, y: number) => ({
    left: `${(x / grid.cols) * 100}%`,
    top: `${(y / grid.rows) * 100}%`,
    width: `${100 / grid.cols}%`,
    height: `${100 / grid.rows}%`,
  });

  return (
    <div className="relative mx-auto w-full max-w-[720px] overflow-hidden rounded-md border bg-threat-none">
      <div
        role="group"
        aria-label={label}
        data-testid="threat-heatmap"
        onClick={handleClick}
        className="grid"
        style={{ gridTemplateColumns: `repeat(${grid.cols}, minmax(0, 1fr))` }}
      >
        <Cells grid={grid} />
      </div>
      {markers
        .filter((marker) => marker.x >= 0 && marker.y >= 0 && marker.x < grid.cols && marker.y < grid.rows)
        .map((marker, index) => (
          <span
            key={index}
            title={marker.label}
            className="pointer-events-none absolute rounded-[2px] border-2 border-gold"
            style={box(marker.x, marker.y)}
          />
        ))}
      {selected && selected.x < grid.cols && selected.y < grid.rows ? (
        <span
          data-testid="selected-cell"
          className="pointer-events-none absolute z-10 outline-2 outline-offset-1 outline-foreground"
          style={box(selected.x, selected.y)}
        />
      ) : null}
    </div>
  );
}

export function ThreatLegend({ hasLevels }: { hasLevels: boolean }) {
  if (!hasLevels) {
    return (
      <p className="text-xs text-muted-foreground">
        The backend did not return threat levels for this view, so shading shows the relative size of the returned
        values (darker is higher).
      </p>
    );
  }
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-2 text-xs" aria-label="Threat level legend">
      {THREAT_LEVELS.map((level) => (
        <li key={level} className="flex items-center gap-1.5 capitalize">
          <span className="size-3 rounded-sm border" style={{ backgroundColor: `var(--threat-${level})` }} />
          {level}
        </li>
      ))}
    </ul>
  );
}
