"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  CircleCheck,
  CircleX,
  GitPullRequest,
  Play,
  Settings2,
  TriangleAlert,
  UserPlus,
  type LucideIcon,
} from "lucide-react";
import type { FunctionReturnType } from "convex/server";

import { api } from "@/convex/_generated/api";
import { Skeleton } from "@/components/ui/skeleton";
import { useNow } from "@/hooks/use-now";
import { formatCost, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import OverviewCard from "./OverviewCard";

type Entry = NonNullable<
  FunctionReturnType<typeof api.agents.getWorkspaceActivity>
>["items"][number];

const STYLE: Record<Entry["type"], { icon: LucideIcon; tile: string }> = {
  run_started: { icon: Play, tile: "bg-amber-500/15 text-amber-400" },
  pull_request_opened: {
    icon: GitPullRequest,
    tile: "bg-violet-500/15 text-violet-400",
  },
  build_failed: {
    icon: TriangleAlert,
    tile: "bg-amber-500/15 text-amber-400",
  },
  stage_failed: { icon: CircleX, tile: "bg-red-500/15 text-red-400" },
  stage_completed: {
    icon: CircleCheck,
    tile: "bg-emerald-500/15 text-emerald-400",
  },
  agent_joined: { icon: UserPlus, tile: "bg-pink-500/15 text-pink-400" },
  config_updated: { icon: Settings2, tile: "bg-sky-500/15 text-sky-400" },
};

// "Developer finished testing" already starts with the agent's name.
function splitTitle(agentName: string, title: string) {
  return title.startsWith(agentName)
    ? title.slice(agentName.length).trim()
    : title;
}

const LIMIT = 6;

export default function RecentActivity() {
  const data = useQuery(api.agents.getWorkspaceActivity, { limit: LIMIT });
  const now = useNow();

  return (
    <OverviewCard
      title="Recent activity"
      icon={Activity}
      iconClassName="bg-amber-500/15 text-amber-400"
      href="/dashboard/activity"
      linkLabel="View all"
      delay={0.05}
    >
      {data === undefined ? (
        <ul className="divide-y divide-white/6">
          {[0, 1, 2, 3].map((item) => (
            <li key={item} className="flex items-center gap-3 px-5 py-3.5">
              <Skeleton className="size-8 shrink-0 rounded-lg" />
              <Skeleton className="h-4 flex-1" />
              <Skeleton className="h-3 w-14" />
            </li>
          ))}
        </ul>
      ) : data === null || data.items.length === 0 ? (
        <p className="px-6 py-12 text-center text-sm text-muted-foreground">
          Nothing here yet. Activity shows up as your AI team works.
        </p>
      ) : (
        <ul className="divide-y divide-white/6">
          <AnimatePresence initial={false} mode="popLayout">
            {data.items.map((entry, index) => {
              const { icon: Icon, tile } = STYLE[entry.type];

              return (
                <motion.li
                  key={entry._id}
                  layout="position"
                  initial={{ opacity: 0, y: -16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{
                    type: "spring",
                    stiffness: 260,
                    damping: 26,
                    delay: 0.15 + index * 0.05,
                  }}
                  className="group flex items-center gap-3 px-5 py-3 transition-colors hover:bg-white/4"
                >
                  <div
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-lg transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6",
                      tile
                    )}
                  >
                    <Icon className="size-4" />
                  </div>

                  <p className="min-w-0 flex-1 truncate text-sm">
                    <span className="font-semibold">{entry.agentName}</span>
                    <span className="text-muted-foreground"> · </span>
                    <span className="text-foreground/85">
                      {splitTitle(entry.agentName, entry.title)}
                    </span>
                  </p>

                  {entry.costCents !== null && entry.costCents > 0 && (
                    <span className="hidden shrink-0 rounded-md border bg-muted/40 px-1.5 py-0.5 font-mono text-[11px] sm:inline">
                      {formatCost(entry.costCents)}
                    </span>
                  )}

                  {entry.pullRequestUrl && (
                    <Link
                      href={entry.pullRequestUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="hidden shrink-0 text-[11px] text-primary hover:underline sm:inline"
                    >
                      GitHub
                    </Link>
                  )}

                  <span
                    className="shrink-0 text-xs text-muted-foreground/80"
                    title={new Date(entry.createdAt).toLocaleString()}
                  >
                    {timeAgo(entry.createdAt, now)}
                  </span>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
      )}
    </OverviewCard>
  );
}