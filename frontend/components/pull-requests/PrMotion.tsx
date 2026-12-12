"use client";

import { useEffect } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";

import { cn } from "@/lib/utils";
import { STATUS_STYLE, TYPE_STYLE, type PullRequestItem } from "./pr-shared";

// Counts up from 0 to the real number.
export function CountUp({
  value,
  prefix = "",
  delay = 0,
  className,
}: {
  value: number;
  prefix?: string;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const motionValue = useMotionValue(reduce ? value : 0);
  const text = useTransform(
    motionValue,
    (latest) => `${prefix}${Math.round(latest).toLocaleString()}`
  );

  useEffect(() => {
    if (reduce) {
      motionValue.set(value);
      return;
    }

    const controls = animate(motionValue, value, {
      duration: 1.1,
      delay,
      ease: "easeOut",
    });

    return () => controls.stop();
  }, [value, delay, reduce, motionValue]);

  return <motion.span className={className}>{text}</motion.span>;
}

// A check mark that draws itself.
export function AnimatedCheck({
  delay = 0,
  className,
}: {
  delay?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={cn("size-3.5", className)}
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <motion.path
        d="M5 12.5l4.5 4.5L19 7"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.4, delay, ease: "easeOut" }}
      />
    </svg>
  );
}

export function StatusPill({
  status,
  short,
}: {
  status: PullRequestItem["status"];
  short?: boolean;
}) {
  const style = STATUS_STYLE[status];

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium",
        style.pill
      )}
    >
      <span className="relative flex size-1.5">
        {status === "open" && (
          <span
            className={cn(
              "absolute inline-flex size-full animate-ping rounded-full opacity-75",
              style.dot
            )}
          />
        )}
        <span
          className={cn("relative inline-flex size-1.5 rounded-full", style.dot)}
        />
      </span>
      {short ? style.short : style.label}
    </span>
  );
}

export function TaskBadge({
  taskType,
  taskKey,
}: {
  taskType: string | null;
  taskKey: string | null;
}) {
  if (!taskKey) return null;

  const label = taskType
    ? taskType.charAt(0).toUpperCase() + taskType.slice(1)
    : "Task";

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-[11px] font-medium",
        TYPE_STYLE[taskType ?? "issue"] ?? TYPE_STYLE.issue
      )}
    >
      {label} · {taskKey}
    </span>
  );
}