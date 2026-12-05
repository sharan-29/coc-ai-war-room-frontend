import { StatusBadge, type StatusTone } from "./primitives";

/**
 * Project development status as described by the project owner. These are
 * fixed statements, not measurements read from the backend.
 */
export const DEVELOPMENT_STATUS: ReadonlyArray<{ name: string; detail: string; tone: StatusTone; badge: string }> = [
  {
    name: "Generic YOLO model",
    detail: "YOLOv8n trained on COCO. Detects everyday objects, not Clash of Clans buildings.",
    tone: "experimental",
    badge: "Generic only",
  },
  {
    name: "Clash of Clans detector",
    detail: "A model trained on base screenshots is the target. It has not been trained yet.",
    tone: "planned",
    badge: "Not trained",
  },
  {
    name: "Dataset readiness",
    detail: "The backend has no endpoint that reports dataset progress, so none is shown.",
    tone: "neutral",
    badge: "Not reported",
  },
  {
    name: "Base-analysis engine",
    detail: "Maps buildings to the grid and computes geometric defensive coverage. Works on manually entered detections.",
    tone: "experimental",
    badge: "Experimental",
  },
  {
    name: "AI agent team",
    detail: "Scout, Battle Tactician, Critic and Chief Reviewer are designed but do not run.",
    tone: "planned",
    badge: "Planned",
  },
];

export function DevelopmentStatusList() {
  return (
    <ul className="divide-y">
      {DEVELOPMENT_STATUS.map((item) => (
        <li key={item.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 py-3 first:pt-0 last:pb-0">
          <div className="min-w-0">
            <p className="text-sm font-medium">{item.name}</p>
            <p className="mt-0.5 text-sm text-muted-foreground">{item.detail}</p>
          </div>
          <StatusBadge tone={item.tone}>{item.badge}</StatusBadge>
        </li>
      ))}
    </ul>
  );
}
