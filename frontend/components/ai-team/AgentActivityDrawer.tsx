"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import {
  CircleCheck,
  CircleX,
  GitPullRequest,
  Play,
  Settings2,
  TriangleAlert,
  UserPlus,
  X,
  type LucideIcon,
} from "lucide-react";

import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import {
  Drawer,
  DrawerContent,
  DrawerDescription,
  DrawerHeader,
  DrawerTitle,
} from "@/components/ui/drawer";
import { Skeleton } from "@/components/ui/skeleton";
import { useNow } from "@/hooks/use-now";
import { formatCost, formatMoney, percentOf, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AGENT_THEME } from "./agent-theme";
import type { TeamAgent } from "./AgentCard";

type ActivityType =
  | "agent_joined"
  | "run_started"
  | "stage_completed"
  | "stage_failed"
  | "pull_request_opened"
  | "build_failed"
  | "config_updated";

const ACTIVITY_STYLE: Record<ActivityType, { icon: LucideIcon; tile: string }> = {
  run_started: { icon: Play, tile: "bg-amber-500/15 text-amber-400" },
  pull_request_opened: { icon: GitPullRequest, tile: "bg-violet-500/15 text-violet-400" },
  build_failed: { icon: TriangleAlert, tile: "bg-amber-500/15 text-amber-400" },
  stage_failed: { icon: CircleX, tile: "bg-red-500/15 text-red-400" },
  stage_completed: { icon: CircleCheck, tile: "bg-emerald-500/15 text-emerald-400" },
  agent_joined: { icon: UserPlus, tile: "bg-pink-500/15 text-pink-400" },
  config_updated: { icon: Settings2, tile: "bg-sky-500/15 text-sky-400" },
};

const PAGE_SIZE = 25;

export default function AgentActivityDrawer({
  agent,
  open,
  onClose,
}: {
  agent: TeamAgent;
  open: boolean;
  onClose: () => void;
}) {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const now = useNow();

  const activity = useQuery(api.agents.getAgentActivity, {
    agentId: agent._id,
    limit,
  });

  const theme = AGENT_THEME[agent.key];
  const Icon = theme.icon;

  const working = agent.isActive && agent.status === "working";
  const usedPercent = percentOf(agent.spentCents, agent.monthlyBudgetCents);

  const stats = [
    { label: "Spent", value: formatMoney(agent.spentCents) },
    { label: "Runs", value: String(agent.runCount) },
    {
      label: "Budget used",
      value: `${agent.spentCents > 0 && usedPercent === 0 ? "<1" : usedPercent}%`,
    },
  ];

  return (
    <Drawer
      open={open}
      swipeDirection="right"
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      {/* Inline style so the width wins over the drawer's default 3/4 width:
          full width on phones, capped at 28rem on larger screens. */}
      <DrawerContent
        className="gap-0 p-0"
        style={{ width: "100%", maxWidth: "28rem" }}
      >
        <DrawerHeader className="relative gap-0 border-b p-4 text-left sm:p-5">
          <Button
            variant="ghost"
            size="icon-sm"
            className="absolute top-3 right-3"
            onClick={onClose}
          >
            <X />
            <span className="sr-only">Close</span>
          </Button>

          <div className="flex items-start gap-3 pr-8">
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
                  "absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-background",
                  working ? "bg-emerald-500" : "bg-zinc-500"
                )}
              />
            </div>

            <div className="min-w-0">
              <DrawerTitle className="text-base font-semibold">
                {agent.name} activity
              </DrawerTitle>
              <DrawerDescription className="mt-0.5 text-sm">
                Everything {agent.name} did, newest first.
              </DrawerDescription>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span
              className={cn(
                "rounded-full px-2 py-0.5 font-medium",
                working
                  ? "bg-emerald-500/15 text-emerald-400"
                  : "bg-muted text-muted-foreground"
              )}
            >
              {!agent.isActive ? "Off" : working ? "Working" : "Idle"}
            </span>

            <span className="text-muted-foreground">
              {agent.lastActiveAt
                ? `Last active ${timeAgo(agent.lastActiveAt, now)}`
                : "No activity yet"}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 divide-x rounded-2xl border bg-background/40">
            {stats.map((stat) => (
              <div key={stat.label} className="min-w-0 px-3 py-2.5">
                <p className="truncate text-[11px] text-muted-foreground">
                  {stat.label}
                </p>
                <p className="mt-0.5 truncate text-sm font-semibold">
                  {stat.value}
                </p>
              </div>
            ))}
          </div>
        </DrawerHeader>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-5">
          {activity === undefined ? (
            <div className="space-y-5">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className="flex gap-3">
                  <Skeleton className="size-8 shrink-0 rounded-lg" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </div>
              ))}
            </div>
          ) : activity === null || activity.items.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              Nothing here yet. Activity shows up as {agent.name} works.
            </p>
          ) : (
            <>
              <ol>
                {activity.items.map((item, index) => {
                  const style = ACTIVITY_STYLE[item.type];
                  const ItemIcon = style.icon;
                  const isLast =
                    index === activity.items.length - 1 && !activity.hasMore;

                  return (
                    <li key={item._id} className="relative flex gap-3 pb-6 last:pb-0">
                      {!isLast && (
                        <span
                          aria-hidden
                          className="absolute top-9 bottom-0 left-4 w-px -translate-x-1/2 bg-border"
                        />
                      )}

                      <div
                        className={cn(
                          "relative flex size-8 shrink-0 items-center justify-center rounded-lg",
                          style.tile
                        )}
                      >
                        <ItemIcon className="size-4" />
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm leading-snug font-medium wrap-break-word">
                            {item.title}
                          </p>

                          {item.costCents !== null && item.costCents > 0 && (
                            <span className="shrink-0 rounded-md border bg-muted/40 px-1.5 py-0.5 font-mono text-[11px]">
                              {formatCost(item.costCents)}
                            </span>
                          )}
                        </div>

                        {item.description && (
                          <p className="mt-0.5 text-xs wrap-break-word text-muted-foreground">
                            {item.description}
                          </p>
                        )}

                        <p
                          className="mt-1 text-[11px] text-muted-foreground/70"
                          title={new Date(item.createdAt).toLocaleString()}
                        >
                          {timeAgo(item.createdAt, now)}
                        </p>

                        {item.pullRequestUrl && (
                          <a
                            href={item.pullRequestUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-block text-xs text-primary hover:underline"
                          >
                            View on GitHub
                          </a>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ol>

              {activity.hasMore && (
                <Button
                  variant="outline"
                  size="sm"
                  className="mt-5 w-full"
                  onClick={() => setLimit((current) => current + PAGE_SIZE)}
                >
                  Show more
                </Button>
              )}
            </>
          )}
        </div>
      </DrawerContent>
    </Drawer>
  );
}