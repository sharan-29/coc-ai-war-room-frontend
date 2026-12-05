import { Grid3x3 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { extractBaseAnalysis } from "@/lib/api/normalize";
import type { BaseAnalysisView, ThreatLayerId } from "@/lib/api/types";

import { EmptyState, Notice, StatTile, StatusBadge, returnedNumber } from "./primitives";
import { gridHasLevels, ThreatHeatmap, ThreatLegend, type CellPosition } from "./threat-heatmap";

export const THREAT_DISCLAIMER =
  "Threat scores represent experimental geometric defensive coverage overlap. They are not damage predictions or guarantees of attack success.";

const LAYER_LABEL: Record<ThreatLayerId, string> = {
  ground: "Ground threat",
  air: "Air threat",
  combined: "Unlabelled grid",
};
const LAYER_ORDER: ThreatLayerId[] = ["ground", "air", "combined"];

export function useAnalysisView(response: unknown): BaseAnalysisView {
  return useMemo(() => extractBaseAnalysis(response), [response]);
}

export function AnalysisSummaryTiles({ view }: { view: BaseAnalysisView }) {
  const s = view.summary;
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
      <StatTile label="Buildings" value={returnedNumber(s.buildingCount)} />
      <StatTile label="Defenses" value={returnedNumber(s.defenseCount)} />
      <StatTile label="Ground-threatened cells" value={returnedNumber(s.groundThreatenedCells)} />
      <StatTile label="Air-threatened cells" value={returnedNumber(s.airThreatenedCells)} />
      <StatTile label="Ground critical cells" value={returnedNumber(s.groundCriticalCells)} tone="critical" />
      <StatTile label="Air critical cells" value={returnedNumber(s.airCriticalCells)} tone="critical" />
    </div>
  );
}

function detail(value: number | string | null) {
  return value === null ? <span className="text-muted-foreground">Not returned</span> : value;
}

/** Heatmap with the ground/air switch, legend, selected-cell readout and the disclaimer. */
export function ThreatExplorer({ view }: { view: BaseAnalysisView }) {
  const available = LAYER_ORDER.filter((id) => view.layers[id]);
  const [layer, setLayer] = useState<ThreatLayerId | null>(available[0] ?? null);
  const [selected, setSelected] = useState<CellPosition | null>(null);

  useEffect(() => {
    setSelected(null);
    setLayer((current) => (current && view.layers[current] ? current : (LAYER_ORDER.find((id) => view.layers[id]) ?? null)));
  }, [view]);

  const grid = layer ? view.layers[layer] : undefined;
  if (!grid || !layer) {
    return (
      <EmptyState
        icon={Grid3x3}
        title="No threat grid found in the response"
        description="The backend answered, but this page could not find a grid to draw. Nothing has been filled in for it — check the raw response."
      />
    );
  }
  const cell = selected ? (grid.cells[selected.y]?.[selected.x] ?? null) : null;
  const expected = grid.rows === 44 && grid.cols === 44;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ToggleGroup
          type="single"
          value={layer}
          onValueChange={(value) => {
            if (value) setLayer(value as ThreatLayerId);
          }}
          variant="outline"
          aria-label="Threat view"
        >
          {available.map((id) => (
            <ToggleGroupItem key={id} value={id} className="px-3">
              {LAYER_LABEL[id]}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <StatusBadge tone={expected ? "live" : "experimental"}>
          {grid.cols} × {grid.rows} grid
        </StatusBadge>
      </div>
      {expected ? null : (
        <Notice tone="warning">
          The backend returned a {grid.cols} × {grid.rows} grid instead of the expected 44 × 44. It is drawn as received.
        </Notice>
      )}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
        <ThreatHeatmap
          grid={grid}
          markers={view.markers}
          selected={selected}
          onSelect={setSelected}
          label={`${LAYER_LABEL[layer]} heatmap`}
        />
        <div className="space-y-4">
          <div className="rounded-md border bg-background/40 p-3" data-testid="cell-detail">
            <p className="eyebrow">Selected cell</p>
            {cell && selected ? (
              <dl className="mt-2 space-y-1.5 text-sm">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Grid coordinates</dt>
                  <dd className="font-mono">
                    ({selected.x}, {selected.y})
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Defense count</dt>
                  <dd className="font-mono">{detail(cell.defenseCount)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Threat score</dt>
                  <dd className="font-mono">{detail(cell.score)}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted-foreground">Threat level</dt>
                  <dd className="font-mono capitalize">{detail(cell.level)}</dd>
                </div>
              </dl>
            ) : (
              <p className="mt-2 text-sm text-muted-foreground">Select a cell on the map to read its values.</p>
            )}
          </div>
          <ThreatLegend hasLevels={gridHasLevels(grid)} />
          {view.markers.length > 0 ? (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="size-3 rounded-[2px] border-2 border-gold" /> Building position returned by the backend
            </p>
          ) : null}
        </div>
      </div>
      <Notice tone="warning">{THREAT_DISCLAIMER}</Notice>
    </div>
  );
}
