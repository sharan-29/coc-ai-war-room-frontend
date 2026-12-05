import { useIsMutating } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Moon, Sun, UserRound } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { useHealth, MUTATION_KEYS } from "@/hooks/use-war-room-api";

import { StatusBadge } from "./primitives";
import { useWarRoom } from "./war-room-provider";

export function BackendStatusBadge() {
  const health = useHealth();
  if (health.isPending) return <StatusBadge tone="neutral" dot>Checking backend</StatusBadge>;
  if (health.isError) return <StatusBadge tone="offline" dot>Backend offline</StatusBadge>;
  return <StatusBadge tone="live" dot>Backend online</StatusBadge>;
}

function AnalysisStatusBadge() {
  const { currentAnalysis } = useWarRoom();
  const analysing = useIsMutating({ mutationKey: MUTATION_KEYS.baseAnalysis });
  const detecting = useIsMutating({ mutationKey: MUTATION_KEYS.detect });
  if (analysing > 0) return <StatusBadge tone="experimental" dot>Analyzing base</StatusBadge>;
  if (detecting > 0) return <StatusBadge tone="experimental" dot>Detecting objects</StatusBadge>;
  if (currentAnalysis) return <StatusBadge tone="config">Analysis loaded</StatusBadge>;
  return <StatusBadge tone="neutral">No analysis</StatusBadge>;
}

export function TopBar() {
  const { theme, setTheme } = useWarRoom();
  return (
    <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b bg-background/80 px-3 backdrop-blur-md md:px-5">
      <SidebarTrigger aria-label="Toggle navigation" />
      <p className="hidden min-w-0 truncate font-display text-sm font-semibold tracking-wide lg:block">
        CLASH OF CLANS AI WAR ROOM
      </p>
      <div className="ml-auto flex min-w-0 items-center gap-2">
        <Link to="/system-status" className="rounded-full focus-visible:outline-2 focus-visible:outline-ring">
          <BackendStatusBadge />
        </Link>
        <Link
          to="/threat-intelligence"
          className="hidden rounded-full focus-visible:outline-2 focus-visible:outline-ring sm:block"
        >
          <AnalysisStatusBadge />
        </Link>
        <Button
          variant="ghost"
          size="icon"
          aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
        >
          {theme === "dark" ? <Sun className="size-4" /> : <Moon className="size-4" />}
        </Button>
        <div
          className="flex size-8 shrink-0 items-center justify-center rounded-full border bg-muted text-muted-foreground"
          title="Profile placeholder — accounts are not part of this build"
          aria-label="Profile placeholder"
          role="img"
        >
          <UserRound className="size-4" />
        </div>
      </div>
    </header>
  );
}
