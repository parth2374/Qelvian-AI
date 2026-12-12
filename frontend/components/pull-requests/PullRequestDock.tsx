"use client";

import { useState } from "react";
import { AnimatePresence, motion, useReducedMotion, type PanInfo } from "framer-motion";
import { ChevronDown, ChevronLeft, ChevronRight, Coffee, FileCode2, GitBranch, GitMerge, GitPullRequest, TriangleAlert } from "lucide-react";
import { Caveat, Playfair_Display } from "next/font/google";

import { AGENT_THEME } from "@/components/ai-team/agent-theme";
import { useSidebar } from "@/components/ui/sidebar";
import { useNow } from "@/hooks/use-now";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AGENT_ORDER, type PullRequestItem } from "./pr-shared";
import { CountUp } from "./PrMotion";

const STORAGE_KEY = "dock-pull-requests-minimized";
const VISIBLE_NODES = 5;
const SPRING = { type: "spring", stiffness: 380, damping: 30 } as const;
const STRIPES = "linear-gradient(45deg, rgba(255,255,255,0.28) 25%, transparent 25%, transparent 50%, rgba(255,255,255,0.28) 50%, rgba(255,255,255,0.28) 75%, transparent 75%)";
const SLIDE = { enter: (direction: number) => ({ x: direction * 70, opacity: 0 }), center: { x: 0, opacity: 1 }, exit: (direction: number) => ({ x: direction * -70, opacity: 0 }) };
const ICON_BUTTON = "flex size-8 shrink-0 items-center justify-center rounded-full text-neutral-400 transition-colors hover:bg-white/10 hover:text-white disabled:pointer-events-none disabled:opacity-30";
const handwriting = Caveat({ subsets: ["latin"], weight: "700" });
const serif = Playfair_Display({ subsets: ["latin"], weight: "400", style: "italic" });

