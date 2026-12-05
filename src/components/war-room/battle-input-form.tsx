import { Plus, Send, Trash2 } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useValidateAnalysis } from "@/hooks/use-war-room-api";
import { errorMessage } from "@/lib/api/client";
import { type BattleDraft, type DraftErrors, validateBattleDraft } from "@/lib/validation";

import { ApiErrorAlert, FieldList, JsonViewer } from "./primitives";
import { isRecord } from "@/lib/api/normalize";

const TOWN_HALLS = ["1", "2", "3", "4", "5"];

/** Sends the user's battle inputs to POST /analysis/validate and shows the backend's answer. */
export function BattleInputForm() {
  const nextId = useRef(1);
  const [draft, setDraft] = useState<BattleDraft>({
    enemyTownHall: "",
    playerTownHall: "",
    armyCapacity: "",
    troops: [{ id: "troop-0", name: "", level: "" }],
    spells: "",
    notes: "",
  });
  const [errors, setErrors] = useState<DraftErrors>({});
  const validate = useValidateAnalysis();

  const set = (patch: Partial<BattleDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const setTroop = (id: string, patch: { name?: string; level?: string }) =>
    set({ troops: draft.troops.map((troop) => (troop.id === id ? { ...troop, ...patch } : troop)) });

  const submit = () => {
    const result = validateBattleDraft(draft);
    if (!result.ok) {
      setErrors(result.errors);
      toast.error("Fix the highlighted fields before sending.");
      return;
    }
    setErrors({});
    validate.mutate(result.payload, {
      onSuccess: () => toast.success("The backend accepted the battle inputs."),
      onError: (error) => toast.error(errorMessage(error)),
    });
  };

  return (
    <form
      className="space-y-4"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        {(
          [
            ["enemyTownHall", "Enemy Town Hall"],
            ["playerTownHall", "Your Town Hall"],
          ] as const
        ).map(([key, label]) => (
          <div key={key} className="space-y-1.5">
            <Label htmlFor={`battle-${key}`}>{label}</Label>
            <Select value={draft[key]} onValueChange={(value) => set({ [key]: value })}>
              <SelectTrigger id={`battle-${key}`} aria-invalid={Boolean(errors[key])}>
                <SelectValue placeholder="Choose level" />
              </SelectTrigger>
              <SelectContent>
                {TOWN_HALLS.map((level) => (
                  <SelectItem key={level} value={level}>
                    Town Hall {level}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors[key] ? <p className="text-xs text-destructive">{errors[key]}</p> : null}
          </div>
        ))}
        <div className="space-y-1.5">
          <Label htmlFor="battle-capacity">Army capacity</Label>
          <Input
            id="battle-capacity"
            type="number"
            min={1}
            value={draft.armyCapacity}
            onChange={(event) => set({ armyCapacity: event.target.value })}
            aria-invalid={Boolean(errors["armyCapacity"])}
          />
          {errors["armyCapacity"] ? <p className="text-xs text-destructive">{errors["armyCapacity"]}</p> : null}
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Troop levels</legend>
        {draft.troops.map((troop, index) => (
          <div key={troop.id} className="grid grid-cols-[minmax(0,2fr)_minmax(0,1fr)_auto] items-start gap-2">
            <div>
              <Input
                aria-label={`Troop ${index + 1} name`}
                placeholder="Troop name"
                value={troop.name}
                onChange={(event) => setTroop(troop.id, { name: event.target.value })}
                aria-invalid={Boolean(errors[`${troop.id}.name`])}
              />
              {errors[`${troop.id}.name`] ? (
                <p className="mt-1 text-xs text-destructive">{errors[`${troop.id}.name`]}</p>
              ) : null}
            </div>
            <div>
              <Input
                aria-label={`Troop ${index + 1} level`}
                placeholder="Level"
                type="number"
                min={1}
                value={troop.level}
                onChange={(event) => setTroop(troop.id, { level: event.target.value })}
                aria-invalid={Boolean(errors[`${troop.id}.level`])}
              />
              {errors[`${troop.id}.level`] ? (
                <p className="mt-1 text-xs text-destructive">{errors[`${troop.id}.level`]}</p>
              ) : null}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={`Remove troop ${index + 1}`}
              onClick={() => set({ troops: draft.troops.filter((item) => item.id !== troop.id) })}
            >
              <Trash2 />
            </Button>
          </div>
        ))}
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => set({ troops: [...draft.troops, { id: `troop-${nextId.current++}`, name: "", level: "" }] })}
        >
          <Plus />
          Add troop
        </Button>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="battle-spells">Available spells</Label>
          <Input
            id="battle-spells"
            placeholder="Separate with commas"
            value={draft.spells}
            onChange={(event) => set({ spells: event.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="battle-notes">Notes (optional)</Label>
          <Textarea
            id="battle-notes"
            rows={1}
            value={draft.notes}
            onChange={(event) => set({ notes: event.target.value })}
          />
        </div>
      </div>

      <Button type="submit" disabled={validate.isPending}>
        <Send />
        {validate.isPending ? "Sending…" : "Check inputs with backend"}
      </Button>

      <div aria-live="polite" className="space-y-3">
        {validate.isError ? <ApiErrorAlert error={validate.error} /> : null}
        {validate.isSuccess ? (
          <div className="space-y-3 rounded-md border bg-background/40 p-3" data-testid="battle-response">
            <p className="eyebrow">Backend response</p>
            {isRecord(validate.data) ? <FieldList record={validate.data} /> : null}
            <JsonViewer data={validate.data} />
          </div>
        ) : null}
      </div>
    </form>
  );
}
