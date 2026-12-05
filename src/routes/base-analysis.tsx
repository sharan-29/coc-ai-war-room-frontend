import { createFileRoute, Link } from "@tanstack/react-router";
import { FlaskConical, ImageIcon, ScanSearch, ShieldAlert } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AnalysisSummaryTiles, ThreatExplorer, useAnalysisView } from "@/components/war-room/analysis-results";
import { BattleInputForm } from "@/components/war-room/battle-input-form";
import { ExperimentalForm } from "@/components/war-room/experimental-form";
import { ImageUpload, type UploadedImage } from "@/components/war-room/image-upload";
import {
  ApiErrorAlert,
  EmptyState,
  JsonViewer,
  Notice,
  PageHeader,
  Panel,
  RecordTable,
  StatusBadge,
} from "@/components/war-room/primitives";
import { useWarRoom } from "@/components/war-room/war-room-provider";
import { useBaseAnalysis, useDetect, useGameKnowledge } from "@/hooks/use-war-room-api";
import { errorMessage } from "@/lib/api/client";
import { extractDetections, extractGameKnowledge, pick } from "@/lib/api/normalize";
import type { BaseAnalysisRequest, GenericDetection } from "@/lib/api/types";
import { pageMeta } from "@/lib/page-meta";

export const Route = createFileRoute("/base-analysis")({
  head: () => ({
    meta: pageMeta(
      "Base Analysis",
      "Upload a base screenshot for generic object detection, or enter building detections for an experimental threat analysis.",
    ),
  }),
  component: BaseAnalysisPage,
});

/** Class names from the backend's documented request example, offered as typing suggestions only. */
const DOCUMENTED_CLASSES = ["cannon", "archer_tower", "air_defense", "town_hall"];

function DetectionPreview({ image, detections }: { image: UploadedImage; detections: GenericDetection[] }) {
  return (
    <div className="flex justify-center">
      <div className="relative inline-block max-w-full">
        <img
          src={image.url}
          alt="Uploaded screenshot preview"
          width={image.width}
          height={image.height}
          className="max-h-[520px] w-auto max-w-full rounded-md border"
        />
        {detections.map((detection, index) =>
          detection.bbox ? (
            <span
              key={index}
              className="pointer-events-none absolute border-2 border-info"
              style={{
                left: `${(detection.bbox[0] / image.width) * 100}%`,
                top: `${(detection.bbox[1] / image.height) * 100}%`,
                width: `${((detection.bbox[2] - detection.bbox[0]) / image.width) * 100}%`,
                height: `${((detection.bbox[3] - detection.bbox[1]) / image.height) * 100}%`,
              }}
            >
              <span className="absolute left-0 top-0 max-w-full truncate bg-info px-1 font-mono text-[10px] text-background">
                {detection.label}
              </span>
            </span>
          ) : null,
        )}
      </div>
    </div>
  );
}

function ExperimentalResults({ response }: { response: unknown }) {
  const view = useAnalysisView(response);
  return (
    <div className="space-y-5" data-testid="analysis-results">
      <AnalysisSummaryTiles view={view} />
      <ThreatExplorer view={view} />
      <div className="grid gap-5 xl:grid-cols-2">
        <div>
          <h3 className="mb-2 text-sm font-semibold">Building positions</h3>
          {view.buildings ? (
            <RecordTable records={view.buildings} />
          ) : (
            <p className="text-sm text-muted-foreground">The response did not include a building list.</p>
          )}
        </div>
        <div>
          <h3 className="mb-2 text-sm font-semibold">Defensive coverage</h3>
          {view.defenses ? (
            <RecordTable records={view.defenses} />
          ) : (
            <p className="text-sm text-muted-foreground">The response did not include a defense list.</p>
          )}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button asChild variant="outline">
          <Link to="/threat-intelligence">
            <ShieldAlert />
            Open Threat Intelligence
          </Link>
        </Button>
      </div>
      <JsonViewer data={response} />
    </div>
  );
}

