"use client";

import { useEffect, useState } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import {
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
import { formatCost, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";

export type ActivityEntry = NonNullable<
  FunctionReturnType<typeof api.agents.getWorkspaceActivity>
>["items"][number];

const STYLE: Record<
  ActivityEntry["type"],
  { icon: LucideIcon; tile: string }
> = {
  run_started: { icon: Play, tile: "bg-amber-500/15 text-amber-400" },
  pull_request_opened: { icon: GitPullRequest, tile: "bg-violet-500/15 text-violet-400" },
  build_failed: { icon: TriangleAlert, tile: "bg-amber-500/15 text-amber-400" },
  stage_failed: { icon: CircleX, tile: "bg-red-500/15 text-red-400" },
  stage_completed: { icon: CircleCheck, tile: "bg-emerald-500/15 text-emerald-400" },
  agent_joined: { icon: UserPlus, tile: "bg-pink-500/15 text-pink-400" },
  config_updated: { icon: Settings2, tile: "bg-sky-500/15 text-sky-400" },
};

// Titles like "Developer finished testing" already start with the agent's
// name, so only repeat the name when the title doesn't.
function splitTitle(agentName: string, title: string) {
  return title.startsWith(agentName)
    ? title.slice(agentName.length).trim()
    : title;
}

// Pops in, then counts up from $0.00 to the real cost.
function CostBadge({ cents, delay }: { cents: number; delay: number }) {
  const reduce = useReducedMotion();
  const value = useMotionValue(reduce ? cents : 0);
  const text = useTransform(value, (latest) => formatCost(latest));

  useEffect(() => {
    if (reduce) {
      value.set(cents);
      return;
    }

    const controls = animate(value, cents, {
      duration: 0.9,
      delay,
      ease: "easeOut",
    });

    return () => controls.stop();
  }, [cents, delay, reduce, value]);

  return (
    <motion.span
      initial={{ scale: 0.6, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 420, damping: 20, delay }}
      className="shrink-0 rounded-md border bg-muted/40 px-1.5 py-0.5 font-mono text-[11px]"
    >
      <motion.span>{text}</motion.span>
    </motion.span>
  );
}

export default function ActivityItem({
  entry,
  now,
  index,
  staggerIndex,
  isLast,
  fresh,
}: {
  entry: ActivityEntry;
  now: number;
  index: number; // position in the whole list
  staggerIndex: number; // position inside the batch that just loaded
  isLast: boolean;
  fresh: boolean; // arrived live while the page was open
}) {
  // Remember "fresh" from the moment this row mounted, so the entrance
  // animation is not cut short when the parent re-renders.
  const [isFresh] = useState(fresh);

  const { icon: Icon, tile } = STYLE[entry.type];
  const delay = isFresh ? 0 : Math.min(staggerIndex, 12) * 0.06;

  return (
    <motion.li
      layout="position"
      initial={
        isFresh
          ? { opacity: 0, y: -28, scale: 0.97 }
          : { opacity: 0, x: -28 }
      }
      animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: 24, transition: { duration: 0.18 } }}
      transition={{ type: "spring", stiffness: 260, damping: 26, delay }}
      className="relative flex gap-3 px-4 py-4 sm:gap-4 sm:px-6"
    >
      {/* One-time light sweep across a row that just arrived */}
      {isFresh && (
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 overflow-hidden"
        >
          <motion.span
            className="absolute inset-y-0 -left-1/3 w-1/3 bg-linear-to-r from-transparent via-white/10 to-transparent"
            initial={{ x: "-100%" }}
            animate={{ x: "400%" }}
            transition={{ duration: 1.1, ease: "easeInOut", delay: 0.2 }}
          />
        </span>
      )}

      {/* Timeline line: draws itself, then a light streak travels down it */}
      {!isLast && (
        <span
          aria-hidden
          className="absolute top-14 -bottom-4 left-8.5 w-px overflow-hidden sm:left-10.5"
        >
          <motion.span
            className="absolute inset-0 origin-top bg-border"
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={{ duration: 0.5, ease: "easeOut", delay: delay + 0.2 }}
          />

          {index < 8 && (
            <motion.span
              className="absolute inset-x-0 top-0 h-[45%] bg-linear-to-b from-transparent via-primary to-transparent"
              initial={{ y: "-100%" }}
              animate={{ y: ["-100%", "240%"] }}
              transition={{
                duration: 1.6,
                ease: "easeInOut",
                repeat: Infinity,
                repeatDelay: 1.2,
                delay: delay + 0.8 + index * 0.25,
              }}
            />
          )}
        </span>
      )}

      {/* Icon: pops in with a spin */}
      <motion.div
        initial={{ scale: 0, rotate: -90 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{
          type: "spring",
          stiffness: 380,
          damping: 18,
          delay: delay + 0.05,
        }}
        className={cn(
          "relative flex size-9 shrink-0 items-center justify-center rounded-xl",
          tile
        )}
      >
        <Icon className="size-4.5" />
      </motion.div>

      {/* Text: nudges right on hover */}
      <motion.div
        whileHover={{ x: 4 }}
        transition={{ type: "spring", stiffness: 400, damping: 25 }}
        className="min-w-0 flex-1"
      >
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 text-sm leading-snug wrap-break-word">
            <span className="font-semibold">{entry.agentName}</span>
            <span className="text-muted-foreground"> · </span>
            <span className="text-foreground/90">
              {splitTitle(entry.agentName, entry.title)}
            </span>
          </p>

          {entry.costCents !== null && entry.costCents > 0 && (
            <CostBadge cents={entry.costCents} delay={delay + 0.25} />
          )}
        </div>

        {entry.description && (
          <p className="mt-0.5 text-xs wrap-break-word text-muted-foreground">
            {entry.description}
          </p>
        )}

        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
          <p
            className="text-[11px] text-muted-foreground/70"
            title={new Date(entry.createdAt).toLocaleString()}
          >
            {timeAgo(entry.createdAt, now)}
          </p>

          {entry.pullRequestUrl && (
            <a
              href={entry.pullRequestUrl}
              target="_blank"
              rel="noreferrer"
              className="text-[11px] text-primary hover:underline"
            >
              View on GitHub
            </a>
          )}
        </div>
      </motion.div>
    </motion.li>
  );
}