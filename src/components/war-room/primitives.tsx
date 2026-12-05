import { AlertTriangle, ChevronDown, Info, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { ApiError, errorMessage } from "@/lib/api/client";
import { displayValue, humanizeKey, isRecord } from "@/lib/api/normalize";
import type { UnknownRecord } from "@/lib/api/types";
import { cn } from "@/lib/utils";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="eyebrow text-primary">{eyebrow}</p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight md:text-3xl">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{description}</p>
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

export function Panel({
  title,
  description,
  action,
  children,
  className,
}: {
  title?: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("panel min-w-0 p-4 md:p-5", className)}>
      {title ? (
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="text-base font-semibold">{title}</h2>
            {description ? <p className="mt-1 text-sm text-muted-foreground">{description}</p> : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export type StatusTone = "live" | "ok" | "experimental" | "planned" | "config" | "offline" | "neutral";

const TONE_CLASS: Record<StatusTone, string> = {
  live: "border-success/40 bg-success/10 text-success",
  ok: "border-success/40 bg-success/10 text-success",
  experimental: "border-warning/40 bg-warning/10 text-warning",
  planned: "border-info/40 bg-info/10 text-info",
  config: "border-gold/40 bg-gold/10 text-gold",
  offline: "border-destructive/40 bg-destructive/10 text-destructive",
  neutral: "border-border bg-muted text-muted-foreground",
};

export function StatusBadge({ tone, children, dot = false }: { tone: StatusTone; children: ReactNode; dot?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2 py-0.5 font-mono text-[11px] font-medium uppercase tracking-wide",
        TONE_CLASS[tone],
      )}
    >
      {dot ? <span className="size-1.5 rounded-full bg-current" /> : null}
      {children}
    </span>
  );
}

export function Notice({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "warning";
  title?: string;
  children: ReactNode;
}) {
  const Icon = tone === "warning" ? AlertTriangle : Info;
  return (
    <div
      role="note"
      className={cn(
        "flex gap-3 rounded-md border p-3 text-sm",
        tone === "warning" ? "border-warning/40 bg-warning/10" : "border-info/30 bg-info/10",
      )}
    >
      <Icon className={cn("mt-0.5 size-4 shrink-0", tone === "warning" ? "text-warning" : "text-info")} />
      <div className="min-w-0">
        {title ? <p className="font-medium">{title}</p> : null}
        <div className="text-muted-foreground">{children}</div>
      </div>
    </div>
  );
}

export function ApiErrorAlert({ error, title = "Backend request failed" }: { error: unknown; title?: string }) {
  const url = error instanceof ApiError ? error.url : null;
  return (
    <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm">
      <p className="flex items-center gap-2 font-medium text-destructive">
        <AlertTriangle className="size-4 shrink-0" />
        {title}
      </p>
      <p className="mt-1 break-words text-foreground/90">{errorMessage(error)}</p>
      {url ? <p className="mt-1 break-all font-mono text-xs text-muted-foreground">{url}</p> : null}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-md border border-dashed px-6 py-12 text-center">
      <div className="flex size-12 items-center justify-center rounded-full bg-muted">
        <Icon className="size-5 text-muted-foreground" />
      </div>
      <p className="mt-4 font-medium">{title}</p>
      {description ? <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function StatTile({
  label,
  value,
  hint,
  tone,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "primary" | "critical";
}) {
  return (
    <div className="rounded-md border bg-background/40 p-3">
      <p className="eyebrow">{label}</p>
      <p
        className={cn(
          "mt-1 font-display text-2xl font-semibold tabular-nums",
          tone === "primary" && "text-primary",
          tone === "critical" && "text-threat-critical",
        )}
      >
        {value}
      </p>
      {hint ? <div className="mt-1 text-xs text-muted-foreground">{hint}</div> : null}
    </div>
  );
}

/** Shows a number the backend returned, or says plainly that it did not return one. */
export function returnedNumber(value: number | null): ReactNode {
  return value === null ? <span className="text-base font-normal text-muted-foreground">Not returned</span> : value;
}

export function JsonViewer({ data, label = "Raw backend response" }: { data: unknown; label?: string }) {
  return (
    <Collapsible className="rounded-md border">
      <CollapsibleTrigger className="group flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-medium hover:bg-muted/50">
        {label}
        <ChevronDown className="size-4 shrink-0 transition-transform group-data-[state=open]:rotate-180" />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <pre className="max-h-96 overflow-auto border-t bg-background/60 p-3 font-mono text-xs leading-relaxed">
          {JSON.stringify(data, null, 2)}
        </pre>
      </CollapsibleContent>
    </Collapsible>
  );
}

/** Key/value listing of whatever fields an object holds. */
export function FieldList({ record, skip = [] }: { record: UnknownRecord; skip?: string[] }) {
  const entries = Object.entries(record).filter(([key]) => !skip.includes(key));
  if (entries.length === 0) return <p className="text-sm text-muted-foreground">No fields returned.</p>;
  return (
    <dl className="divide-y text-sm">
      {entries.map(([key, value]) => (
        <div key={key} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 py-2">
          <dt className="text-muted-foreground">{humanizeKey(key)}</dt>
          <dd className="min-w-0 break-words">
            {isRecord(value) ? (
              <div className="rounded border bg-background/40 px-2">
                <FieldList record={value} />
              </div>
            ) : (
              displayValue(value)
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Table of returned objects; columns are the fields the backend sent. */
export function RecordTable({ records, maxColumns = 7 }: { records: UnknownRecord[]; maxColumns?: number }) {
  const columns: string[] = [];
  for (const record of records) {
    for (const key of Object.keys(record)) {
      if (!columns.includes(key) && columns.length < maxColumns) columns.push(key);
    }
  }
  if (records.length === 0) return <p className="text-sm text-muted-foreground">The backend returned an empty list.</p>;
  return (
    <div className="max-h-96 overflow-auto rounded-md border">
      <table className="w-full min-w-max text-left text-sm">
        <thead className="sticky top-0 bg-muted">
          <tr>
            {columns.map((column) => (
              <th key={column} className="px-3 py-2 font-mono text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
                {humanizeKey(column)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {records.map((record, index) => (
            <tr key={index}>
              {columns.map((column) => (
                <td key={column} className="max-w-64 truncate px-3 py-2 tabular-nums">
                  {displayValue(record[column])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
