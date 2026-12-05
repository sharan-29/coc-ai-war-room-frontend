import { createFileRoute } from "@tanstack/react-router";
import { ArrowDown, ArrowRight, ClipboardCheck, Radar, ShieldQuestion, Swords, type LucideIcon } from "lucide-react";

import { Notice, PageHeader, Panel, StatusBadge } from "@/components/war-room/primitives";
import { pageMeta } from "@/lib/page-meta";

export const Route = createFileRoute("/agent-room")({
  head: () => ({
    meta: pageMeta(
      "AI Agent Room",
      "Planned multi-agent architecture: Scout, Battle Tactician, Critic and Chief Reviewer. Not yet implemented.",
    ),
  }),
  component: AgentRoom,
});

const AGENTS: ReadonlyArray<{
  name: string;
  icon: LucideIcon;
  role: string;
  inputs: string[];
  outputs: string[];
}> = [
  {
    name: "SCOUT AGENT",
    icon: Radar,
    role: "Identify buildings, positions and defensive threats.",
    inputs: ["Enemy base screenshot", "Building detections", "Base analysis threat grids"],
    outputs: ["Building list with grid positions", "Defensive threat report"],
  },
  {
    name: "BATTLE TACTICIAN",
    icon: Swords,
    role: "Recommend army composition, attack direction and deployment sequence.",
    inputs: ["Scout report", "Game knowledge for the player's Town Hall", "Army capacity and troop levels"],
    outputs: ["Army composition", "Attack direction", "Deployment sequence"],
  },
  {
    name: "CRITIC AGENT",
    icon: ShieldQuestion,
    role: "Evaluate strategy assumptions and identify weaknesses.",
    inputs: ["Tactician's strategy", "Scout report"],
    outputs: ["Assumptions under question", "Weaknesses and risks"],
  },
  {
    name: "CHIEF REVIEWER",
    icon: ClipboardCheck,
    role: "Coordinate agent outputs and review the final blueprint.",
    inputs: ["Scout report", "Strategy", "Critique"],
    outputs: ["Reviewed attack blueprint"],
  },
];

function AgentRoom() {
  return (
    <>
      <PageHeader
        eyebrow="AI Agent Room"
        title="Multi-agent strategy team"
        description="The design for four cooperating agents. This page is an architecture drawing: nothing here runs, and no strategy is generated."
        actions={<StatusBadge tone="planned">Planned</StatusBadge>}
      />
      <div className="mb-6">
        <Notice title="Architecture planned — agent execution not yet available.">
          Roles and contracts below describe intended behaviour. They will be connected once the agents exist in the
          backend.
        </Notice>
      </div>

      <Panel title="Planned workflow" description="How a base analysis would move through the team." className="mb-6">
        <ol className="flex flex-col items-stretch gap-2 lg:flex-row lg:items-center">
          {["Base analysis", ...AGENTS.map((agent) => agent.name), "Attack blueprint"].map((step, index, all) => (
            <li key={step} className="flex flex-col items-center gap-2 lg:flex-1 lg:flex-row">
              <div className="w-full rounded-md border border-dashed px-3 py-3 text-center">
                <p className="eyebrow">Stage {index + 1}</p>
                <p className="mt-1 font-display text-sm font-semibold">{step}</p>
              </div>
              {index < all.length - 1 ? (
                <>
                  <ArrowRight aria-hidden="true" className="hidden size-4 shrink-0 text-muted-foreground lg:block" />
                  <ArrowDown aria-hidden="true" className="size-4 shrink-0 text-muted-foreground lg:hidden" />
                </>
              ) : null}
            </li>
          ))}
        </ol>
        <p className="mt-4 text-sm text-muted-foreground">
          The Critic's findings are intended to return to the Battle Tactician for revision before the Chief Reviewer
          signs off.
        </p>
      </Panel>

      <div className="grid gap-4 md:grid-cols-2">
        {AGENTS.map((agent) => (
          <article key={agent.name} className="panel relative overflow-hidden p-5">
            <div aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-linear-to-r from-primary via-gold to-transparent" />
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-md border bg-accent text-accent-foreground">
                  <agent.icon className="size-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold tracking-wide">{agent.name}</h2>
                  <p className="text-xs text-muted-foreground">Not running</p>
                </div>
              </div>
              <StatusBadge tone="planned">Planned</StatusBadge>
            </div>
            <p className="mt-4 text-sm">
              <span className="text-muted-foreground">Intended role: </span>
              {agent.role}
            </p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="rounded-md border border-dashed p-3">
                <p className="eyebrow">Planned input</p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-muted-foreground">
                  {agent.inputs.map((input) => (
                    <li key={input}>{input}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-md border border-dashed p-3">
                <p className="eyebrow">Planned output</p>
                <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-muted-foreground">
                  {agent.outputs.map((output) => (
                    <li key={output}>{output}</li>
                  ))}
                </ul>
              </div>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
