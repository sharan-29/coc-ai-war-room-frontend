import { createFileRoute, Link } from "@tanstack/react-router";
import { Eye, History as HistoryIcon, ScanSearch, ShieldAlert, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { AnalysisSummaryTiles, useAnalysisView } from "@/components/war-room/analysis-results";
import { EmptyState, JsonViewer, Notice, PageHeader, Panel, StatusBadge } from "@/components/war-room/primitives";
import { historyEntryToAnalysis, useWarRoom } from "@/components/war-room/war-room-provider";
import type { HistoryEntry } from "@/lib/history";
import { pageMeta } from "@/lib/page-meta";

export const Route = createFileRoute("/history")({
  head: () => ({
    meta: pageMeta("Analysis History", "Browser-stored history of successful backend responses from the War Room."),
  }),
  component: HistoryPage,
});

const KIND_LABEL: Record<HistoryEntry["kind"], string> = {
  "base-analysis": "Experimental base analysis",
  "vision-detect": "Generic object detection",
};

function BaseSummary({ response }: { response: unknown }) {
  const view = useAnalysisView(response);
  return <AnalysisSummaryTiles view={view} />;
}

function HistoryPage() {
  const { history, deleteHistory, setCurrentAnalysis, ready } = useWarRoom();
  const [open, setOpen] = useState<HistoryEntry | null>(null);

  return (
    <>
      <PageHeader
        eyebrow="Analysis History"
        title="Local session history"
        description="Successful backend responses saved in this browser. Nothing is stored in a database, and clearing browser data removes it."
        actions={<StatusBadge tone="config">Browser-stored history</StatusBadge>}
      />
      <Panel>
        {!ready ? (
          <p className="text-sm text-muted-foreground">Loading history…</p>
        ) : history.length === 0 ? (
          <EmptyState
            icon={HistoryIcon}
            title="No history yet"
            description="Run a detection or an experimental base analysis and the backend's response will be listed here."
            action={
              <Button asChild>
                <Link to="/base-analysis">
                  <ScanSearch />
                  Go to Base Analysis
                </Link>
              </Button>
            }
          />
        ) : (
          <ul className="divide-y">
            {history.map((entry) => (
              <li
                key={entry.id}
                className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 py-3 first:pt-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{entry.title}</p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {KIND_LABEL[entry.kind]} · {new Date(entry.createdAt).toLocaleString()}
                  </p>
                  <p className="mt-1 truncate font-mono text-xs text-muted-foreground">
                    {Object.entries(entry.meta)
                      .map(([key, value]) => `${key}: ${value}`)
                      .join(" · ")}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button variant="outline" size="sm" onClick={() => setOpen(entry)}>
                    <Eye />
                    <span className="hidden sm:inline">View details</span>
                    <span className="sr-only sm:hidden">View details</span>
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={`Delete ${entry.title}`}
                    onClick={() => {
                      deleteHistory(entry.id);
                      toast.success("History entry deleted.");
                    }}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Panel>

      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <DialogContent className="max-h-[85vh] max-w-3xl overflow-y-auto">
          {open ? (
            <>
              <DialogHeader>
                <DialogTitle>{open.title}</DialogTitle>
                <DialogDescription>
                  {KIND_LABEL[open.kind]} · {new Date(open.createdAt).toLocaleString()}
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-4">
                {open.kind === "vision-detect" ? (
                  <Notice tone="warning">
                    Generic object detection. These are not Clash of Clans building detections.
                  </Notice>
                ) : (
                  <>
                    <BaseSummary response={open.response} />
                    <Button asChild>
                      <Link to="/threat-intelligence" onClick={() => setCurrentAnalysis(historyEntryToAnalysis(open))}>
                        <ShieldAlert />
                        Open in Threat Intelligence
                      </Link>
                    </Button>
                  </>
                )}
                {open.request !== null && open.request !== undefined ? (
                  <JsonViewer data={open.request} label="What was sent" />
                ) : null}
                <JsonViewer data={open.response} />
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
