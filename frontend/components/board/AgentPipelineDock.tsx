"use client";

import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { ScanSearch, Code2, ScanEye, FlaskConical, Check, X, GitPullRequest, Sparkles, Moon } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useSidebar } from "@/components/ui/sidebar";

export type AgentId = "analyst" | "developer" | "reviewer" | "tester";
export type AgentStatus = "idle" | "running" | "done" | "failed";

export type PipelineStage = { id: AgentId; status: AgentStatus };

export type DockTask = {
  key: string;            // e.g. "TP-21"
  title: string;
  prNumber?: number | null;
  awaitingReview?: boolean;
  stages: PipelineStage[]; // always in order: analyst, developer, reviewer, tester
};

const META: Record<AgentId, { label: string; Icon: LucideIcon; grad: string; ring: string; idle: string; run: string; done: string }> = {
  analyst:   { label: "Analyst",   Icon: ScanSearch, grad: "from-blue-500 to-blue-600",     ring: "bg-blue-500",   idle: "Standing by", run: "Analyzing…",    done: "Analyzed" },
  developer: { label: "Developer", Icon: Code2,      grad: "from-violet-500 to-purple-600", ring: "bg-violet-500", idle: "Standing by", run: "Coding…",       done: "Implemented" },
  reviewer:  { label: "Reviewer",  Icon: ScanEye,    grad: "from-amber-400 to-orange-500",  ring: "bg-amber-500",  idle: "Standing by", run: "Reviewing…",    done: "Approved" },
  tester:    { label: "Tester",    Icon: FlaskConical, grad: "from-emerald-400 to-emerald-600", ring: "bg-emerald-500", idle: "Standing by", run: "Testing…",   done: "Tests passed" },
};

const ORDER: AgentId[] = ["analyst", "developer", "tester", "reviewer"];

const IDLE_STAGES: PipelineStage[] = ORDER.map((id) => ({ id, status: "idle" }));

