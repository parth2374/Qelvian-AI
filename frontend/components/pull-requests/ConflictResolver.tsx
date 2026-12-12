"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, FileCode2, RotateCw, Sparkles } from "lucide-react";

import { RESOLUTION_STALE_MS } from "@/convex/conflictConfig";
import { cn } from "@/lib/utils";
import { resolvePullRequest, type PullRequestItem } from "./pr-shared";

type Mode = "conflict" | "running" | "resolved";

const TONE: Record<Mode, string> = {
  conflict: "border-amber-500/30 bg-amber-500/5",
  running: "border-sky-500/30 bg-sky-500/5",
  resolved: "border-emerald-500/30 bg-emerald-500/5",
};

// Two branches: they collide while conflicted and flow together while the AI works.
function BranchMotion({ mode }: { mode: Mode }) {
  const running = mode === "running";
  const timing = { duration: running ? 1.1 : 1.8, repeat: Infinity, ease: "easeInOut" } as const;

  return (
    <svg viewBox="0 0 64 40" aria-hidden className="h-10 w-16 shrink-0">
      <path d="M6 8 C 30 8, 30 20, 52 20 M6 32 C 30 32, 30 20, 52 20" fill="none" strokeWidth="1.5" className="stroke-white/15" />

      {mode === "resolved" ? (
        <motion.g initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", stiffness: 260, damping: 14 }}>
          <circle cx="52" cy="20" r="9" className="fill-emerald-400" />
          <motion.path d="M48 20 l3 3 l5 -6" fill="none" strokeWidth="2" className="stroke-emerald-950" initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.3, duration: 0.4 }} />
        </motion.g>
      ) : (
        <>
          <motion.circle r="4" className="fill-emerald-400" initial={{ cx: 6, cy: 8 }} animate={running ? { cx: [6, 28, 52], cy: [8, 13, 20] } : { cx: [6, 28, 6], cy: [8, 15, 8] }} transition={timing} />
          <motion.circle r="4" className="fill-violet-400" initial={{ cx: 6, cy: 32 }} animate={running ? { cx: [6, 28, 52], cy: [32, 27, 20] } : { cx: [6, 28, 6], cy: [32, 25, 32] }} transition={timing} />
          <motion.circle cx="52" cy="20" fill="none" strokeWidth="2" className={running ? "stroke-sky-400" : "stroke-amber-400"} initial={{ r: 5 }} animate={{ r: [5, 8, 5] }} transition={timing} />
        </>
      )}
    </svg>
  );
}

export default function ConflictResolver({ pr, now }: { pr: PullRequestItem; now: number }) {
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const resolution = pr.resolution;
  const running = resolution?.status === "running" && now - resolution.updatedAt < RESOLUTION_STALE_MS;
  const resolved = !pr.hasConflicts && resolution?.status === "resolved";

  if (pr.status !== "open" || !(pr.hasConflicts || running || resolved)) return null;

  const mode: Mode = running ? "running" : resolved ? "resolved" : "conflict";
  const failure = mode === "conflict" ? (error ?? (resolution?.status === "failed" ? resolution.error : null)) : null;
  const title = mode === "running" ? "AI is solving the conflicts" : mode === "resolved" ? "Conflicts solved" : "This branch has merge conflicts";
  const detail = mode === "running" ? resolution?.step : mode === "resolved" ? resolution?.summary : (failure ?? "An AI agent can merge both sides and push the fix to this branch.");
  const files = mode === "conflict" ? [] : (resolution?.files ?? []);

  async function solve() {
    setError(null);
    setStarting(true);

    try {
      await resolvePullRequest(pr._id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Something went wrong.");
    } finally {
      setStarting(false);
    }
  }

  return (
    <motion.div layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className={cn("relative my-4 overflow-hidden rounded-xl border p-3 sm:p-4", TONE[mode])}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <BranchMotion mode={mode} />

          <div className="min-w-0 flex-1" aria-live="polite">
            <p className="text-sm font-semibold">{title}</p>

            <AnimatePresence mode="wait" initial={false}>
              <motion.p key={detail} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }} transition={{ duration: 0.18 }} className={cn("wrap-break-word text-xs", failure ? "text-red-400" : "text-muted-foreground")}>
                {detail}
              </motion.p>
            </AnimatePresence>
          </div>
        </div>

        {mode === "conflict" && (
          <motion.button type="button" onClick={solve} disabled={starting} whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.95 }} className="inline-flex h-10 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-sm font-semibold text-amber-950 disabled:opacity-60 sm:w-auto">
            <motion.span animate={starting ? { rotate: 360 } : { rotate: [0, -15, 15, 0] }} transition={{ duration: starting ? 0.9 : 1.2, repeat: Infinity, repeatDelay: starting ? 0 : 1.5 }}>
              {failure ? <RotateCw className="size-4" /> : <Sparkles className="size-4" />}
            </motion.span>
            {starting ? "Starting…" : failure ? "Try again" : "Solve with AI"}
          </motion.button>
        )}
      </div>

      {files.length > 0 && (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {files.map((file, index) => (
            <motion.li key={file} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: index * 0.05 }} className="inline-flex max-w-full items-center gap-1.5 rounded-md bg-white/5 px-2 py-0.5 font-mono text-[11px] text-muted-foreground">
              {mode === "resolved" ? <Check className="size-3 shrink-0 text-emerald-400" /> : <FileCode2 className="size-3 shrink-0 text-sky-400" />}
              <span className="truncate">{file}</span>
            </motion.li>
          ))}
        </ul>
      )}

      {mode === "running" && <motion.span aria-hidden className="absolute bottom-0 left-0 h-0.5 w-1/3 bg-sky-400" animate={{ x: ["-100%", "300%"] }} transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }} />}
    </motion.div>
  );
}