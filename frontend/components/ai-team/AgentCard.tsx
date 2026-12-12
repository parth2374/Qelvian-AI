import { History, Settings2 } from "lucide-react";

import { SKILLS } from "@/convex/agentCatalog";
import { Button } from "@/components/ui/button";
import { formatBudget, formatMoney, percentOf, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AGENT_THEME } from "./agent-theme";
import UsageBar from "./UsageBar";
import type { Id } from "@/convex/_generated/dataModel";

export type TeamAgent = {
  _id: Id<"agents">;
  key: "researcher" | "developer" | "tester" | "reviewer";
  name: string;
  description: string;
  instructions: string | null;
  skills: string[];
  isActive: boolean;
  status: "idle" | "working";
  lastActiveAt: number | null;
  monthlyBudgetCents: number;
  maxTurns: number;
  spentCents: number;
  runCount: number;
  currentStage: string | null;
  currentTask: string | null;
  lastActivity: { title: string; createdAt: number } | null;
};

const VISIBLE_SKILLS = 3;

export default function AgentCard({
  agent,
  onConfigure,
  onActivity,
}: {
  agent: TeamAgent;
  onConfigure?: () => void;
  onActivity?: () => void;
}) {
  const theme = AGENT_THEME[agent.key];
  const Icon = theme.icon;

  const skillNames = agent.skills
    .map((key) => SKILLS.find((skill) => skill.key === key)?.name)
    .filter((name): name is string => Boolean(name));

  const usedPercent = percentOf(agent.spentCents, agent.monthlyBudgetCents);
  const working = agent.isActive && agent.status === "working";
  const budgetUsedUp = agent.spentCents >= agent.monthlyBudgetCents;

  return (
    <div
      className={cn(
        "flex flex-col rounded-2xl border bg-card p-4",
        !agent.isActive && "opacity-70"
      )}
    >
      <div className="flex items-start gap-3">
        <div className="relative shrink-0">
          <div
            className={cn(
              "flex size-11 items-center justify-center rounded-xl text-white",
              theme.tile
            )}
          >
            <Icon className="size-5" />
          </div>

          <span
            className={cn(
              "absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-card",
              working ? "bg-emerald-500" : "bg-zinc-500"
            )}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="font-semibold">{agent.name}</p>

            <span
              className={cn(
                "rounded-full px-2 py-0.5 text-[11px] font-medium",
                !agent.isActive
                  ? "bg-muted text-muted-foreground"
                  : budgetUsedUp
                    ? "bg-red-500/15 text-red-400"
                    : working
                      ? "bg-emerald-500/15 text-emerald-400"
                      : "bg-muted text-muted-foreground"
              )}
            >
              {!agent.isActive
                ? "Off"
                : budgetUsedUp
                  ? "Budget used"
                  : working
                    ? "Working"
                    : "Idle"}
            </span>
          </div>

          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {agent.lastActiveAt
              ? `Active ${timeAgo(agent.lastActiveAt)}`
              : "No activity yet"}
          </p>
        </div>
      </div>

      <div className="mt-4 flex min-h-17 flex-wrap content-start gap-1.5">
        {skillNames.slice(0, VISIBLE_SKILLS).map((name) => (
          <span
            key={name}
            className={cn(
              "rounded-full border px-2 py-0.5 text-[11px]",
              theme.chip
            )}
          >
            {name}
          </span>
        ))}

        {skillNames.length > VISIBLE_SKILLS && (
          <span className="rounded-full border px-2 py-0.5 text-[11px] text-muted-foreground">
            +{skillNames.length - VISIBLE_SKILLS} more
          </span>
        )}

        {skillNames.length === 0 && (
          <span className="text-xs text-muted-foreground">No skills enabled</span>
        )}
      </div>

      <div className="mt-4">
        <div className="flex items-baseline justify-between text-xs">
          <span className="text-muted-foreground">Monthly budget</span>
          <span>
            <span className="font-semibold">{formatMoney(agent.spentCents)}</span>
            <span className="text-muted-foreground">
              {" "}
              / {formatBudget(agent.monthlyBudgetCents)}
            </span>
          </span>
        </div>

        <div className="mt-2">
          <UsageBar percent={usedPercent} barClassName={theme.bar} />
        </div>

        <p className="mt-1.5 text-xs text-muted-foreground">
          {agent.spentCents > 0 && usedPercent === 0 ? "<1" : usedPercent}% used
        </p>
      </div>

      <div className="mt-4 flex items-center gap-2 border-t pt-4">
        <Button variant="outline" size="sm" onClick={onConfigure}>
          <Settings2 />
          Configure
        </Button>

        <Button
          variant="ghost"
          size="sm"
          className="text-primary"
          onClick={onActivity}
        >
          <History />
          Activity
        </Button>
      </div>
    </div>
  );
}