// The dock only renders after data loads in the browser, so storage can be read right away.
function readMinimized() {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

// The dashed line that keeps flowing towards the main branch.
function FlowLine({ reduce }: { reduce: boolean }) {
  return (
    <>
      <svg aria-hidden className="absolute inset-x-0 top-1/2 h-0.5 w-full -translate-y-1/2 overflow-visible">
        <motion.line x1="0" y1="1" x2="100%" y2="1" strokeWidth="2" strokeDasharray="6 8" strokeLinecap="round" className="stroke-white/20" animate={reduce ? undefined : { strokeDashoffset: [0, -28] }} transition={{ duration: 0.9, repeat: Infinity, ease: "linear" }} />
      </svg>
      {!reduce && [0, 1].map((dot) => <motion.span key={dot} aria-hidden className="absolute top-1/2 -mt-1 size-2 rounded-full bg-emerald-300" initial={{ left: "0%", opacity: 0 }} animate={{ left: ["0%", "100%"], opacity: [0, 1, 1, 0], scale: [0.6, 1, 1, 0.4] }} transition={{ duration: 3, delay: dot * 1.5, repeat: Infinity, ease: "easeInOut" }} />)}
    </>
  );
}

function MainBranch({ name, merged, reduce }: { name: string; merged: number; reduce: boolean }) {
  return (
    <div className="flex shrink-0 flex-col items-center gap-1" title={`${merged} merged into ${name}`}>
      <span className="relative flex size-11 items-center justify-center">
        {!reduce && [0, 1].map((ring) => <motion.span key={ring} aria-hidden className="absolute inset-0 rounded-2xl border border-violet-400" animate={{ scale: [1, 1.55], opacity: [0.7, 0] }} transition={{ duration: 2.4, delay: ring * 1.2, repeat: Infinity, ease: "easeOut" }} />)}
        <motion.span key={merged} initial={{ rotate: -180, scale: 0.4 }} animate={{ rotate: 0, scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 14 }} className="relative flex size-11 items-center justify-center rounded-2xl bg-violet-600 text-white">
          <GitMerge className="size-5" />
        </motion.span>
      </span>
      <span className="max-w-16 truncate font-mono text-[10px] text-violet-300">{name}</span>
    </div>
  );
}

function TrackNode({ pr, active, reduce, onSelect }: { pr: PullRequestItem; active: boolean; reduce: boolean; onSelect: (id: string) => void }) {
  const shake = pr.hasConflicts && !reduce;

  return (
    <motion.li layout initial={{ scale: 0, y: -24 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0, x: 80, opacity: 0 }} transition={SPRING} className="flex flex-col items-center">
      <motion.button type="button" onClick={() => onSelect(pr._id)} aria-label={`Show pull request ${pr.number}${pr.hasConflicts ? ", has conflicts" : ""}`} aria-pressed={active} whileHover={{ y: -5, scale: 1.08 }} whileTap={{ scale: 0.85 }} className="relative flex size-11 items-center justify-center rounded-full">
        {active && !reduce && <motion.span aria-hidden className="absolute -inset-0.5 rounded-full border-2 border-dashed border-white/60" animate={{ rotate: 360 }} transition={{ duration: 8, repeat: Infinity, ease: "linear" }} />}
        <motion.span animate={shake ? { x: [0, -3, 3, -2, 2, 0] } : { x: 0 }} transition={shake ? { duration: 0.6, repeat: Infinity, repeatDelay: 1.4 } : SPRING} className={cn("relative flex items-center justify-center rounded-full border-2 bg-neutral-950 font-mono text-[10px] font-semibold tabular-nums transition-[width,height,border-color] duration-300", active ? "size-9" : "size-8", pr.hasConflicts ? "border-amber-400 text-amber-300" : "border-emerald-400 text-emerald-300")}>
          {pr.number}
        </motion.span>
      </motion.button>
      <span className="flex h-1.5 items-center">{active && <motion.span layoutId="pr-dock-marker" aria-hidden className="h-1 w-5 rounded-full bg-white" transition={SPRING} />}</span>
    </motion.li>
  );
}

function PrDetails({ pr, now, reduce }: { pr: PullRequestItem; now: number; reduce: boolean }) {
  const theme = AGENT_THEME[pr.openedBy];
  const Icon = theme.icon;
  const changed = pr.additions + pr.deletions;
  const addShare = changed > 0 ? (pr.additions / changed) * 100 : 50;
  const stripeMotion = reduce ? undefined : { backgroundPositionX: ["0px", "12px"] };

  return (
    <>
      <div className="flex items-start gap-3">
        <span className="relative flex size-11 shrink-0 items-center justify-center">
          <motion.span animate={reduce ? undefined : { y: [0, -4, 0], rotate: [0, -6, 6, 0] }} transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }} className={cn("flex size-10 items-center justify-center rounded-xl text-white", theme.tile)} title={`Opened by ${pr.openedBy}`}>
            <Icon className="size-5" />
          </motion.span>
          {!reduce && (
            <motion.span aria-hidden className="absolute -inset-1" animate={{ rotate: 360 }} transition={{ duration: 4, repeat: Infinity, ease: "linear" }}>
              <span className="absolute top-0 left-1/2 size-1.5 -translate-x-1/2 rounded-full bg-white" />
            </motion.span>
          )}
        </span>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-neutral-100 sm:text-base">
            {pr.title}
            <span className="ml-1.5 font-normal text-neutral-500">#{pr.number}</span>
          </p>
          <div className="mt-1 flex min-w-0 items-center gap-1.5 font-mono text-[11px] text-neutral-400">
            <GitBranch className="size-3 shrink-0" />
            <span className="min-w-0 truncate">{pr.branch ?? "feature branch"}</span>
            <span aria-hidden className="flex shrink-0 text-emerald-400">
              {[0, 1, 2].map((arrow) => <motion.span key={arrow} animate={reduce ? undefined : { opacity: [0.15, 1, 0.15], x: [-2, 2, -2] }} transition={{ duration: 1.2, delay: arrow * 0.2, repeat: Infinity }} className="-mx-0.5"><ChevronRight className="size-3" /></motion.span>)}
            </span>
            <span className="shrink-0 text-violet-300">{pr.baseBranch}</span>
          </div>
        </div>

        <span className="hidden shrink-0 text-[11px] text-neutral-500 sm:block">{timeAgo(pr.createdAt, now)}</span>
      </div>

      <div className="mt-3 flex items-center gap-2 font-mono text-[11px] tabular-nums">
        <CountUp value={pr.additions} prefix="+" className="text-emerald-400" />
        <div className="flex h-2 min-w-0 flex-1 gap-0.5 overflow-hidden rounded-full bg-white/5">
          <motion.span className="h-full rounded-full bg-emerald-500" initial={{ width: "0%" }} animate={{ width: `${addShare}%`, ...stripeMotion }} transition={{ width: SPRING, backgroundPositionX: { duration: 0.7, repeat: Infinity, ease: "linear" } }} style={{ backgroundImage: STRIPES, backgroundSize: "12px 12px" }} />
          <motion.span className="h-full flex-1 rounded-full bg-red-500" animate={stripeMotion} transition={{ duration: 0.7, repeat: Infinity, ease: "linear" }} style={{ backgroundImage: STRIPES, backgroundSize: "12px 12px" }} />
        </div>
        <CountUp value={pr.deletions} prefix="−" className="text-red-400" />
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <ul aria-label="Agents that worked on this pull request" className="flex items-center gap-1.5">
          {AGENT_ORDER.map((key, index) => {
            const done = pr.agentsCompleted.includes(key);
            const AgentIcon = AGENT_THEME[key].icon;

            return (
              <motion.li key={key} title={`${key}${done ? " finished" : " did not run"}`} animate={done && !reduce ? { y: [0, -6, 0] } : { y: 0 }} transition={{ duration: 0.5, delay: index * 0.18, repeat: done && !reduce ? Infinity : 0, repeatDelay: 1.8 }} className={cn("flex size-6 items-center justify-center rounded-lg", done ? `${AGENT_THEME[key].tile} text-white` : "border border-dashed border-white/15 text-neutral-600")}>
                <AgentIcon className="size-3" />
              </motion.li>
            );
          })}
        </ul>

        <div className="flex items-center gap-3 text-[11px] text-neutral-400">
          <span className="flex items-center gap-1">
            <FileCode2 className="size-3.5" />
            {pr.filesChanged} {pr.filesChanged === 1 ? "file" : "files"}
          </span>
          <span className={cn("flex items-center gap-1", pr.hasConflicts ? "text-amber-400" : "text-emerald-400")}>
            {pr.hasConflicts ? <TriangleAlert className="size-3.5" /> : <GitPullRequest className="size-3.5" />}
            {pr.hasConflicts ? "Has conflicts" : "Ready for review"}
          </span>
        </div>
      </div>
    </>
  );
}

