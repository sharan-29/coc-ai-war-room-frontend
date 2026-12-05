import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, Search } from "lucide-react";
import { useMemo, useState } from "react";

import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  ApiErrorAlert,
  EmptyState,
  FieldList,
  Notice,
  PageHeader,
  Panel,
  StatusBadge,
} from "@/components/war-room/primitives";
import { useGameKnowledge } from "@/hooks/use-war-room-api";
import { ApiError } from "@/lib/api/client";
import { displayValue, extractGameKnowledge, isRecord, NOT_AVAILABLE, pick } from "@/lib/api/normalize";
import type { UnknownRecord } from "@/lib/api/types";
import { pageMeta } from "@/lib/page-meta";

type KnowledgeSearch = { tab?: string; q?: string; category?: string; th?: string };
const SEARCH_KEYS = ["tab", "q", "category", "th"] as const;

export const Route = createFileRoute("/game-knowledge")({
  validateSearch: (search: Record<string, unknown>): KnowledgeSearch => {
    const out: KnowledgeSearch = {};
    for (const key of SEARCH_KEYS) {
      const value = search[key];
      if (typeof value === "string" && value) out[key] = value;
      else if (typeof value === "number") out[key] = String(value);
    }
    return out;
  },
  head: () => ({
    meta: pageMeta(
      "Game Knowledge",
      "Searchable buildings, troops, spells and Town Hall progression from the War Room game database.",
    ),
  }),
  component: GameKnowledgePage,
});

const NAME_KEYS = ["name", "display_name", "title", "id", "key"];
const CATEGORY_KEYS = ["category", "type", "building_type", "class"];
const UNLOCK_KEYS = [
  "unlock_town_hall",
  "unlock_th",
  "town_hall_unlock",
  "unlocked_at_th",
  "unlocked_at",
  "required_town_hall",
  "th_unlock",
  "unlock_level",
  "min_town_hall",
];
const LEVEL_KEYS = ["available_levels", "levels", "max_level", "max_levels"];
const VERIFY_KEYS = ["verification_status", "verified", "is_verified", "data_status", "verification"];

type Column = { label: string; read: (record: UnknownRecord) => string };
const field = (label: string, keys: string[]): Column => ({
  label,
  read: (record) => {
    const value = pick(record, keys);
    if (Array.isArray(value) && value.length > 0 && value.every(isRecord)) return `${value.length} levels`;
    return displayValue(value);
  },
});

function targeting(record: UnknownRecord, kind: "ground" | "air"): string {
  const direct = pick(record, [`targets_${kind}`, `${kind}_targeting`, `can_target_${kind}`, `attacks_${kind}`]);
  if (direct !== undefined) return displayValue(direct);
  const targets = pick(record, ["targets", "target_type", "targeting", "target_types"]);
  if (typeof targets === "string") {
    const text = targets.toLowerCase();
    if (/both|all|any/.test(text) || (text.includes("ground") && text.includes("air"))) return "Yes";
    if (text.includes("ground") || text.includes("air")) return text.includes(kind) ? "Yes" : "No";
  }
  if (Array.isArray(targets)) return targets.map((t) => String(t).toLowerCase()).includes(kind) ? "Yes" : "No";
  return NOT_AVAILABLE;
}

const COLUMNS: Record<string, Column[]> = {
  buildings: [
    field("Category", CATEGORY_KEYS),
    field("Unlock Town Hall", UNLOCK_KEYS),
    field("Available levels", LEVEL_KEYS),
    field("Combat properties", ["combat", "combat_properties", "stats", "damage", "dps"]),
    field("Range", ["range", "attack_range", "max_range"]),
    { label: "Ground targeting", read: (record) => targeting(record, "ground") },
    { label: "Air targeting", read: (record) => targeting(record, "air") },
  ],
  troops: [
    field("Movement type", ["movement_type", "movement", "move_type"]),
    field("Target type", ["target_type", "targets", "preferred_target", "targeting"]),
    field("Housing space", ["housing_space", "housing", "space"]),
    field("Unlock Town Hall", UNLOCK_KEYS),
    field("Available levels", LEVEL_KEYS),
  ],
  spells: [
    field("Spell properties", ["properties", "spell_properties", "effect", "description", "stats"]),
    field("Unlock Town Hall", UNLOCK_KEYS),
  ],
  town_halls: [
    field("Army capacity", ["army_capacity", "max_army_capacity", "army_camp_capacity", "total_army_capacity"]),
    field("Unlockable buildings", ["unlocked_buildings", "buildings", "new_buildings", "unlockable_buildings"]),
    field("Unlockable troops", ["unlocked_troops", "troops", "new_troops", "unlockable_troops"]),
  ],
};

