import { createFileRoute, Link } from "@tanstack/react-router";
import { ScanSearch, ShieldAlert } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Button } from "@/components/ui/button";
import { AnalysisSummaryTiles, ThreatExplorer, useAnalysisView } from "@/components/war-room/analysis-results";
import { EmptyState, JsonViewer, PageHeader, Panel, RecordTable, StatTile, StatusBadge } from "@/components/war-room/primitives";
import { THREAT_LEVELS } from "@/components/war-room/threat-heatmap";
import { useWarRoom, type CurrentAnalysis } from "@/components/war-room/war-room-provider";
import { countCellsByDefenseCount, countCellsByLevel } from "@/lib/api/normalize";
import type { ThreatGrid } from "@/lib/api/types";
import { pageMeta } from "@/lib/page-meta";

export const Route = createFileRoute("/threat-intelligence")({
  head: () => ({
    meta: pageMeta(
      "Threat Intelligence",
      "Ground and air defensive coverage, overlap and critical cells from the latest base analysis.",
    ),
  }),
  component: ThreatIntelligencePage,
});

type ChartRow = { name: string; ground?: number; air?: number };

function buildRows(
  ground: ThreatGrid | undefined,
  air: ThreatGrid | undefined,
  count: (grid: ThreatGrid) => Record<string | number, number>,
  order: (a: string, b: string) => number,
): ChartRow[] {
  const groundCounts = ground ? count(ground) : null;
  const airCounts = air ? count(air) : null;
  const names = [...new Set([...Object.keys(groundCounts ?? {}), ...Object.keys(airCounts ?? {})])].sort(order);
  return names.map((name) => ({
    name,
    ...(groundCounts ? { ground: groundCounts[name] ?? 0 } : {}),
    ...(airCounts ? { air: airCounts[name] ?? 0 } : {}),
  }));
}

function CountChart({ rows, hasGround, hasAir }: { rows: ChartRow[]; hasGround: boolean; hasAir: boolean }) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
          <XAxis dataKey="name" stroke="var(--muted-foreground)" fontSize={12} tickLine={false} />
          <YAxis allowDecimals={false} stroke="var(--muted-foreground)" fontSize={12} tickLine={false} />
          <Tooltip
            cursor={{ fill: "var(--muted)" }}
            contentStyle={{
              background: "var(--popover)",
              border: "1px solid var(--border)",
              borderRadius: 8,
              color: "var(--popover-foreground)",
            }}
          />
          <Legend />
          {hasGround ? <Bar dataKey="ground" name="Ground" fill="var(--primary)" radius={[3, 3, 0, 0]} /> : null}
          {hasAir ? <Bar dataKey="air" name="Air" fill="var(--info)" radius={[3, 3, 0, 0]} /> : null}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

function coveredCells(grid: ThreatGrid | undefined): { covered: number; total: number } | null {
  if (!grid) return null;
  let covered = 0;
  let known = 0;
  for (const row of grid.cells) {
    for (const cell of row) {
      if (cell.defenseCount !== null) {
        known += 1;
        if (cell.defenseCount > 0) covered += 1;
      }
    }
  }
  return known > 0 ? { covered, total: grid.rows * grid.cols } : null;
}

function Coverage({ label, grid }: { label: string; grid: ThreatGrid | undefined }) {
  const result = coveredCells(grid);
  return (
    <StatTile
      label={label}
      value={
        result ? (
          `${result.covered} / ${result.total}`
        ) : (
          <span className="text-base font-normal text-muted-foreground">Not returned</span>
        )
      }
      hint={result ? "Cells with at least one defense in range, counted from the returned grid." : "No defense counts in the response."}
      tone="primary"
    />
  );
}

const levelOrder = (a: string, b: string) => {
  const ia = (THREAT_LEVELS as readonly string[]).indexOf(a);
  const ib = (THREAT_LEVELS as readonly string[]).indexOf(b);
  return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib) || a.localeCompare(b);
};

function Dashboard({ analysis }: { analysis: CurrentAnalysis }) {
  const view = useAnalysisView(analysis.response);
  const ground = view.layers.ground;
  const air = view.layers.air;
  const levelRows = buildRows(ground, air, countCellsByLevel, levelOrder);
  const overlapRows = buildRows(ground, air, countCellsByDefenseCount, (a, b) => Number(a) - Number(b));

  return (
    <div className="space-y-6" data-testid="threat-dashboard">
      <Panel
        title="Summary"
        description={`Backend response from ${new Date(analysis.createdAt).toLocaleString()}.`}
        action={<StatusBadge tone="experimental">Experimental</StatusBadge>}
      >
        <AnalysisSummaryTiles view={view} />
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <Coverage label="Ground defensive coverage" grid={ground} />
          <Coverage label="Air defensive coverage" grid={air} />
        </div>
      </Panel>

      <Panel title="Interactive threat heatmap" description="Select any cell to read the values the backend returned for it.">
        <ThreatExplorer view={view} />
      </Panel>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title="Cells by threat level" description="Counted from the threat levels in the returned grid.">
          {levelRows.length > 0 ? (
            <CountChart rows={levelRows} hasGround={Boolean(ground)} hasAir={Boolean(air)} />
          ) : (
            <p className="text-sm text-muted-foreground">The response did not include ground or air threat levels.</p>
          )}
        </Panel>
        <Panel title="Coverage overlap" description="How many cells are in range of 0, 1, 2 or more defenses.">
          {overlapRows.length > 0 ? (
            <CountChart rows={overlapRows} hasGround={Boolean(ground)} hasAir={Boolean(air)} />
          ) : (
            <p className="text-sm text-muted-foreground">The response did not include defense counts per cell.</p>
          )}
        </Panel>
      </div>

      <Panel title="Defenses and ranges" description="Each defense as returned, including its range fields when present.">
        {view.defenses ? (
          <RecordTable records={view.defenses} maxColumns={9} />
        ) : (
          <p className="text-sm text-muted-foreground">The response did not include a defense list.</p>
        )}
      </Panel>

      {view.buildings ? (
        <Panel title="Building positions">
          <RecordTable records={view.buildings} maxColumns={9} />
        </Panel>
      ) : null}

      <JsonViewer data={analysis.response} />
    </div>
  );
}

function ThreatIntelligencePage() {
  const { currentAnalysis, ready } = useWarRoom();
  return (
    <>
      <PageHeader
        eyebrow="Threat Intelligence"
        title="Defensive threat dashboard"
        description="Every figure and chart on this page is read from the latest base-analysis response. Nothing is estimated here."
      />
      {!ready ? (
        <p className="text-sm text-muted-foreground">Loading…</p>
      ) : currentAnalysis ? (
        <Dashboard analysis={currentAnalysis} />
      ) : (
        <Panel>
          <EmptyState
            icon={ShieldAlert}
            title="No base analysis available. Analyze a base first."
            action={
              <Button asChild>
                <Link to="/base-analysis">
                  <ScanSearch />
                  Go to Base Analysis
                </Link>
              </Button>
            }
          />
        </Panel>
      )}
    </>
  );
}
