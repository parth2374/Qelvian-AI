"use client";

import { Fragment, useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight } from "lucide-react";

import { AGENT_THEME } from "@/components/ai-team/agent-theme";
import { AGENT_KEYS } from "@/convex/agentCatalog";
import { cn } from "@/lib/utils";

type Tab = "open" | "merged" | "closed" | "all";

const LABEL = {
  researcher: "Analyst",
  developer: "Developer",
  tester: "Tester",
  reviewer: "Reviewer",
} as const;

const CAPTION = {
  researcher: "Analyst is ready to scope the next task",
  developer: "Developer is ready to write the code",
  tester: "Tester is ready to verify the changes",
  reviewer: "Reviewer is ready to approve the work",
} as const;

const COPY: Record<Tab, { title: string; body: string }> = {
  open: {
    title: "Review queue is clear",
    body: "When your AI team finishes a task, its pull request lands here, ready for you to review and merge.",
  },
  merged: {
    title: "Nothing merged yet",
    body: "Pull requests you merge will be collected here.",
  },
  closed: {
    title: "No closed pull requests",
    body: "Pull requests that are closed without merging will show up here.",
  },
  all: {
    title: "No pull requests yet",
    body: "Run a task from the Board and your AI team will open the first one.",
  },
};

/* -------------------------------------------------------------------------- */
/*  Geometry                                                                  */
/* -------------------------------------------------------------------------- */

type Pt = [number, number];

function line(a: Pt, b: Pt, n: number): Pt[] {
  return Array.from(
    { length: n },
    (_, i) =>
      [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n] as Pt
  );
}

function curve(p0: Pt, p1: Pt, p2: Pt, p3: Pt, n: number): Pt[] {
  return Array.from({ length: n }, (_, i) => {
    const t = i / n;
    const u = 1 - t;
    const f = (k: 0 | 1) =>
      u * u * u * p0[k] +
      3 * u * u * t * p1[k] +
      3 * u * t * t * p2[k] +
      t * t * t * p3[k];
    return [f(0), f(1)] as Pt;
  });
}

const ROUTE: Pt[] = [
  ...line([20, 120], [90, 120], 14),
  ...curve([90, 120], [120, 120], [120, 48], [160, 48], 16),
  ...line([160, 48], [320, 48], 24),
  ...curve([320, 48], [360, 48], [360, 120], [390, 120], 16),
  ...line([390, 120], [460, 120], 14),
  [460, 120],
];

const LAST = ROUTE.length - 1;
const TIMES = ROUTE.map((_, i) => i / LAST);
const LOOP = 6.5; // seconds
const PAUSE = 1;
const START = 1.5; // seconds before the first run

const fracAt = (x: number, y: number) =>
  Math.max(
    0,
    ROUTE.findIndex((p) => p[0] >= x && Math.abs(p[1] - y) < 1.5)
  ) / LAST;

const COMMITS = [200, 250, 290].map((x) => ({ x, f: fracAt(x, 48) }));
const MERGE_F = fracAt(390, 120);

const MAIN_D = "M20 120H460";
const BRANCH_D = "M90 120C120 120 120 48 160 48H320C360 48 360 120 390 120";

const loop = (times: number[]) => ({
  duration: LOOP,
  times,
  ease: "linear" as const,
  repeat: Infinity,
  repeatDelay: PAUSE,
  delay: START,
});

const center = { transformBox: "fill-box" as const, transformOrigin: "center" };

/* -------------------------------------------------------------------------- */
/*  Git scene                                                                 */
/* -------------------------------------------------------------------------- */

