"use client";

import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";
import { motion } from "framer-motion";
import {
  ArrowUpRight,
  CircleDot,
  GitPullRequest,
  Timer,
  type LucideIcon,
} from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import AnimatedNumber from "./AnimatedNumber";
import Sparkline from "./Sparkline";

type Tone = {
  rgb: string; // "r,g,b" used for glows
  hex: string; // chart line color
  tile: string; // gradient behind the icon
};

const TONES = {
  blue: {
    rgb: "59,130,246",
    hex: "#60a5fa",
    tile: "from-blue-400 to-blue-600",
  },
  amber: {
    rgb: "245,158,11",
    hex: "#fbbf24",
    tile: "from-amber-400 to-orange-500",
  },
  emerald: {
    rgb: "16,185,129",
    hex: "#34d399",
    tile: "from-emerald-400 to-emerald-600",
  },
} satisfies Record<string, Tone>;

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

// One pill per agent. Working agents glow and pulse.
function AgentPills({ working, total }: { working: number; total: number }) {
  const pills = Math.max(total, 1);

  return (
    <div className="flex items-center gap-1.5" aria-hidden>
      {Array.from({ length: pills }, (_, index) => {
        const active = index < working;

        return (
          <motion.span
            key={index}
            initial={{ scaleY: 0.3, opacity: 0 }}
            animate={{ scaleY: 1, opacity: 1 }}
            transition={{ delay: 0.5 + index * 0.08, type: "spring" }}
            className={cn(
              "relative h-7 w-2.5 origin-bottom overflow-hidden rounded-full",
              active ? "bg-amber-400" : "bg-white/10"
            )}
            style={
              active
                ? { boxShadow: "0 0 14px rgba(245,158,11,0.55)" }
                : undefined
            }
          >
            {active && (
              <motion.span
                className="absolute inset-x-0 h-1/2 bg-linear-to-b from-transparent via-white/70 to-transparent"
                initial={{ y: "-120%" }}
                animate={{ y: "260%" }}
                transition={{
                  duration: 1.3,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: index * 0.2,
                }}
              />
            )}
          </motion.span>
        );
      })}
    </div>
  );
}

function StatCard({
  href,
  label,
  icon: Icon,
  tone,
  value,
  caption,
  visual,
  live,
  index,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  tone: Tone;
  value: number;
  caption: ReactNode;
  visual: ReactNode;
  live?: boolean;
  index: number;
}) {
  // The soft light that follows the mouse.
  const onMove = (event: MouseEvent<HTMLAnchorElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();

    event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`);
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 26, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{
        type: "spring",
        stiffness: 210,
        damping: 22,
        delay: 0.1 + index * 0.1,
      }}
    >
      <Link
        href={href}
        onMouseMove={onMove}
        aria-label={`${label}: ${value}`}
        className="group relative block overflow-hidden rounded-2xl border border-white/8 bg-card/70 p-5 transition-all duration-300 hover:-translate-y-1 hover:border-white/15 hover:shadow-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        style={{ ["--glow" as string]: tone.rgb }}
      >
        {/* Light that follows the mouse */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
          style={{
            background: `radial-gradient(260px circle at var(--mx, 50%) var(--my, 0%), rgba(${tone.rgb},0.16), transparent 70%)`,
          }}
        />

        {/* Colored line along the top edge */}
        <span
          aria-hidden
          className="pointer-events-none absolute inset-x-6 top-0 h-px"
          style={{
            background: `linear-gradient(90deg, transparent, rgba(${tone.rgb},0.9), transparent)`,
          }}
        />

        <div className="relative flex items-start justify-between gap-3">
          <p className="flex items-center gap-1 text-sm font-medium text-muted-foreground">
            {label}
            <ArrowUpRight className="size-3.5 -translate-x-1 opacity-0 transition-all duration-300 group-hover:translate-x-0 group-hover:opacity-70" />
          </p>

          <div className="relative">
            {live && (
              <span
                aria-hidden
                className="absolute inset-0 animate-ping rounded-xl opacity-30"
                style={{ backgroundColor: `rgb(${tone.rgb})` }}
              />
            )}

            <div
              className={cn(
                "relative flex size-11 items-center justify-center rounded-xl bg-linear-to-br text-white shadow-lg ring-1 ring-white/20 transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6",
                tone.tile
              )}
            >
              <Icon className="size-5" />
            </div>
          </div>
        </div>

        <div className="relative mt-4 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-4xl leading-none font-semibold tracking-tight tabular-nums">
              <AnimatedNumber value={value} delay={0.25 + index * 0.1} />
            </p>

            <p className="mt-2 text-xs text-muted-foreground">{caption}</p>
          </div>

          <div className="shrink-0">{visual}</div>
        </div>
      </Link>
    </motion.div>
  );
}

export type OverviewStats = {
  openTasks: number;
  createdThisWeek: number;
  inProgress: number;
  queued: number;
  workingAgents: number;
  totalAgents: number;
  prsOpen: number;
  prsMergedThisWeek: number;
};

export type OverviewWeekDay = {
  created: number;
  prsOpened: number;
};

export default function OverviewStatCards({
  stats,
  weekly,
}: {
  stats: OverviewStats;
  weekly: OverviewWeekDay[];
}) {
  const inProgressCaption =
    stats.workingAgents > 0
      ? `${plural(stats.workingAgents, "agent")} working${
          stats.queued > 0 ? ` · ${stats.queued} queued` : ""
        }`
      : stats.queued > 0
        ? `No agents working · ${stats.queued} queued`
        : "No agents working";

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      <StatCard
        index={0}
        href="/dashboard/board"
        label="Open tasks"
        icon={CircleDot}
        tone={TONES.blue}
        value={stats.openTasks}
        caption={`${stats.createdThisWeek} created this week`}
        visual={
          <Sparkline
            values={weekly.map((day) => day.created)}
            color={TONES.blue.hex}
            delay={0.5}
            className="h-10 w-28"
          />
        }
      />

      <StatCard
        index={1}
        href="/dashboard/board"
        label="In progress"
        icon={Timer}
        tone={TONES.amber}
        value={stats.inProgress}
        live={stats.inProgress > 0}
        caption={inProgressCaption}
        visual={
          <AgentPills
            working={stats.workingAgents}
            total={stats.totalAgents}
          />
        }
      />

      <StatCard
        index={2}
        href="/dashboard/pull-requests"
        label="PR ready"
        icon={GitPullRequest}
        tone={TONES.emerald}
        value={stats.prsOpen}
        live={stats.prsOpen > 0}
        caption={
          stats.prsMergedThisWeek > 0
            ? `Open pull requests · ${stats.prsMergedThisWeek} merged this week`
            : "Open pull requests"
        }
        visual={
          <Sparkline
            values={weekly.map((day) => day.prsOpened)}
            color={TONES.emerald.hex}
            delay={0.7}
            className="h-10 w-28"
          />
        }
      />
    </div>
  );
}

export function OverviewStatCardsSkeleton() {
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {[0, 1, 2].map((item) => (
        <div key={item} className="rounded-2xl border bg-card/70 p-5">
          <div className="flex items-start justify-between">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="size-11 rounded-xl" />
          </div>
          <Skeleton className="mt-5 h-10 w-16" />
          <Skeleton className="mt-3 h-3 w-36" />
        </div>
      ))}
    </div>
  );
}