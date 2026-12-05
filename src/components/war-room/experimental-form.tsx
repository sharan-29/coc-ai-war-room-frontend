import { FlaskConical, Plus, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { BaseAnalysisRequest } from "@/lib/api/types";
import {
  type AnalysisDraft,
  type DetectionDraft,
  type DraftErrors,
  validateAnalysisDraft,
} from "@/lib/validation";

/** The synthetic sample from the backend's documentation. Never treated as a real detection. */
const SYNTHETIC_EXAMPLE: ReadonlyArray<Omit<DetectionDraft, "id">> = [
  { className: "cannon", confidence: "0.95", x1: "200", y1: "200", x2: "250", y2: "250" },
  { className: "archer_tower", confidence: "0.92", x1: "300", y1: "200", x2: "350", y2: "250" },
  { className: "air_defense", confidence: "0.90", x1: "500", y1: "500", x2: "550", y2: "550" },
  { className: "town_hall", confidence: "0.98", x1: "600", y1: "300", x2: "700", y2: "400" },
];

const DIMENSION_FIELDS = [
  ["imageWidth", "Image width"],
  ["imageHeight", "Image height"],
  ["left", "Board left"],
  ["top", "Board top"],
  ["right", "Board right"],
  ["bottom", "Board bottom"],
] as const;

const BOX_FIELDS = ["x1", "y1", "x2", "y2"] as const;

export function ExperimentalForm({
  imageSize,
  classSuggestions,
  isPending,
  onSubmit,
}: {
  imageSize: { width: number; height: number } | null;
  classSuggestions: string[];
  isPending: boolean;
  onSubmit: (payload: BaseAnalysisRequest) => void;
}) {
  const nextId = useRef(1);
  const newRow = (values?: Omit<DetectionDraft, "id">): DetectionDraft => ({
    id: `row-${nextId.current++}`,
    className: "",
    confidence: "",
    x1: "",
    y1: "",
    x2: "",
    y2: "",
    ...values,
  });
  const [draft, setDraft] = useState<AnalysisDraft>({
    imageWidth: "",
    imageHeight: "",
    left: "",
    top: "",
    right: "",
    bottom: "",
    detections: [{ id: "row-0", className: "", confidence: "", x1: "", y1: "", x2: "", y2: "" }],
  });
  const [errors, setErrors] = useState<DraftErrors>({});

  const set = (patch: Partial<AnalysisDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const setRow = (id: string, patch: Partial<DetectionDraft>) =>
    set({ detections: draft.detections.map((row) => (row.id === id ? { ...row, ...patch } : row)) });

  const submit = () => {
    const result = validateAnalysisDraft(draft);
    if (!result.ok) {
      setErrors(result.errors);
      toast.error("Fix the highlighted fields before sending.");
      return;
    }
    setErrors({});
    onSubmit(result.payload);
  };

  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => {
            setErrors({});
            set({
              imageWidth: "1000",
              imageHeight: "1000",
              left: "100",
              top: "100",
              right: "900",
              bottom: "900",
              detections: SYNTHETIC_EXAMPLE.map((row) => newRow(row)),
            });
          }}
        >
          <FlaskConical />
          Fill with synthetic example
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!imageSize}
          onClick={() => {
            if (imageSize) set({ imageWidth: String(imageSize.width), imageHeight: String(imageSize.height) });
          }}
        >
          Use uploaded image size
        </Button>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Image and board (pixels)</legend>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {DIMENSION_FIELDS.map(([key, label]) => (
            <div key={key} className="space-y-1.5">
              <Label htmlFor={`exp-${key}`}>{label}</Label>
              <Input
                id={`exp-${key}`}
                type="number"
                inputMode="decimal"
                step="any"
                value={draft[key]}
                onChange={(event) => set({ [key]: event.target.value })}
                aria-invalid={Boolean(errors[key] ?? (key.startsWith("image") ? undefined : errors["boundaries"]))}
              />
              {errors[key] ? <p className="text-xs text-destructive">{errors[key]}</p> : null}
            </div>
          ))}
        </div>
        {errors["boundaries"] ? <p className="mt-2 text-xs text-destructive">{errors["boundaries"]}</p> : null}
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Building detections you enter</legend>
        <datalist id="building-classes">
          {classSuggestions.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <div className="space-y-3">
          {draft.detections.map((row, index) => {
            const rowErrors = [errors[`${row.id}.className`], errors[`${row.id}.confidence`], errors[`${row.id}.bbox`]].filter(
              (message): message is string => Boolean(message),
            );
            return (
              <div key={row.id} className="rounded-md border bg-background/40 p-3" data-testid="detection-row">
                <div className="grid grid-cols-2 gap-2 md:grid-cols-[minmax(0,2fr)_repeat(5,minmax(0,1fr))_auto] md:items-end">
                  <div className="col-span-2 space-y-1 md:col-span-1">
                    <Label htmlFor={`${row.id}-class`} className="text-xs">
                      Building class
                    </Label>
                    <Input
                      id={`${row.id}-class`}
                      list="building-classes"
                      aria-label={`Detection ${index + 1} building class`}
                      value={row.className}
                      onChange={(event) => setRow(row.id, { className: event.target.value })}
                      aria-invalid={Boolean(errors[`${row.id}.className`])}
                      spellCheck={false}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`${row.id}-confidence`} className="text-xs">
                      Confidence
                    </Label>
                    <Input
                      id={`${row.id}-confidence`}
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min={0}
                      max={1}
                      aria-label={`Detection ${index + 1} confidence`}
                      value={row.confidence}
                      onChange={(event) => setRow(row.id, { confidence: event.target.value })}
                      aria-invalid={Boolean(errors[`${row.id}.confidence`])}
                    />
                  </div>
                  {BOX_FIELDS.map((field) => (
                    <div key={field} className="space-y-1">
                      <Label htmlFor={`${row.id}-${field}`} className="font-mono text-xs">
                        {field}
                      </Label>
                      <Input
                        id={`${row.id}-${field}`}
                        type="number"
                        inputMode="decimal"
                        step="any"
                        aria-label={`Detection ${index + 1} ${field}`}
                        value={row[field]}
                        onChange={(event) => setRow(row.id, { [field]: event.target.value })}
                        aria-invalid={Boolean(errors[`${row.id}.bbox`])}
                      />
                    </div>
                  ))}
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="justify-self-end"
                    aria-label={`Remove detection ${index + 1}`}
                    onClick={() => set({ detections: draft.detections.filter((item) => item.id !== row.id) })}
                  >
                    <Trash2 />
                  </Button>
                </div>
                {rowErrors.length > 0 ? <p className="mt-2 text-xs text-destructive">{rowErrors.join(" ")}</p> : null}
              </div>
            );
          })}
        </div>
        {errors["detections"] ? <p className="mt-2 text-xs text-destructive">{errors["detections"]}</p> : null}
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="mt-3"
          onClick={() => set({ detections: [...draft.detections, newRow()] })}
        >
          <Plus />
          Add Detection
        </Button>
      </fieldset>

      <Button type="submit" disabled={isPending}>
        <FlaskConical />
        {isPending ? "Analyzing…" : "Run experimental analysis"}
      </Button>
    </form>
  );
}