function GitScene() {
  const reduce = useReducedMotion();

  return (
    <svg
      viewBox="0 0 480 170"
      className="mx-auto w-full max-w-130"
      role="img"
      aria-label="A pull request travelling from a feature branch into main"
    >
      {/* lines draw themselves */}
      <motion.path
        d={MAIN_D}
        stroke="rgb(255 255 255 / 0.15)"
        strokeWidth={3}
        strokeLinecap="round"
        fill="none"
        initial={{ pathLength: reduce ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1, ease: "easeOut" }}
      />
      <motion.path
        d={BRANCH_D}
        stroke="rgb(52 211 153 / 0.6)"
        strokeWidth={3}
        strokeLinecap="round"
        fill="none"
        initial={{ pathLength: reduce ? 1 : 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.2, ease: "easeInOut", delay: 0.4 }}
      />

      {/* labels fade in after the lines */}
      <motion.g
        fontSize={11}
        fill="rgb(163 163 163)"
        initial={{ opacity: reduce ? 1 : 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 1.2, duration: 0.5 }}
      >
        <text x={20} y={146}>
          main
        </text>
        <text x={240} y={30} textAnchor="middle">
          feat/next-task
        </text>
        <text x={390} y={146} textAnchor="middle" fill="rgb(167 139 250)">
          merged
        </text>
      </motion.g>

      {/* start and merge nodes */}
      <motion.circle
        cx={90}
        cy={120}
        r={5}
        fill="#10b981"
        style={center}
        initial={{ scale: reduce ? 1 : 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 15, delay: 0.8 }}
      />
      <motion.circle
        cx={390}
        cy={120}
        r={5}
        fill="#8b5cf6"
        style={center}
        initial={{ scale: reduce ? 1 : 0 }}
        animate={{ scale: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 15, delay: 1.5 }}
      />

      {/* commit nodes: pop in once, then pulse as the packet passes */}
      {COMMITS.map((c, i) => (
        <motion.g
          key={c.x}
          style={center}
          initial={{ scale: reduce ? 1 : 0 }}
          animate={{ scale: 1 }}
          transition={{
            type: "spring",
            stiffness: 400,
            damping: 15,
            delay: 1 + i * 0.15,
          }}
        >
          <motion.circle
            cx={c.x}
            cy={48}
            r={5}
            fill="#0a0a0a"
            stroke="#34d399"
            strokeWidth={2}
            style={center}
            animate={reduce ? undefined : { scale: [1, 1, 1.7, 1, 1] }}
            transition={
              reduce ? undefined : loop([0, c.f - 0.02, c.f, c.f + 0.06, 1])
            }
          />
        </motion.g>
      ))}

      {!reduce && (
        <>
          {/* merge ripple, two rings */}
          {[0, 0.05].map((lag, i) => (
            <motion.circle
              key={i}
              cx={390}
              cy={120}
              r={9}
              fill="none"
              stroke="#a78bfa"
              strokeWidth={2}
              style={center}
              initial={{ scale: 0, opacity: 0 }}
              animate={{
                scale: [0, 0, 2.8, 2.8],
                opacity: [0, 0.9, 0, 0],
              }}
              transition={loop([0, MERGE_F + lag, MERGE_F + lag + 0.14, 1])}
            />
          ))}

          {/* check badge pops above the merge node */}
          <motion.g
            style={center}
            initial={{ scale: 0, opacity: 0 }}
            animate={{
              scale: [0, 0, 1.15, 1, 1, 0],
              opacity: [0, 0, 1, 1, 1, 0],
            }}
            transition={loop([0, MERGE_F, MERGE_F + 0.05, MERGE_F + 0.09, 0.97, 1])}
          >
            <circle cx={390} cy={92} r={10} fill="#8b5cf6" />
            <path
              d="M385 92l3.4 3.4L395 88.5"
              stroke="white"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              fill="none"
            />
          </motion.g>

          {/* trail + the pull request packet */}
          {[3, 2, 1, 0].map((k) => {
            const shifted = ROUTE.map((_, i) => ROUTE[Math.max(0, i - k * 3)]);
            const isHead = k === 0;
            const peak = isHead ? 1 : 0.5 - k * 0.12;

            return (
              <motion.g
                key={k}
                initial={{ x: 20, y: 120, opacity: 0 }}
                animate={{
                  x: shifted.map((p) => p[0]),
                  y: shifted.map((p) => p[1]),
                  opacity: [0, peak, peak, 0],
                }}
                transition={{
                  x: loop(TIMES),
                  y: loop(TIMES),
                  opacity: loop([0, 0.04, 0.95, 1]),
                }}
              >
                {isHead ? (
                  <>
                    <circle r={12} fill="#10b981" />
                    <g
                      stroke="#022c22"
                      strokeWidth={1.6}
                      strokeLinecap="round"
                      fill="none"
                    >
                      <circle cx={-3.5} cy={-4} r={1.6} />
                      <circle cx={-3.5} cy={4} r={1.6} />
                      <circle cx={4} cy={4} r={1.6} />
                      <path d="M-3.5 -2.4V2.4" />
                      <path d="M4 2.4V-1.5C4 -3 3 -4 1.5 -4H-0.5" />
                    </g>
                  </>
                ) : (
                  <circle r={5 - k} fill="#34d399" />
                )}
              </motion.g>
            );
          })}
        </>
      )}
    </svg>
  );
}