function BaseAnalysisPage() {
  const { addHistory, setCurrentAnalysis } = useWarRoom();
  const [image, setImage] = useState<UploadedImage | null>(null);
  const detect = useDetect();
  const analysis = useBaseAnalysis();
  const knowledge = useGameKnowledge();

  useEffect(() => {
    return () => {
      if (image) URL.revokeObjectURL(image.url);
    };
  }, [image]);

  const classSuggestions = useMemo(() => {
    const buildings = knowledge.data !== undefined ? extractGameKnowledge(knowledge.data).buildings : null;
    if (!buildings) return DOCUMENTED_CLASSES;
    const names = buildings
      .map((building) => pick(building, ["id", "class_name", "key", "name"]))
      .filter((name): name is string => typeof name === "string");
    return names.length > 0 ? names : DOCUMENTED_CLASSES;
  }, [knowledge.data]);

  const detections = detect.data !== undefined ? extractDetections(detect.data) : null;
  const classCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const detection of detections ?? []) counts.set(detection.label, (counts.get(detection.label) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [detections]);

  const changeImage = (next: UploadedImage | null) => {
    detect.reset();
    setImage(next);
  };

  const runDetection = () => {
    if (!image) return;
    const current = image;
    detect.mutate(current.file, {
      onSuccess: (data) => {
        const found = extractDetections(data);
        toast.success(found ? `Detection finished: ${found.length} objects returned.` : "Detection finished.");
        addHistory({
          kind: "vision-detect",
          title: current.file.name,
          meta: { image: `${current.width}×${current.height}`, ...(found ? { objects: found.length } : {}) },
          request: { file_name: current.file.name, image_width: current.width, image_height: current.height },
          response: data,
        });
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  };

  const runAnalysis = (payload: BaseAnalysisRequest) => {
    analysis.mutate(payload, {
      onSuccess: (data) => {
        const entry = addHistory({
          kind: "base-analysis",
          title: `Experimental analysis · ${payload.detections.length} entered detections`,
          meta: { image: `${payload.image_width}×${payload.image_height}`, detections: payload.detections.length },
          request: payload,
          response: data,
        });
        setCurrentAnalysis({ historyId: entry.id, createdAt: entry.createdAt, request: payload, response: data });
        toast.success("The backend returned a base analysis.");
      },
      onError: (error) => toast.error(errorMessage(error)),
    });
  };

  return (
    <>
      <PageHeader
        eyebrow="Base Analysis"
        title="Base analysis workspace"
        description="Two separate tools: generic object detection on a screenshot, and an experimental threat analysis on detections you type in yourself."
      />

      <div className="mb-6 grid gap-6 xl:grid-cols-[300px_minmax(0,1fr)_320px]">
        <Panel title="Screenshot" description="Stays in your browser until you run detection.">
          <ImageUpload image={image} onChange={changeImage} />
        </Panel>

        <Panel title="Preview" action={<StatusBadge tone="experimental">Generic object detection</StatusBadge>}>
          {image ? (
            <div className="space-y-4">
              {detect.isPending ? <Skeleton className="h-2 w-full" /> : null}
              <DetectionPreview image={image} detections={detections ?? []} />
              {detections && detections.length > 0 ? (
                <div className="max-h-64 overflow-auto rounded-md border">
                  <table className="w-full text-left text-sm">
                    <thead className="sticky top-0 bg-muted font-mono text-[11px] uppercase tracking-wide text-muted-foreground">
                      <tr>
                        <th className="px-3 py-2 font-medium">Generic class</th>
                        <th className="px-3 py-2 font-medium">Confidence</th>
                        <th className="px-3 py-2 font-medium">Box (pixels)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {detections.map((detection, index) => (
                        <tr key={index}>
                          <td className="px-3 py-2">{detection.label}</td>
                          <td className="px-3 py-2 font-mono tabular-nums">
                            {detection.confidence === null ? "Not returned" : detection.confidence}
                          </td>
                          <td className="px-3 py-2 font-mono text-xs tabular-nums">
                            {detection.bbox ? detection.bbox.map((n) => Math.round(n)).join(", ") : "Not returned"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </div>
          ) : (
            <EmptyState
              icon={ImageIcon}
              title="No screenshot yet"
              description="Add a base screenshot on the left to preview it here."
            />
          )}
        </Panel>

        <Panel title="Detection summary">
          <div className="space-y-4">
            <Notice tone="warning" title="Not trained for Clash of Clans yet">
              The backend runs a generic YOLOv8n model trained on COCO. It returns everyday object classes, not base
              buildings, and its results are never passed into the base analyzer.
            </Notice>
            <Button className="w-full" disabled={!image || detect.isPending} onClick={runDetection}>
              <ScanSearch />
              {detect.isPending ? "Detecting…" : "Run generic object detection"}
            </Button>
            {!image ? <p className="text-xs text-muted-foreground">Add a screenshot to enable detection.</p> : null}
            {detect.isError ? <ApiErrorAlert error={detect.error} title="Detection failed" /> : null}
            {detect.isSuccess ? (
              <div className="space-y-3" data-testid="detection-summary">
                {detections ? (
                  <>
                    <div className="rounded-md border bg-background/40 p-3">
                      <p className="eyebrow">Generic objects returned</p>
                      <p className="mt-1 font-display text-2xl font-semibold">{detections.length}</p>
                    </div>
                    {classCounts.length > 0 ? (
                      <ul className="space-y-1 text-sm">
                        {classCounts.map(([label, count]) => (
                          <li key={label} className="flex justify-between gap-2">
                            <span className="truncate">{label}</span>
                            <span className="font-mono text-muted-foreground">{count}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                  </>
                ) : (
                  <Notice>
                    The backend answered, but no detection list was recognised in its reply. Nothing is drawn; see the
                    raw response.
                  </Notice>
                )}
                <JsonViewer data={detect.data} />
              </div>
            ) : null}
          </div>
        </Panel>
      </div>

      <Panel
        title="Experimental Mode — manual base analysis"
        description="Type in sample building detections and send them to the backend's base analyzer. Nothing here comes from the uploaded screenshot."
        action={<StatusBadge tone="experimental">Experimental</StatusBadge>}
        className="mb-6"
      >
        <div className="mb-5">
          <Notice title="You supply the detections">
            The Clash of Clans detector is not trained, so the analyzer only receives what you enter below. The
            synthetic example is sample data for trying the tool, not a reading of any real base.
          </Notice>
        </div>
        <ExperimentalForm
          imageSize={image ? { width: image.width, height: image.height } : null}
          classSuggestions={classSuggestions}
          isPending={analysis.isPending}
          onSubmit={runAnalysis}
        />
      </Panel>

      <Panel title="Analysis result" description="Exactly what the backend returned for your last submission." className="mb-6">
        {analysis.isPending ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full" />
            <Skeleton className="h-72 w-full" />
          </div>
        ) : analysis.isError ? (
          <ApiErrorAlert error={analysis.error} title="Base analysis failed" />
        ) : analysis.isSuccess ? (
          <ExperimentalResults response={analysis.data} />
        ) : (
          <EmptyState
            icon={FlaskConical}
            title="No analysis run yet"
            description="Submit the experimental form above. Results appear only when the backend returns them."
          />
        )}
      </Panel>

      <Panel
        title="Battle input check"
        description="Sends your Town Hall levels, army capacity and troop levels to the backend's validation endpoint. The backend confirms the inputs only; attack analysis is not implemented there yet."
      >
        <BattleInputForm />
      </Panel>
    </>
  );
}
