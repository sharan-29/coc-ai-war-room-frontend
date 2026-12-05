import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ChevronRight, Crosshair } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DevelopmentStatusList } from "@/components/war-room/development-status";
import {
  ApiErrorAlert,
  FieldList,
  PageHeader,
  Panel,
  StatTile,
  StatusBadge,
  type StatusTone,
} from "@/components/war-room/primitives";
import { BackendStatusBadge } from "@/components/war-room/top-bar";
import { useGameKnowledge, useHealth, useProject } from "@/hooks/use-war-room-api";
import { extractGameKnowledge, extractHealth, isRecord } from "@/lib/api/normalize";
import { pageMeta } from "@/lib/page-meta";
import { cn } from "@/lib/utils";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: pageMeta(
      "Command Center",
      "Overview of the Clash of Clans AI War Room: backend connection, game database and the analysis pipeline.",
    ),
  }),
  component: CommandCenter,
});

const WORKFLOW: ReadonlyArray<{ title: string; note: string; tone: StatusTone; badge: string }> = [
  { title: "Enemy Base Screenshot", note: "Upload a JPG or PNG", tone: "ok", badge: "Implemented" },
  { title: "Computer Vision", note: "Generic YOLOv8n only", tone: "experimental", badge: "Generic model" },
  { title: "Building Mapping", note: "From entered detections", tone: "experimental", badge: "Experimental" },
  { title: "Defensive Coverage", note: "Geometric range overlap", tone: "experimental", badge: "Experimental" },
  { title: "Threat Analysis", note: "Ground and air grids", tone: "experimental", badge: "Experimental" },
  { title: "Future AI Strategy Team", note: "Four planned agents", tone: "planned", badge: "Planned" },
  { title: "Attack Blueprint", note: "Final reviewed plan", tone: "planned", badge: "Planned" },
];

function Source({ live }: { live: boolean }) {
  return live ? <StatusBadge tone="live">Live from backend</StatusBadge> : <StatusBadge tone="config">Project configuration</StatusBadge>;
}

function townHallRange(value: unknown): string | null {
  if (!Array.isArray(value) || value.length === 0 || !value.every((v) => typeof v === "number")) return null;
  const levels = value as number[];
  return `TH${Math.min(...levels)}–TH${Math.max(...levels)}`;
}

function CommandCenter() {
  const health = useHealth();
  const project = useProject();
  const knowledge = useGameKnowledge();

  const healthInfo = health.data !== undefined ? extractHealth(health.data) : null;
  const projectRecord = isRecord(project.data) ? project.data : null;
  const game = knowledge.data !== undefined ? extractGameKnowledge(knowledge.data) : null;
  const liveTownHalls = projectRecord ? townHallRange(projectRecord["supported_town_halls"]) : null;
  const developmentStatus =
    projectRecord && typeof projectRecord["development_status"] === "string"
      ? projectRecord["development_status"]
      : null;

  return (
    <>
      <PageHeader
        eyebrow="Command Center"
        title="Clash of Clans AI War Room"
        description="Autonomous AI team for strategic battle planning. This overview shows what is connected, what is experimental and what is still planned."
      />

      <section className="panel-glass relative mb-6 overflow-hidden p-5 md:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-16 -top-24 size-80 rounded-full border border-primary/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -top-12 size-56 rounded-full border border-gold/20"
        />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <BackendStatusBadge />
              {developmentStatus ? <StatusBadge tone="live">{developmentStatus}</StatusBadge> : null}
            </div>
            <h2 className="mt-4 text-2xl font-semibold md:text-4xl">
              Read the base. <span className="text-primary">Map the threat.</span>
            </h2>
            <p className="mt-3 text-sm text-muted-foreground md:text-base">
              Upload an enemy base screenshot, run the detector and explore the defensive coverage map returned by the
              analysis engine.
            </p>
          </div>
          <Button asChild size="lg" className="shrink-0 self-start lg:self-auto">
            <Link to="/base-analysis">
              <Crosshair />
              Analyze Enemy Base
              <ArrowRight />
            </Link>
          </Button>
        </div>
      </section>

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatTile
          label="Backend"
          value={health.isPending ? "…" : health.isError ? "Offline" : "Online"}
          hint={<StatusBadge tone="live">Live health check</StatusBadge>}
          {...(health.isError ? { tone: "critical" as const } : {})}
        />
        <StatTile
          label="Backend version"
          value={healthInfo?.version ?? <span className="text-base font-normal text-muted-foreground">Not available</span>}
          hint={<StatusBadge tone="live">Live from backend</StatusBadge>}
        />
        <StatTile label="Town Halls supported" value={liveTownHalls ?? "TH1–TH5"} hint={<Source live={liveTownHalls !== null} />} />
        <StatTile
          label="Building classes"
          value={game?.buildings ? game.buildings.length : 21}
          hint={<Source live={Boolean(game?.buildings)} />}
        />
        <StatTile label="Troops" value={game?.troops ? game.troops.length : 7} hint={<Source live={Boolean(game?.troops)} />} />
        <StatTile label="Spell records" value={game?.spells ? game.spells.length : 1} hint={<Source live={Boolean(game?.spells)} />} />
      </div>

      <Panel
        title="Analysis workflow"
        description="Solid steps run today. Dashed steps are designed but not built."
        className="mb-6"
      >
        <ol className="flex flex-col gap-2 lg:flex-row lg:flex-wrap lg:items-stretch">
          {WORKFLOW.map((step, index) => (
            <li key={step.title} className="flex min-w-0 items-center gap-2 lg:flex-1 lg:basis-40">
              <div
                className={cn(
                  "min-w-0 flex-1 rounded-md border p-3",
                  step.tone === "planned" ? "border-dashed bg-transparent text-muted-foreground" : "bg-background/40",
                )}
              >
                <p className="eyebrow">Step {index + 1}</p>
                <p className="mt-1 text-sm font-medium text-foreground">{step.title}</p>
                <p className="mb-2 text-xs text-muted-foreground">{step.note}</p>
                <StatusBadge tone={step.tone}>{step.badge}</StatusBadge>
              </div>
              {index < WORKFLOW.length - 1 ? (
                <ChevronRight aria-hidden="true" className="hidden size-4 shrink-0 text-muted-foreground lg:block" />
              ) : null}
            </li>
          ))}
        </ol>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title="Project details"
          description="Returned by the backend's project endpoint."
          action={<StatusBadge tone="live">Live from backend</StatusBadge>}
        >
          {project.isPending ? (
            <div className="space-y-2">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-4/5" />
              <Skeleton className="h-5 w-3/5" />
            </div>
          ) : project.isError ? (
            <ApiErrorAlert error={project.error} title="Project details could not be loaded" />
          ) : projectRecord ? (
            <FieldList record={projectRecord} />
          ) : (
            <p className="text-sm text-muted-foreground">The backend answered without project details.</p>
          )}
        </Panel>
        <Panel
          title="Development status"
          description="Stated by the project, not measured from the backend."
          action={<StatusBadge tone="config">Project status</StatusBadge>}
        >
          <DevelopmentStatusList />
        </Panel>
      </div>
    </>
  );
}
