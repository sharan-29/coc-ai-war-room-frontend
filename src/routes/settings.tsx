import { useMutation } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { CheckCircle2, PlugZap, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ApiErrorAlert, PageHeader, Panel } from "@/components/war-room/primitives";
import { useWarRoom, type Theme } from "@/components/war-room/war-room-provider";
import { defaultApiBaseUrl, isValidBaseUrl } from "@/lib/api/config";
import { api } from "@/lib/api/endpoints";
import { extractHealth } from "@/lib/api/normalize";
import { pageMeta } from "@/lib/page-meta";

export const Route = createFileRoute("/settings")({
  head: () => ({
    meta: pageMeta("Settings", "Set the backend address, test the connection, pick a theme and clear browser-stored history."),
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const { apiBaseUrl, isCustomApiBaseUrl, setApiBaseUrl, resetApiBaseUrl, theme, setTheme, history, clearHistory } =
    useWarRoom();
  const [url, setUrl] = useState(apiBaseUrl);
  const [urlError, setUrlError] = useState<string | null>(null);
  const test = useMutation({ mutationFn: (target: string) => api.health(target) });

  useEffect(() => {
    setUrl(apiBaseUrl);
  }, [apiBaseUrl]);

  const checkUrl = (): boolean => {
    if (!isValidBaseUrl(url)) {
      setUrlError("Enter a full address starting with http:// or https://");
      return false;
    }
    setUrlError(null);
    return true;
  };

  const tested = test.data !== undefined ? extractHealth(test.data) : null;

  return (
    <>
      <PageHeader
        eyebrow="Settings"
        title="Settings"
        description="Everything here is stored in this browser only. No passwords or keys are used by this app."
      />
      <div className="grid gap-6 lg:grid-cols-2">
        <Panel title="Backend address" description="Where the FastAPI backend is running, including the /api/v1 part.">
          <form
            className="space-y-3"
            onSubmit={(event) => {
              event.preventDefault();
              if (!checkUrl()) return;
              setApiBaseUrl(url);
              toast.success("Backend address saved.");
            }}
          >
            <div className="space-y-1.5">
              <Label htmlFor="api-url">API base URL</Label>
              <Input
                id="api-url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                aria-invalid={urlError !== null}
                spellCheck={false}
                className="font-mono"
              />
              {urlError ? <p className="text-sm text-destructive">{urlError}</p> : null}
              <p className="text-xs text-muted-foreground">
                Default from the environment: <span className="font-mono">{defaultApiBaseUrl()}</span>
                {isCustomApiBaseUrl ? " (overridden in this browser)" : ""}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button type="submit">Save address</Button>
              <Button
                type="button"
                variant="outline"
                disabled={test.isPending}
                onClick={() => {
                  if (checkUrl()) test.mutate(url.trim());
                }}
              >
                <PlugZap />
                {test.isPending ? "Testing…" : "Test connection"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={!isCustomApiBaseUrl}
                onClick={() => {
                  resetApiBaseUrl();
                  toast.success("Backend address reset to the default.");
                }}
              >
                Reset to default
              </Button>
            </div>
          </form>
          <div className="mt-4" aria-live="polite">
            {test.isError ? <ApiErrorAlert error={test.error} title="Connection test failed" /> : null}
            {test.isSuccess ? (
              <div className="rounded-md border border-success/40 bg-success/10 p-3 text-sm">
                <p className="flex items-center gap-2 font-medium text-success">
                  <CheckCircle2 className="size-4" />
                  Connection works
                </p>
                <p className="mt-1 text-muted-foreground">
                  {tested?.projectName ?? "Backend"} {tested?.version ? `version ${tested.version}` : ""} answered
                  {tested?.status ? ` with status "${tested.status}"` : ""}.
                </p>
              </div>
            ) : null}
          </div>
        </Panel>

        <div className="space-y-6">
          <Panel title="Theme" description="Dark is the default command-center look.">
            <RadioGroup
              value={theme}
              onValueChange={(value) => setTheme(value as Theme)}
              className="flex gap-6"
              aria-label="Theme"
            >
              <div className="flex items-center gap-2">
                <RadioGroupItem value="dark" id="theme-dark" />
                <Label htmlFor="theme-dark">Dark</Label>
              </div>
              <div className="flex items-center gap-2">
                <RadioGroupItem value="light" id="theme-light" />
                <Label htmlFor="theme-light">Light</Label>
              </div>
            </RadioGroup>
          </Panel>

          <Panel
            title="Local analysis history"
            description={`${history.length} ${history.length === 1 ? "entry" : "entries"} stored in this browser.`}
          >
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" disabled={history.length === 0}>
                  <Trash2 />
                  Clear local history
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Clear all local history?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This removes every saved backend response from this browser. It cannot be undone.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Keep history</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => {
                      clearHistory();
                      toast.success("Local history cleared.");
                    }}
                  >
                    Clear history
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </Panel>

          <Panel title="Project information">
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="text-muted-foreground">Product</dt>
                <dd>Clash of Clans AI War Room — autonomous AI team for strategic battle planning</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">How it works</dt>
                <dd>This dashboard sends requests from your browser to your own Python backend. Analysis runs there.</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Affiliation</dt>
                <dd>Independent project. Not affiliated with, endorsed or sponsored by Supercell.</dd>
              </div>
            </dl>
          </Panel>
        </div>
      </div>
    </>
  );
}
