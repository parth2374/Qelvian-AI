"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import { Activity, ArrowUp } from "lucide-react";

import { AGENT_THEME } from "@/components/ai-team/agent-theme";
import DockShell from "@/components/dashboard/DockShell";
import { AGENT_KEYS, type AgentKey } from "@/convex/agentCatalog";
import { formatCost, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { ActivityEntry } from "./ActivityItem";

export type AgentFilter = "all" | AgentKey;

export const AGENT_LABEL: Record<AgentKey, string> = {
  researcher: "Analyst",
  developer: "Developer",
  tester: "Tester",
  reviewer: "Reviewer",
};

const HOUR = 3_600_000;
const BUCKETS = 12;
const LIVE_WINDOW = 2 * 60_000;

const fmtInt = (n: number) => Math.round(n).toLocaleString();
const fmtCost = (n: number) => formatCost(n);

// Number that smoothly counts to its new value whenever it changes.
function Ticking({
  value,
  format,
}: {
  value: number;
  format: (n: number) => string;
}) {
  const reduce = useReducedMotion();
  const mv = useMotionValue(reduce ? value : 0);
  const text = useTransform(mv, format);

  useEffect(() => {
    if (reduce) {
      mv.set(value);
      return;
    }
    const controls = animate(mv, value, { duration: 0.8, ease: "easeOut" });
    return () => controls.stop();
  }, [value, reduce, mv]);

  return <motion.span>{text}</motion.span>;
}

function Stat({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] tracking-wide text-neutral-500 uppercase">
        {label}
      </p>
      <p className="font-mono text-sm font-semibold text-neutral-100 tabular-nums">
        {children}
      </p>
    </div>
  );
}

// Bars rise with a spring and re-grow whenever the data or filter changes.
function Pulse({ buckets, live }: { buckets: number[]; live: boolean }) {
  const max = Math.max(1, ...buckets);

  return (
    <div
      className="flex h-9 items-end gap-0.75"
      aria-label="Events per hour, last 12 hours"
    >
      {buckets.map((count, i) => {
        const last = i === buckets.length - 1;
        const height = count === 0 ? 3 : 8 + (count / max) * 24;

        return (
          <motion.span
            key={i}
            title={`${count} event${count === 1 ? "" : "s"} · ${
              last ? "this hour" : `${BUCKETS - 1 - i}h ago`
            }`}
            initial={{ height: 0 }}
            animate={{ height }}
            whileHover={{ scaleY: 1.12 }}
            transition={{
              type: "spring",
              stiffness: 220,
              damping: 18,
              delay: i * 0.04,
            }}
            style={{ originY: 1 }}
            className={cn(
              "w-1.5 rounded-full sm:w-2",
              count === 0
                ? "bg-white/10"
                : last
                  ? cn("bg-sky-400", live && "animate-pulse")
                  : "bg-sky-400/50"
            )}
          />
        );
      })}
    </div>
  );
}

function LiveBadge({ live }: { live: boolean }) {
  return (
    <span className={cn("flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide uppercase", live ? "bg-emerald-500/15 text-emerald-300" : "bg-white/10 text-neutral-400")}>
      <span className="relative flex size-1.5">
        {live && <span className="absolute inline-flex size-full animate-ping rounded-full bg-emerald-400 opacity-75" />}
        <span className={cn("relative inline-flex size-1.5 rounded-full", live ? "bg-emerald-400" : "bg-neutral-500")} />
      </span>
      {live ? "Live" : "Idle"}
    </span>
  );
}