/* -------------------------------------------------------------------------- */
/*  Status chip                                                               */
/* -------------------------------------------------------------------------- */

function StatusChip() {
  const reduce = useReducedMotion();

  return (
    <div className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3 py-1 text-xs text-neutral-300">
      <span className="relative flex size-2">
        {!reduce && (
          <motion.span
            aria-hidden
            className="absolute inset-0 rounded-full bg-emerald-400"
            animate={{ scale: [1, 2.4], opacity: [0.6, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }}
          />
        )}
        <span className="relative size-2 rounded-full bg-emerald-400" />
      </span>
      Waiting for the next task
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Agent relay                                                               */
/* -------------------------------------------------------------------------- */

function useCycle(length: number, ms: number, paused: boolean) {
  const [index, setIndex] = useState(0);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const onChange = () => setHidden(document.hidden);
    onChange();
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);

  useEffect(() => {
    if (paused || hidden) return;
    const id = setInterval(() => setIndex((v) => (v + 1) % length), ms);
    return () => clearInterval(id);
  }, [length, ms, paused, hidden]);

  return index;
}

function AgentRelay({
  active,
  compact = false,
}: {
  active: number;
  compact?: boolean;
}) {
  const reduce = useReducedMotion();

  return (
    <ol
      className="flex items-start justify-center"
      aria-label="AI team workflow"
    >
      {AGENT_KEYS.map((key, i) => {
        const theme = AGENT_THEME[key];
        const Icon = theme.icon;
        const on = i === active;
        const done = i < active;

        return (
          <Fragment key={key}>
            <li
              aria-current={on ? "step" : undefined}
              className={cn(
                "flex shrink-0 flex-col items-center gap-2",
                compact ? "w-8" : "w-16 sm:w-20"
              )}
            >
              <div className="relative">
                {on && !reduce && (
                  <motion.span
                    aria-hidden
                    className={cn("absolute inset-0 rounded-xl", theme.bar)}
                    initial={{ scale: 1, opacity: 0.4 }}
                    animate={{ scale: 1.7, opacity: 0 }}
                    transition={{
                      duration: 1.4,
                      repeat: Infinity,
                      ease: "easeOut",
                    }}
                  />
                )}
                <motion.div
                  animate={{
                    y: on && !reduce ? -4 : 0,
                    scale: on ? 1.08 : 1,
                    opacity: on ? 1 : done ? 0.75 : 0.45,
                  }}
                  transition={{ type: "spring", stiffness: 300, damping: 20 }}
                  className={cn(
                    "relative flex items-center justify-center rounded-xl text-white",
                    on && "shadow-lg",
                    theme.tile,
                    compact ? "size-7" : "size-10 sm:size-12 sm:rounded-2xl"
                  )}
                >
                  <Icon className={compact ? "size-3.5" : "size-5 sm:size-6"} />
                </motion.div>
              </div>

              {compact ? (
                <span className="sr-only">{LABEL[key]}</span>
              ) : (
                <span
                  className={cn(
                    "text-[11px] font-medium transition-colors sm:text-xs",
                    on ? "text-neutral-50" : "text-neutral-500"
                  )}
                >
                  {LABEL[key]}
                </span>
              )}
            </li>

            {i < AGENT_KEYS.length - 1 && (
              <li
                aria-hidden
                className={cn(
                  "relative h-0.75 min-w-4 flex-1 overflow-hidden rounded-full bg-white/10",
                  compact ? "mt-3.5" : "mt-5 sm:mt-6"
                )}
              >
                <motion.div
                  className="absolute inset-y-0 left-0 bg-linear-to-r from-emerald-400 to-sky-400"
                  initial={false}
                  animate={{ width: active > i ? "100%" : "0%" }}
                  transition={{ duration: reduce ? 0 : 0.5, ease: "easeInOut" }}
                />
              </li>
            )}
          </Fragment>
        );
      })}
    </ol>
  );
}

function Caption({ active }: { active: number }) {
  const key = AGENT_KEYS[active];
  const reduce = useReducedMotion();

  return (
    <div className="relative h-5 overflow-hidden">
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={key}
          initial={{ y: reduce ? 0 : 12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: reduce ? 0 : -12, opacity: 0 }}
          transition={{ duration: 0.25 }}
          className="text-xs text-neutral-400"
        >
          {CAPTION[key]}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/*  Public components                                                         */
/* -------------------------------------------------------------------------- */

const rise = (delay: number, reduce: boolean | null) => ({
  initial: { opacity: 0, y: reduce ? 0 : 12 },
  animate: { opacity: 1, y: 0 },
  transition: { delay: reduce ? 0 : delay, duration: 0.45, ease: "easeOut" as const },
});

export function PrEmptyState({ tab }: { tab: Tab }) {
  const reduce = useReducedMotion();
  const active = useCycle(AGENT_KEYS.length, 1900, !!reduce);
  const copy = COPY[tab];

  return (
    <motion.section
      aria-labelledby="pr-empty-title"
      exit={{ opacity: 0 }}
      className="flex flex-col items-center px-4 py-12 text-center sm:py-16"
    >
      <motion.div {...rise(0, reduce)}>
        <StatusChip />
      </motion.div>

      <div className="mt-6 w-full">
        <GitScene />
      </div>

      <motion.h2
        id="pr-empty-title"
        {...rise(0.7, reduce)}
        className="mt-5 text-balance text-lg font-semibold tracking-tight text-neutral-50 sm:text-xl"
      >
        {copy.title}
      </motion.h2>
      <motion.p
        {...rise(0.85, reduce)}
        className="mt-2 max-w-md text-pretty text-sm leading-relaxed text-neutral-400"
      >
        {copy.body}
      </motion.p>

      <motion.div {...rise(1, reduce)} className="mt-8 w-full max-w-sm">
        <AgentRelay active={active} />
        <div className="mt-4" aria-live="off">
          <Caption active={active} />
        </div>
      </motion.div>

      <motion.div {...rise(1.15, reduce)} className="mt-8">
        <Link
          href="/dashboard/board"
          className={cn(
            "group inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-500 px-5",
            "text-sm font-semibold text-emerald-950",
            "transition-[background-color,transform] duration-150",
            "hover:bg-emerald-400 active:scale-[0.97]",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
          )}
        >
          Go to Board
          <ArrowRight className="size-4 transition-transform duration-150 group-hover:translate-x-0.5" />
        </Link>
      </motion.div>
    </motion.section>
  );
}

export function DockIdle() {
  const reduce = useReducedMotion();
  const active = useCycle(AGENT_KEYS.length, 1900, !!reduce);

  return (
    <div className="flex flex-col gap-3 py-1 sm:flex-row sm:items-center sm:gap-5">
      <div className="w-full max-w-52 shrink-0 sm:w-52">
        <AgentRelay active={active} compact />
      </div>

      <div className="min-w-0">
        <p className="text-sm font-semibold text-neutral-100">
          Review queue is clear
        </p>
        <Caption active={active} />
      </div>
    </div>
  );
}

export default PrEmptyState;