function EmptyQueue({ reduce }: { reduce: boolean }) {
  return (
    <div className="flex flex-col items-center px-2 py-3 text-center">
      <span className="relative mb-1 flex h-12 w-12 items-end justify-center">
        {!reduce && [0, 1, 2].map((steam) => <motion.span key={steam} aria-hidden style={{ left: 16 + steam * 6 }} className="absolute top-3 h-3 w-0.5 rounded-full bg-neutral-400" animate={{ y: [4, -12], x: [0, 3, -3, 0], opacity: [0, 0.8, 0] }} transition={{ duration: 1.8, delay: steam * 0.4, repeat: Infinity, ease: "easeOut" }} />)}
        <motion.span animate={reduce ? undefined : { rotate: [0, -8, 8, 0] }} transition={{ duration: 2.4, repeat: Infinity, repeatDelay: 1 }} className="text-amber-300">
          <Coffee className="size-7" />
        </motion.span>
      </span>

      <motion.p initial={reduce ? false : { clipPath: "inset(-20% 100% -20% 0)" }} animate={{ clipPath: "inset(-20% 0% -20% 0)" }} transition={{ duration: 1.4, ease: "easeInOut" }} className={cn(handwriting.className, "bg-linear-to-r from-emerald-300 via-sky-300 to-violet-300 bg-clip-text px-2 text-2xl leading-tight text-transparent sm:text-3xl")}>
        All caught up, nothing to review!
      </motion.p>

      <svg aria-hidden viewBox="0 0 200 12" className="h-3 w-40 text-violet-400 sm:w-52">
        <motion.path d="M3 8 Q 28 1 53 7 T 103 7 T 153 6 T 197 5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" initial={reduce ? false : { pathLength: 0 }} animate={reduce ? { pathLength: 1 } : { pathLength: [0, 1, 1, 0] }} transition={{ duration: 4, times: [0, 0.4, 0.85, 1], repeat: reduce ? 0 : Infinity, ease: "easeInOut" }} />
      </svg>

      <motion.p initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.8, duration: 0.5 }} className={cn(serif.className, "mt-1 max-w-sm text-xs leading-relaxed text-neutral-400 italic sm:text-sm")}>
        New pull requests from your AI team will appear here.
      </motion.p>
    </div>
  );
}

