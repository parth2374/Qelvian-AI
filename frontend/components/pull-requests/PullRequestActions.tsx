"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowUpRight,
  CircleCheck,
  GitMerge,
  LoaderCircle,
  RotateCw,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { postPullRequestAction, type PullRequestItem } from "./pr-shared";

type Phase = "idle" | "merging" | "merged" | "syncing";

const BURST_COLORS = [
  "bg-emerald-400",
  "bg-violet-400",
  "bg-sky-400",
  "bg-amber-400",
];

// Particles flying out of the Merge button.
function Burst() {
  return (
    <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
      {Array.from({ length: 16 }).map((_, index) => {
        const angle = (index / 16) * Math.PI * 2;
        const distance = 48 + (index % 3) * 16;

        return (
          <motion.span
            key={index}
            className={cn(
              "absolute size-1.5 rounded-full",
              BURST_COLORS[index % BURST_COLORS.length]
            )}
            initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
            animate={{
              x: Math.cos(angle) * distance,
              y: Math.sin(angle) * distance,
              scale: [0, 1.3, 0],
              opacity: [1, 1, 0],
            }}
            transition={{ duration: 0.9, ease: "easeOut" }}
          />
        );
      })}
    </span>
  );
}

export default function PullRequestActions({
  pr,
  onMerged,
}: {
  pr: PullRequestItem;
  onMerged?: (id: string) => void;
}) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);

  async function run(action: "merge" | "sync") {
    setError(null);
    setPhase(action === "merge" ? "merging" : "syncing");

    try {
      await postPullRequestAction(pr._id, action);

      if (action === "merge") {
        setPhase("merged");
        onMerged?.(pr._id);
      } else {
        setPhase("idle");
      }
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Something went wrong."
      );
      setPhase("idle");
    }
  }

  const busy = phase === "merging" || phase === "syncing";
  const showMerge = (pr.status === "open" && !pr.hasConflicts) || phase === "merged";

  return (
    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto sm:justify-end">
      <motion.button
        type="button"
        onClick={() => run("sync")}
        disabled={busy}
        whileTap={{ scale: 0.9 }}
        aria-label="Sync with GitHub"
        title="Sync with GitHub"
        className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl border bg-card text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60"
      >
        <RotateCw
          className={cn("size-4", phase === "syncing" && "animate-spin")}
        />
      </motion.button>

      {showMerge && (
        <div className="relative min-w-30 flex-1 sm:flex-none">
          <motion.button
            type="button"
            onClick={() => run("merge")}
            disabled={busy || phase === "merged"}
            whileHover={{ scale: 1.03 }}
            whileTap={{ scale: 0.96 }}
            className="relative inline-flex h-10 w-full items-center justify-center overflow-hidden rounded-xl bg-emerald-500 px-5 text-sm font-semibold text-emerald-950 shadow-lg shadow-emerald-500/20 disabled:cursor-not-allowed"
          >
            {/* Shine sweeping across the button */}
            {phase === "idle" && (
              <motion.span
                aria-hidden
                className="pointer-events-none absolute inset-y-0 -left-1/3 w-1/3 -skew-x-12 bg-white/35"
                animate={{ x: ["0%", "480%"] }}
                transition={{
                  duration: 1.2,
                  repeat: Infinity,
                  repeatDelay: 3.5,
                  ease: "easeInOut",
                }}
              />
            )}

            <AnimatePresence mode="popLayout" initial={false}>
              <motion.span
                key={phase}
                initial={{ y: 16, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: -16, opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="flex items-center gap-2"
              >
                {phase === "merging" ? (
                  <>
                    <LoaderCircle className="size-4 animate-spin" />
                    Merging…
                  </>
                ) : phase === "merged" ? (
                  <>
                    <CircleCheck className="size-4" />
                    Merged
                  </>
                ) : (
                  <>
                    <GitMerge className="size-4" />
                    Merge
                  </>
                )}
              </motion.span>
            </AnimatePresence>
          </motion.button>

          {phase === "merged" && <Burst />}
        </div>
      )}

      <motion.a
        href={pr.url}
        target="_blank"
        rel="noreferrer"
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.96 }}
        className="group inline-flex h-10 min-w-40 flex-1 items-center justify-center gap-2 rounded-xl bg-indigo-500 px-4 text-sm font-semibold text-white shadow-lg shadow-indigo-500/20 sm:flex-none"
      >
        Review on GitHub
        <ArrowUpRight className="size-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </motion.a>

      <AnimatePresence>
        {error && !pr.hasConflicts && (
          <motion.p
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="basis-full text-xs text-red-400 sm:text-right"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}