export default function ActivityDock({
  items,
  filter,
  onFilter,
  now,
}: {
  items: ActivityEntry[]; // everything loaded, unfiltered
  filter: AgentFilter;
  onFilter: (next: AgentFilter) => void;
  now: number;
}) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 320);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const chips = useMemo(
    () => [
      { key: "all" as AgentFilter, label: "All", count: items.length },
      ...AGENT_KEYS.map((key) => ({
        key: key as AgentFilter,
        label: AGENT_LABEL[key],
        count: items.filter((item) => item.agentKey === key).length,
      })),
    ],
    [items]
  );

  const stats = useMemo(() => {
    const scoped =
      filter === "all" ? items : items.filter((i) => i.agentKey === filter);
    const buckets = Array<number>(BUCKETS).fill(0);
    let lastHour = 0;
    let day = 0;
    let spend = 0;

    for (const entry of scoped) {
      const age = Math.max(0, now - entry.createdAt);
      if (age < HOUR) lastHour++;
      if (age < 24 * HOUR) {
        day++;
        spend += entry.costCents ?? 0;
      }
      if (age < BUCKETS * HOUR) {
        buckets[BUCKETS - 1 - Math.floor(age / HOUR)]++;
      }
    }

    return { buckets, lastHour, day, spend, latest: scoped[0] ?? null };
  }, [items, filter, now]);

  const { latest } = stats;
  const live = latest !== null && now - latest.createdAt < LIVE_WINDOW;
  const LatestIcon = latest ? AGENT_THEME[latest.agentKey].icon : null;

  return (
    <DockShell
      running={live}
      accent="via-sky-400"
      maxWidth={640}
      title="Activity"
      storageKey="dock-activity-minimized"
      icon={<Activity className="size-3.5 text-sky-400" />}
      badge={<LiveBadge live={live} />}
    >
      <div className="mb-3 flex items-center gap-2">
        <div className="relative h-6 min-w-0 flex-1 overflow-hidden">
          <AnimatePresence initial={false}>
            <motion.div
              key={latest?._id ?? "none"}
              initial={{ y: 22, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -22, opacity: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 28 }}
              className="absolute inset-0 flex items-center gap-2 text-sm"
            >
              {latest && LatestIcon ? (
                <>
                  <span
                    className={cn(
                      "flex size-5 shrink-0 items-center justify-center rounded-md text-white",
                      AGENT_THEME[latest.agentKey].tile
                    )}
                  >
                    <LatestIcon className="size-3" />
                  </span>
                  <span className="truncate font-medium text-neutral-100">
                    {latest.title.startsWith(latest.agentName)
                      ? latest.title
                      : `${latest.agentName} · ${latest.title}`}
                  </span>
                  <span className="hidden shrink-0 text-xs text-neutral-500 sm:inline">
                    {timeAgo(latest.createdAt, now)}
                  </span>
                </>
              ) : (
                <span className="truncate text-neutral-400">
                  Waiting for your AI team…
                </span>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {scrolled && (
            <motion.button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              initial={{ scale: 0.6, opacity: 0, y: 8 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.6, opacity: 0, y: 8 }}
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.92 }}
              className="flex shrink-0 items-center gap-1 rounded-full bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-300"
            >
              <motion.span
                animate={{ y: [0, -2, 0] }}
                transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }}
              >
                <ArrowUp className="size-3" />
              </motion.span>
              Latest
            </motion.button>
          )}
        </AnimatePresence>
      </div>

      {/* Row 2: agent filter chips (they filter the list above) */}
      <div
        role="tablist"
        aria-label="Filter activity by agent"
        className="-mx-1 mb-3 flex gap-1 overflow-x-auto px-1 scrollbar-none [&::-webkit-scrollbar]:hidden"
      >
        {chips.map((chip) => {
          const active = filter === chip.key;
          const theme = chip.key === "all" ? null : AGENT_THEME[chip.key];
          const Icon = theme?.icon;

          return (
            <button
              key={chip.key}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onFilter(chip.key)}
              className="relative flex shrink-0 items-center rounded-lg px-2.5 py-1.5 text-xs font-medium"
            >
              {active && (
                <motion.span
                  layoutId="activity-dock-pill"
                  className="absolute inset-0 rounded-lg bg-white/10"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              )}
              <span
                className={cn(
                  "relative z-10 flex items-center gap-1.5 transition-colors",
                  active
                    ? "text-neutral-50"
                    : "text-neutral-400 hover:text-neutral-200"
                )}
              >
                {Icon && theme && (
                  <span
                    className={cn(
                      "flex size-4 items-center justify-center rounded-md text-white",
                      theme.tile
                    )}
                  >
                    <Icon className="size-2.5" />
                  </span>
                )}
                {chip.label}
                <span className="rounded-full bg-white/10 px-1.5 text-[10px] tabular-nums">
                  {chip.count}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Row 3: counters + 12h pulse */}
      <div className="flex items-end justify-between gap-4">
        <div className="flex gap-5 sm:gap-8">
          <Stat label="Last hour">
            <Ticking value={stats.lastHour} format={fmtInt} />
          </Stat>
          <Stat label="24h events">
            <Ticking value={stats.day} format={fmtInt} />
          </Stat>
          <Stat label="24h spend">
            <Ticking value={stats.spend} format={fmtCost} />
          </Stat>
        </div>

        <div className="flex flex-col items-end gap-1">
          <Pulse buckets={stats.buckets} live={live} />
          <span className="text-[9px] text-neutral-500">12h ago → now</span>
        </div>
      </div>
    </DockShell>
  );
}