export default function PullRequestDock({
  items,
  counts,
  selectedId,
  onSelect,
}: {
  items: PullRequestItem[];
  counts: { open: number; merged: number; closed: number };
  selectedId: string | null;
  onSelect: (id: string) => void;
}) {
  const { state, isMobile } = useSidebar();
  const reduce = useReducedMotion() ?? false;
  const now = useNow();
  const [minimized, setMinimized] = useState(readMinimized);
  const [direction, setDirection] = useState(1);

  const left = isMobile ? "0px" : state === "collapsed" ? "var(--sidebar-width-icon)" : "var(--sidebar-width)";
  const open = items.filter((item) => item.status === "open");
  const selected = open.find((item) => item._id === selectedId) ?? open[0] ?? null;
  const index = selected ? open.indexOf(selected) : 0;
  const start = Math.max(0, Math.min(index - 2, open.length - VISIBLE_NODES));
  const nodes = open.slice(start, start + VISIBLE_NODES);
  const hidden = open.length - nodes.length;
  const conflicts = open.filter((item) => item.hasConflicts).length;
  const stats = [
    { label: "Open", value: counts.open, color: "text-emerald-400", bar: "bg-emerald-400" },
    { label: "Merged", value: counts.merged, color: "text-violet-400", bar: "bg-violet-400" },
    { label: "Closed", value: counts.closed, color: "text-red-400", bar: "bg-red-400" },
  ];
  const total = Math.max(1, counts.open + counts.merged + counts.closed);

  function toggle(next: boolean) {
    setMinimized(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, next ? "1" : "0");
    } catch {}
  }

  function pick(id: string) {
    setDirection(open.findIndex((item) => item._id === id) >= index ? 1 : -1);
    onSelect(id);
  }

  function step(amount: number) {
    if (open.length < 2) return;
    setDirection(amount);
    onSelect(open[(index + amount + open.length) % open.length]._id);
  }

  function handleDragEnd(_: unknown, info: PanInfo) {
    if (info.offset.x < -60) step(1);
    if (info.offset.x > 60) step(-1);
  }

  return (
    <div style={{ left }} className="pointer-events-none fixed right-0 bottom-0 z-30 flex justify-center px-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] transition-[left] duration-300 ease-out sm:px-4">
      <AnimatePresence mode="wait" initial={false}>
        {minimized ? (
          <motion.button key="pill" type="button" onClick={() => toggle(false)} aria-label="Show review queue" initial={{ y: 40, opacity: 0, scale: 0.8 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 40, opacity: 0, scale: 0.8 }} transition={SPRING} whileHover={{ y: -3 }} whileTap={{ scale: 0.92 }} className="pointer-events-auto flex h-12 items-center gap-2.5 rounded-full border border-white/10 bg-neutral-950/95 pr-4 pl-2 text-sm font-medium text-neutral-200 shadow-xl shadow-black/50 backdrop-blur-xl">
            <span className="relative flex size-8 items-center justify-center">
              <motion.span aria-hidden className="absolute inset-0 rounded-full border-2 border-dashed border-emerald-400/70" animate={reduce ? undefined : { rotate: 360 }} transition={{ duration: 6, repeat: Infinity, ease: "linear" }} />
              <GitPullRequest className="size-4 text-emerald-400" />
            </span>
            {open.length} open
            {conflicts > 0 && <TriangleAlert className="size-3.5 text-amber-400" />}
            <span aria-hidden className="flex items-end gap-0.5">
              {[0, 1, 2].map((dot) => <motion.span key={dot} className="size-1.5 rounded-full bg-neutral-500" animate={reduce ? undefined : { y: [0, -5, 0] }} transition={{ duration: 0.7, delay: dot * 0.15, repeat: Infinity, repeatDelay: 0.8 }} />)}
            </span>
          </motion.button>
        ) : (
          <motion.section key="dock" aria-label="Review queue" initial={{ y: 120, opacity: 0, scale: 0.94 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 120, opacity: 0, scale: 0.94 }} transition={SPRING} className="pointer-events-auto w-full max-w-2xl overflow-hidden rounded-3xl border border-white/10 bg-neutral-950/95 shadow-2xl shadow-black/70 backdrop-blur-xl">
            <div className="flex items-center justify-between gap-2 px-4 pt-3">
              <p className="min-w-0 truncate text-sm font-semibold text-neutral-100">
                Review queue
                {selected && <span className="ml-2 text-xs font-normal tabular-nums text-neutral-500">{index + 1} of {open.length}</span>}
              </p>
              <div className="flex items-center gap-0.5">
                <motion.button type="button" onClick={() => step(-1)} disabled={open.length < 2} aria-label="Previous pull request" whileHover={{ x: -2 }} whileTap={{ scale: 0.8 }} className={ICON_BUTTON}>
                  <ChevronLeft className="size-4" />
                </motion.button>
                <motion.button type="button" onClick={() => step(1)} disabled={open.length < 2} aria-label="Next pull request" whileHover={{ x: 2 }} whileTap={{ scale: 0.8 }} className={ICON_BUTTON}>
                  <ChevronRight className="size-4" />
                </motion.button>
                <motion.button type="button" onClick={() => toggle(true)} aria-label="Minimize review queue" whileHover={{ y: 2 }} whileTap={{ scale: 0.8 }} className={ICON_BUTTON}>
                  <ChevronDown className="size-4" />
                </motion.button>
              </div>
            </div>

            <div className="flex items-center gap-2 px-4 pt-2 [@media(max-height:600px)]:hidden">
              <div className="relative flex h-16 min-w-0 flex-1 items-center">
                <FlowLine reduce={reduce} />
                <ul className="relative flex w-full items-center justify-around">
                  <AnimatePresence mode="popLayout">
                    {nodes.map((item) => <TrackNode key={item._id} pr={item} active={item._id === selected?._id} reduce={reduce} onSelect={pick} />)}
                  </AnimatePresence>
                </ul>
              </div>
              {hidden > 0 && <span className="shrink-0 rounded-full bg-white/10 px-1.5 py-0.5 text-[10px] tabular-nums text-neutral-300">+{hidden}</span>}
              <MainBranch name={selected?.baseBranch ?? "main"} merged={counts.merged} reduce={reduce} />
            </div>

            <div className="mx-2 mt-2 mb-2 overflow-hidden rounded-2xl border border-white/8 bg-white/3 sm:mb-0 [@media(max-height:600px)]:mb-2">
              <AnimatePresence mode="wait" initial={false} custom={direction}>
                <motion.div key={selected?._id ?? "empty"} custom={direction} variants={SLIDE} initial="enter" animate="center" exit="exit" transition={{ duration: 0.2 }} drag={open.length > 1 ? "x" : false} dragConstraints={{ left: 0, right: 0 }} dragElastic={0.35} onDragEnd={handleDragEnd} className={cn("touch-pan-y p-3", open.length > 1 && "cursor-grab active:cursor-grabbing")}>
                  {selected ? (
                    <PrDetails pr={selected} now={now} reduce={reduce} />
                  ) : (
                    <EmptyQueue reduce={reduce} />
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            <dl className="hidden grid-cols-3 gap-3 px-4 py-3 sm:grid [@media(max-height:600px)]:hidden">
              {stats.map((stat, order) => (
                <div key={stat.label} className="min-w-0">
                  <div className="flex items-baseline justify-between gap-1">
                    <dt className="truncate text-[11px] text-neutral-500">{stat.label}</dt>
                    <dd className={cn("text-sm font-semibold tabular-nums", stat.color)}>
                      <CountUp value={stat.value} />
                    </dd>
                  </div>
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-white/8">
                    <motion.div className={cn("h-full rounded-full", stat.bar)} initial={{ width: "0%" }} animate={{ width: `${(stat.value / total) * 100}%` }} transition={{ type: "spring", stiffness: 120, damping: 18, delay: 0.2 + order * 0.1 }} />
                  </div>
                </div>
              ))}
            </dl>
          </motion.section>
        )}
      </AnimatePresence>
    </div>
  );
}