import { createFileRoute } from "@tanstack/react-router";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { DevelopmentStatusList } from "@/components/war-room/development-status";
import { ApiErrorAlert, JsonViewer, PageHeader, Panel, StatusBadge } from "@/components/war-room/primitives";
import { useWarRoom } from "@/components/war-room/war-room-provider";
import { useHealth } from "@/hooks/use-war-room-api";
import { errorMessage } from "@/lib/api/client";
import { extractHealth, NOT_AVAILABLE } from "@/lib/api/normalize";
import { pageMeta } from "@/lib/page-meta";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/system-status")({
  head: () => ({
    meta: pageMeta("System Status", "Live health check of the War Room backend and the project's development status."),
  }),
  component: SystemStatus,
});

function SystemStatus() {
  const { apiBaseUrl } = useWarRoom();
  const health = useHealth();
  const info = health.data !== undefined ? extractHealth(health.data) : null;
  const online = !health.isPending && !health.isError;
  const lastOk = health.dataUpdatedAt > 0 ? new Date(health.dataUpdatedAt) : null;

  const refresh = async () => {
    const result = await health.refetch();
    if (result.isError) toast.error(errorMessage(result.error));
    else toast.success("Backend is online.");
  };

  const rows: Array<[string, string]> = [
    ["Project name", info?.projectName ?? NOT_AVAILABLE],
    ["Backend version", info?.version ?? NOT_AVAILABLE],
    ["Reported status", info?.status ?? NOT_AVAILABLE],
    ["Last successful check", lastOk ? lastOk.toLocaleString() : "None yet"],
    ["Backend address", apiBaseUrl],
  ];

  return (
    <>
      <PageHeader
        eyebrow="System Status"
        title="Backend health monitor"
        description="The first panel is a real health check against your backend. The second lists project status that the backend does not measure."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel
          title="Backend health"
          description="Checked automatically every 30 seconds."
          action={<StatusBadge tone="live">Live check</StatusBadge>}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-md border bg-background/40 p-4">
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  "size-3 rounded-full",
                  health.isPending ? "bg-muted-foreground" : online ? "bg-success" : "bg-destructive",
                )}
              />
              <p className="font-display text-xl font-semibold" data-testid="health-state">
                {health.isPending ? "Checking…" : online ? "Online" : "Offline"}
              </p>
            </div>
            <Button variant="outline" onClick={refresh} disabled={health.isFetching}>
              <RefreshCw className={cn(health.isFetching && "animate-spin")} />
              {health.isFetching ? "Checking…" : "Refresh"}
            </Button>
          </div>
          {health.isError ? (
            <div className="mb-4">
              <ApiErrorAlert error={health.error} title="Health check failed" />
            </div>
          ) : null}
          {health.isPending ? (
            <div className="space-y-2">
              <Skeleton className="h-5 w-full" />
              <Skeleton className="h-5 w-3/4" />
            </div>
          ) : (
            <dl className="divide-y text-sm">
              {rows.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 py-2">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="min-w-0 break-words">{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {health.data !== undefined ? (
            <div className="mt-4">
              <JsonViewer data={health.data} label="Raw health response" />
            </div>
          ) : null}
        </Panel>
        <Panel
          title="Development status"
          description="Fixed statements about the project. These are not live measurements."
          action={<StatusBadge tone="config">Project status</StatusBadge>}
        >
          <DevelopmentStatusList />
        </Panel>
      </div>
    </>
  );
}