function Node({ stage, index }: { stage: PipelineStage; index: number }) {
  const reduce = useReducedMotion();
  const m = META[stage.id];
  const { status } = stage;
  const running = status === "running";
  const done = status === "done";
  const failed = status === "failed";

  const caption = failed ? "Failed" : running ? m.run : done ? m.done : m.idle;
  const captionColor = failed
    ? "text-red-500"
    : running
    ? "text-blue-600 dark:text-blue-400"
    : done
    ? "text-emerald-600 dark:text-emerald-400"
    : "text-slate-400 dark:text-slate-500";

  return (
    <div className="flex w-16 shrink-0 flex-col items-center gap-1 sm:w-20">
      <div className="relative">
        {/* expanding radar rings while running */}
        {running && !reduce &&
          [0, 0.6].map((d) => (
            <motion.span
              key={d}
              className={`absolute inset-0 rounded-xl ${m.ring}`}
              initial={{ scale: 1, opacity: 0.45 }}
              animate={{ scale: 1.9, opacity: 0 }}
              transition={{ duration: 1.6, repeat: Infinity, delay: d, ease: "easeOut" }}
            />
          ))}

        <motion.div
          initial={{ scale: 0, rotate: -20, opacity: 0 }}
          animate={
            running && !reduce
              ? { scale: 1, rotate: 0, opacity: 1, y: [0, -5, 0] }
              : { scale: 1, rotate: 0, opacity: idleOpacity(status), y: 0 }
          }
          transition={
            running && !reduce
              ? { y: { duration: 1.1, repeat: Infinity, ease: "easeInOut" }, scale: { type: "spring", stiffness: 300, damping: 18 } }
              : { type: "spring", stiffness: 260, damping: 20, delay: index * 0.08 }
          }
          whileHover={{ scale: 1.12, rotate: -4 }}
          whileTap={{ scale: 0.94 }}
          className={`relative flex h-10 w-10 items-center justify-center rounded-xl text-white shadow-lg sm:h-12 sm:w-12 sm:rounded-2xl
            ${failed ? "bg-linear-to-br from-red-500 to-red-600" : `bg-linear-to-br ${m.grad}`}
            ${status === "idle" ? "grayscale-[0.6] dark:grayscale-[0.4]" : ""}`}
        >
          <motion.span
            animate={running && !reduce ? { rotate: [0, -8, 8, 0] } : { rotate: 0 }}
            transition={{ duration: 1.4, repeat: running ? Infinity : 0 }}
          >
            <m.Icon className="h-5 w-5 sm:h-6 sm:w-6" />
          </motion.span>

          {/* status badge */}
          <AnimatePresence>
            {(done || failed) && (
              <motion.span
                key={status}
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                transition={{ type: "spring", stiffness: 500, damping: 15 }}
                className={`absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full ring-2 ring-white dark:ring-neutral-900 ${failed ? "bg-red-500" : "bg-emerald-500"}`}
              >
                {failed ? <X className="h-2.5 w-2.5" strokeWidth={3} /> : <Check className="h-2.5 w-2.5" strokeWidth={3} />}
              </motion.span>
            )}
          </AnimatePresence>
        </motion.div>
      </div>

      <span className="text-[11px] font-semibold text-slate-800 dark:text-slate-100 sm:text-xs">{m.label}</span>
      <AnimatePresence mode="wait">
        <motion.span
          key={caption}
          initial={{ y: 6, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -6, opacity: 0 }}
          transition={{ duration: 0.2 }}
          className={`whitespace-nowrap text-[9px] font-medium sm:text-[10px] ${captionColor}`}
        >
          {caption}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

const idleOpacity = (s: AgentStatus) => (s === "idle" ? 0.55 : 1);

function Connector({ from, to }: { from: AgentStatus; to: AgentStatus }) {
  const reduce = useReducedMotion();
  const filled = from === "done";
  const flowing = from === "done" && to === "running"; // data "packet" travelling to the next agent
  return (
    <div className="relative mx-0.5 mb-7 h-0.75 min-w-3 flex-1 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10 sm:mb-8">
      <motion.div
        className="absolute inset-y-0 left-0 rounded-full bg-linear-to-r from-blue-500 via-violet-500 to-emerald-500"
        initial={false}
        animate={{ width: filled ? "100%" : "0%" }}
        transition={{ duration: 0.7, ease: "easeInOut" }}
      />
      {flowing && !reduce && (
        <motion.span
          className="absolute inset-y-0 w-6 rounded-full bg-linear-to-r from-transparent via-white to-transparent"
          initial={{ left: "-30%" }}
          animate={{ left: "110%" }}
          transition={{ duration: 1.1, repeat: Infinity, ease: "linear" }}
        />
      )}
    </div>
  );
}

export default function AgentPipelineDock({ task }: { task: DockTask | null }) {
  const stages = task?.stages?.length === 4 ? task.stages : IDLE_STAGES;
  const anyRunning = stages.some((s) => s.status === "running");
  const allDone = stages.every((s) => s.status === "done");
  const anyFailed = stages.some((s) => s.status === "failed");

  // Keep the dock centered over the page, whether the sidebar is open, collapsed or hidden (mobile).
  const { state, isMobile } = useSidebar();
  const left = isMobile
    ? "0px"
    : state === "collapsed"
    ? "var(--sidebar-width-icon)"
    : "var(--sidebar-width)";

  const badge = task?.prNumber
    ? { text: `PR #${task.prNumber} open`, cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300", icon: <GitPullRequest className="h-3 w-3" /> }
    : task?.awaitingReview
    ? { text: "Awaiting your review", cls: "bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300", icon: <Sparkles className="h-3 w-3" /> }
    : anyFailed
    ? { text: "Failed", cls: "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-300", icon: <X className="h-3 w-3" /> }
    : anyRunning
    ? { text: "Running", cls: "bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300", icon: <Sparkles className="h-3 w-3" /> }
    : allDone
    ? { text: "Complete", cls: "bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300", icon: <Check className="h-3 w-3" /> }
    : { text: "Idle", cls: "bg-slate-100 text-slate-500 dark:bg-white/10 dark:text-slate-400", icon: <Moon className="h-3 w-3" /> };

  return (
    <div
      style={{ left }}
      className="pointer-events-none fixed right-0 bottom-3 z-30 flex justify-center px-3 transition-[left] duration-300 ease-out sm:bottom-5"
    >
      <motion.div
        initial={{ y: 100, opacity: 0, scale: 0.95 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        transition={{ type: "spring", stiffness: 180, damping: 20, delay: 0.2 }}
        layout
        className="pointer-events-auto relative w-full max-w-155 overflow-hidden rounded-2xl border border-slate-200/80 bg-white/90 p-3 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.25)] backdrop-blur-xl dark:border-white/10 dark:bg-neutral-900/85 sm:p-4"
      >
        {/* moving shimmer line along the top while any agent is working */}
        {anyRunning && (
          <motion.span
            className="absolute left-0 top-0 h-0.5 w-1/3 bg-linear-to-r from-transparent via-blue-500 to-transparent"
            initial={{ x: "-100%" }}
            animate={{ x: "300%" }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }}
          />
        )}

        <div className="mb-3 flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-violet-500" />
            <AnimatePresence mode="wait">
              <motion.div
                key={task?.key ?? "idle"}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                transition={{ duration: 0.2 }}
                className="flex min-w-0 items-center gap-2"
              >
                {task ? (
                  <>
                    <span className="shrink-0 font-mono text-xs text-slate-400">{task.key}</span>
                    <span className="truncate font-medium text-slate-800 dark:text-slate-100">{task.title}</span>
                  </>
                ) : (
                  <span className="truncate font-medium text-slate-600 dark:text-slate-300">AI team is standing by</span>
                )}
              </motion.div>
            </AnimatePresence>
          </div>

          <AnimatePresence mode="wait">
            <motion.span
              key={badge.text}
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.7, opacity: 0 }}
              transition={{ type: "spring", stiffness: 400, damping: 20 }}
              className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-1 text-[10px] font-semibold sm:text-xs ${badge.cls}`}
            >
              {badge.icon}
              {badge.text}
            </motion.span>
          </AnimatePresence>
        </div>

        <div className="flex items-start justify-between">
          {stages.map((s, i) => (
            <div key={s.id} className="contents">
              <Node stage={s} index={i} />
              {i < stages.length - 1 && <Connector from={s.status} to={stages[i + 1].status} />}
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  );
}