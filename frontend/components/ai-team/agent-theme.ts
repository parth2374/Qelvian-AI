import {
  Code2,
  FlaskConical,
  ScanEye,
  ScanSearch,
  type LucideIcon,
} from "lucide-react";

import type { AgentKey } from "@/convex/agentCatalog";

export const AGENT_THEME: Record<
  AgentKey,
  { icon: LucideIcon; tile: string; chip: string; bar: string }
> = {
  researcher: {
    icon: ScanSearch,
    tile: "bg-blue-600",
    chip: "border-blue-500/30 bg-blue-500/10 text-blue-300",
    bar: "bg-blue-500",
  },
  developer: {
    icon: Code2,
    tile: "bg-violet-600",
    chip: "border-violet-500/30 bg-violet-500/10 text-violet-300",
    bar: "bg-violet-500",
  },
  tester: {
    icon: FlaskConical,
    tile: "bg-emerald-600",
    chip: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    bar: "bg-emerald-500",
  },
  reviewer: {
    icon: ScanEye,
    tile: "bg-orange-500",
    chip: "border-orange-500/30 bg-orange-500/10 text-orange-300",
    bar: "bg-orange-500",
  },
};