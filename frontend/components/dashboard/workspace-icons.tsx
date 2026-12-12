import {
  Bot,
  Boxes,
  Code2,
  Cpu,
  Database,
  Globe,
  Layers,
  Rocket,
  Shield,
  Sparkles,
  Terminal,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { cn } from "@/lib/utils";

const ICON_MAP: Record<string, LucideIcon> = {
  rocket: Rocket,
  code: Code2,
  terminal: Terminal,
  bot: Bot,
  sparkles: Sparkles,
  zap: Zap,
  layers: Layers,
  boxes: Boxes,
  cpu: Cpu,
  database: Database,
  globe: Globe,
  shield: Shield,
};

export function WorkspaceIcon({
  icon,
  logoUrl,
  className,
}: {
  icon?: string | null;
  logoUrl?: string | null;
  className?: string;
}) {
  const Icon = (icon && ICON_MAP[icon]) || Rocket;

  return (
    <div
      className={cn(
        "flex size-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-blue-500/15 text-blue-400",
        className
      )}
    >
      {logoUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logoUrl} alt="" className="size-full object-cover" />
      ) : (
        <Icon className="size-1/2" />
      )}
    </div>
  );
}