"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";

import { cn } from "@/lib/utils";
import type { HeaderSummary } from "./types";

const EASE = [0.22, 1, 0.36, 1] as const;
const BAR_DELAYS = [0, 0.18, 0.36, 0.54];

function titleCase(value: string) {
  return value.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

type Tone = "working" | "waiting" | "idle";

const TONES: Record<Tone, { pill: string; bar: string; dot: string }> = {
  working: {
    pill: "border-emerald-400/25 bg-emerald-400/[0.08] text-emerald-200",
    bar: "bg-emerald-300",
    dot: "bg-emerald-300",
  },
  waiting: {
    pill: "border-amber-400/30 bg-amber-400/[0.08] text-amber-200",
    bar: "bg-amber-300",
    dot: "bg-amber-300",
  },
  idle: {
    pill: "border-white/10 bg-white/[0.04] text-white/55",
    bar: "bg-white/40",
    dot: "bg-white/35",
  },
};

export default function LiveStatus({
  summary,
  className,
}: {
  summary: HeaderSummary;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const task = summary.currentTask;

  const waiting =
    task?.agentState === "awaiting_plan" ||
    task?.agentState === "awaiting_review";

  const working =
    !waiting && (summary.busyCount > 0 || summary.team.workingCount > 0);

  const tone: Tone = waiting ? "waiting" : working ? "working" : "idle";
  const styles = TONES[tone];

  let label: string;

  if (waiting && task) {
    label = `${task.key} · ${
      task.agentState === "awaiting_plan" ? "Approve plan" : "Review changes"
    }`;
  } else if (working && task) {
    label = `${task.key} · ${
      task.activeAgent ? titleCase(task.activeAgent) : "Working"
    }`;
  } else if (working) {
    label = `${summary.team.workingCount} working`;
  } else if (summary.queuedCount > 0) {
    label = `${summary.queuedCount} queued`;
  } else {
    label = "AI team idle";
  }

  const href = task ? "/dashboard/board" : "/dashboard/ai-team";

  return (
    <motion.div
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.96 }}
      transition={{ type: "spring", stiffness: 400, damping: 22 }}
      className={className}
    >
      <Link
        href={href}
        title={task ? task.title : "Open AI Team"}
        className={cn(
          "flex h-9 items-center gap-2 rounded-xl border px-2.5 text-xs font-medium outline-none transition-colors duration-500 focus-visible:ring-2 focus-visible:ring-white/30 md:px-3",
          styles.pill
        )}
      >
        {/* Moving indicator */}
        {working ? (
          <span className="flex h-3.5 items-end gap-0.5" aria-hidden>
            {BAR_DELAYS.map((delay) => (
              <motion.span
                key={delay}
                className={cn("w-0.75 rounded-full", styles.bar)}
                initial={{ height: "35%" }}
                animate={
                  reduce
                    ? { height: "70%" }
                    : { height: ["30%", "100%", "45%", "85%", "30%"] }
                }
                transition={{
                  duration: 1.1,
                  ease: "easeInOut",
                  repeat: Infinity,
                  delay,
                }}
              />
            ))}
          </span>
        ) : (
          <span className="relative flex size-2" aria-hidden>
            {waiting && (
              <span
                className={cn(
                  "absolute inline-flex size-full animate-ping rounded-full opacity-60",
                  styles.dot
                )}
              />
            )}
            <span
              className={cn("relative inline-flex size-2 rounded-full", styles.dot)}
            />
          </span>
        )}

        {/* Text slides in whenever the status changes */}
        <span className="relative hidden h-4 max-w-44 overflow-hidden md:block">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={label}
              initial={reduce ? false : { y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.22, ease: EASE }}
              className="block truncate leading-4"
            >
              {label}
            </motion.span>
          </AnimatePresence>
        </span>
      </Link>
    </motion.div>
  );
}