const TABS = [
  { id: "buildings", label: "Buildings" },
  { id: "troops", label: "Troops" },
  { id: "spells", label: "Spells" },
  { id: "town_halls", label: "Town Halls" },
] as const;
type TabId = (typeof TABS)[number]["id"];

function recordName(record: UnknownRecord, tab: TabId): string {
  if (tab === "town_halls") {
    const level = pick(record, ["level", "town_hall", "town_hall_level", "th", "id"]);
    return level === undefined ? "Town Hall" : `Town Hall ${displayValue(level).replace(/^th_?/i, "")}`;
  }
  const name = pick(record, NAME_KEYS);
  return name === undefined ? "Unnamed record" : displayValue(name);
}

function VerificationBadge({ record }: { record: UnknownRecord }) {
  const value = pick(record, VERIFY_KEYS);
  if (value === undefined) return <StatusBadge tone="neutral">Verification not available</StatusBadge>;
  if (value === true || (typeof value === "string" && /^verified$/i.test(value))) {
    return <StatusBadge tone="ok">Verified</StatusBadge>;
  }
  if (value === false) return <StatusBadge tone="experimental">Unverified</StatusBadge>;
  return <StatusBadge tone="experimental">{displayValue(value)}</StatusBadge>;
}

const ALL = "all";

