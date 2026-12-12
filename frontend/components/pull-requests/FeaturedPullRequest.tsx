"use client";

import { motion } from "framer-motion";
import { CircleCheck, GitPullRequest, TriangleAlert } from "lucide-react";

import AgentPipeline from "./AgentPipeline";
import ConflictResolver from "./ConflictResolver";
import type { PullRequestItem } from "./pr-shared";
import { StatusPill, TaskBadge } from "./PrMotion";
import PullRequestActions from "./PullRequestActions";
import PullRequestMeta from "./PullRequestMeta";

export default function FeaturedPullRequest({
  pr,
  names,
  now,
  onMerged,
}: {
  pr: PullRequestItem;
  names: Record<string, string>;
  now: number;
  onMerged: (id: string) => void;
}) {
  return (
    <motion.article
      layout="position"
      initial={{ opacity: 0, y: 28, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{
        opacity: 0,
        y: -30,
        scale: 0.95,
        transition: { duration: 0.35, ease: "easeIn" },
      }}
      transition={{ type: "spring", stiffness: 240, damping: 24 }}
      className="relative overflow-hidden rounded-2xl p-px"
    >
      {/* Light travelling around the border */}
      <motion.div
        aria-hidden
        className="absolute -inset-full"
        style={{
          background:
            "conic-gradient(from 0deg, transparent 0deg, rgba(52,211,153,0.6) 55deg, transparent 120deg)",
        }}
        animate={{ rotate: 360 }}
        transition={{ duration: 7, repeat: Infinity, ease: "linear" }}
      />

      <div className="relative rounded-[15px] bg-card p-4 sm:p-6">
        <div className="flex items-start gap-3 sm:gap-4">
          <motion.div
            initial={{ rotate: -90, scale: 0 }}
            animate={{ rotate: 0, scale: 1 }}
            transition={{
              type: "spring",
              stiffness: 300,
              damping: 15,
              delay: 0.1,
            }}
            className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-emerald-500 text-emerald-950 sm:size-11"
          >
            <GitPullRequest className="size-5" />
          </motion.div>

          <div className="min-w-0 flex-1">
            <motion.h2
              initial={{ opacity: 0, x: -12 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.4, delay: 0.15 }}
              className="wrap-break-word text-lg font-semibold leading-snug sm:text-xl"
            >
              {pr.title}{" "}
              <span className="font-normal text-muted-foreground">
                #{pr.number}
              </span>
            </motion.h2>

            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.25 }}
              className="mt-2 flex flex-wrap items-center gap-2"
            >
              <StatusPill status={pr.status} />
              <TaskBadge taskType={pr.taskType} taskKey={pr.taskKey} />
            </motion.div>
          </div>
        </div>

        <div className="mt-4">
          <PullRequestMeta pr={pr} names={names} now={now} />
        </div>

        <motion.div
          aria-hidden
          initial={{ scaleX: 0 }}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.6, delay: 0.3, ease: "easeOut" }}
          className="my-4 h-px origin-left bg-border"
        />

        <AgentPipeline completed={pr.agentsCompleted} names={names} />
        <ConflictResolver pr={pr} now={now} />

        <div className="mt-5 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <motion.p
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 1 }}
            className="flex items-start gap-2 text-xs text-muted-foreground sm:text-sm"
          >
            {pr.hasConflicts ? <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-400" /> : <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-400" />}
            {pr.hasConflicts ? "Solve the conflicts before merging." : "All checks passed. Merge here or review on GitHub first."}
          </motion.p>

          <PullRequestActions key={String(pr.hasConflicts)} pr={pr} onMerged={onMerged} />
        </div>
      </div>
    </motion.article>
  );
}