import {
  Activity,
  BookOpen,
  Bot,
  History,
  LayoutDashboard,
  ScanSearch,
  Settings,
  ShieldAlert,
  type LucideIcon,
} from "lucide-react";

export const NAV_ITEMS = [
  { title: "Command Center", to: "/", icon: LayoutDashboard },
  { title: "Base Analysis", to: "/base-analysis", icon: ScanSearch },
  { title: "Threat Intelligence", to: "/threat-intelligence", icon: ShieldAlert },
  { title: "Game Knowledge", to: "/game-knowledge", icon: BookOpen },
  { title: "AI Agent Room", to: "/agent-room", icon: Bot },
  { title: "Analysis History", to: "/history", icon: History },
  { title: "System Status", to: "/system-status", icon: Activity },
  { title: "Settings", to: "/settings", icon: Settings },
] as const satisfies ReadonlyArray<{ title: string; to: string; icon: LucideIcon }>;