function GameKnowledgePage() {
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const knowledge = useGameKnowledge();
  const [open, setOpen] = useState<UnknownRecord | null>(null);

  const tab: TabId = TABS.some((item) => item.id === search.tab) ? (search.tab as TabId) : "buildings";
  const query = search.q ?? "";
  const category = search.category ?? ALL;
  const townHall = search.th ?? ALL;

  const update = (patch: Partial<Record<(typeof SEARCH_KEYS)[number], string>>) =>
    navigate({
      to: ".",
      replace: true,
      search: (previous) => {
        const merged: Record<string, string | undefined> = { ...previous, ...patch };
        const next: KnowledgeSearch = {};
        for (const key of SEARCH_KEYS) {
          const value = merged[key];
          if (value && value !== ALL) next[key] = value;
        }
        return next;
      },
    });

  const game = useMemo(
    () => (knowledge.data !== undefined ? extractGameKnowledge(knowledge.data) : null),
    [knowledge.data],
  );
  const records = game ? (tab === "town_halls" ? game.townHalls : game[tab]) : null;

  const categories = useMemo(
    () => [...new Set((records ?? []).map((r) => pick(r, CATEGORY_KEYS)).filter((v) => v !== undefined).map(displayValue))].sort(),
    [records],
  );
  const townHalls = useMemo(
    () =>
      [...new Set((records ?? []).map((r) => pick(r, UNLOCK_KEYS)).filter((v) => v !== undefined).map(displayValue))].sort(
        (a, b) => Number(a) - Number(b) || a.localeCompare(b),
      ),
    [records],
  );

  const visible = (records ?? []).filter((record) => {
    if (query && !JSON.stringify(record).toLowerCase().includes(query.toLowerCase())) return false;
    if (category !== ALL && displayValue(pick(record, CATEGORY_KEYS)) !== category) return false;
    if (townHall !== ALL && displayValue(pick(record, UNLOCK_KEYS)) !== townHall) return false;
    return true;
  });
  const columns = COLUMNS[tab] ?? [];
  const missingEndpoint = knowledge.error instanceof ApiError && knowledge.error.status === 404;

  return (
    <>
      <PageHeader
        eyebrow="Game Knowledge"
        title="Game database"
        description="Buildings, troops, spells and Town Hall progression exactly as stored in the backend's game data files. Missing values read “Not available”."
        actions={<StatusBadge tone="live">Live from backend</StatusBadge>}
      />

      <Tabs value={tab} onValueChange={(value) => update({ tab: value, category: "", th: "" })} className="mb-4">
        <TabsList className="h-auto flex-wrap">
          {TABS.map((item) => {
            const list = game ? (item.id === "town_halls" ? game.townHalls : game[item.id]) : null;
            return (
              <TabsTrigger key={item.id} value={item.id}>
                {item.label}
                {list ? <span className="ml-1.5 font-mono text-xs text-muted-foreground">{list.length}</span> : null}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>

      <Panel className="mb-4">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_200px_200px]">
          <div className="space-y-1.5">
            <Label htmlFor="knowledge-search">Search</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="knowledge-search"
                value={query}
                onChange={(event) => update({ q: event.target.value })}
                placeholder="Name or any value"
                className="pl-8"
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="knowledge-category">Category</Label>
            <Select value={category} onValueChange={(value) => update({ category: value })} disabled={categories.length === 0}>
              <SelectTrigger id="knowledge-category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All categories</SelectItem>
                {categories.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="knowledge-th">Unlock Town Hall</Label>
            <Select value={townHall} onValueChange={(value) => update({ th: value })} disabled={townHalls.length === 0}>
              <SelectTrigger id="knowledge-th">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>All Town Halls</SelectItem>
                {townHalls.map((item) => (
                  <SelectItem key={item} value={item}>
                    Town Hall {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      </Panel>

      {knowledge.isPending ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((index) => (
            <Skeleton key={index} className="h-44 w-full" />
          ))}
        </div>
      ) : knowledge.isError ? (
        <div className="space-y-4">
          <ApiErrorAlert error={knowledge.error} title="Game data could not be loaded" />
          {missingEndpoint ? (
            <Notice title="Your backend does not serve game data yet">
              The browser cannot read the backend's data files directly. Add the small <code>/game/knowledge</code>{" "}
              endpoint described in <code>docs/BACKEND_INTEGRATION.md</code>, restart the backend, and this page will
              fill in.
            </Notice>
          ) : null}
        </div>
      ) : !records ? (
        <EmptyState
          icon={BookOpen}
          title="No records returned for this section"
          description="The backend answered, but this section was missing or not a list of records."
        />
      ) : visible.length === 0 ? (
        <EmptyState icon={Search} title="Nothing matches" description="Try a different search or clear the filters." />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {visible.map((record, index) => (
            <li key={index}>
              <button
                type="button"
                onClick={() => setOpen(record)}
                className="panel flex h-full w-full flex-col p-4 text-left transition-colors hover:border-primary/60 focus-visible:outline-2 focus-visible:outline-ring"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="min-w-0 truncate font-display text-base font-semibold">{recordName(record, tab)}</span>
                </span>
                <span className="mt-2">
                  <VerificationBadge record={record} />
                </span>
                <span className="mt-3 block space-y-1 text-sm">
                  {columns.map((column) => {
                    const value = column.read(record);
                    return (
                      <span key={column.label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2">
                        <span className="text-muted-foreground">{column.label}</span>
                        <span className={value === NOT_AVAILABLE ? "truncate text-muted-foreground" : "truncate"}>{value}</span>
                      </span>
                    );
                  })}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Dialog open={open !== null} onOpenChange={(next) => !next && setOpen(null)}>
        <DialogContent className="max-h-[85vh] max-w-2xl overflow-y-auto">
          {open ? (
            <>
              <DialogHeader>
                <DialogTitle>{recordName(open, tab)}</DialogTitle>
                <DialogDescription>Every field stored for this record in the backend's game data.</DialogDescription>
              </DialogHeader>
              <VerificationBadge record={open} />
              <FieldList record={open} />
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
