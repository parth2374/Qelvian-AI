"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, GitPullRequest, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils";
import AgentPipeline from "./AgentPipeline";
import ConflictResolver from "./ConflictResolver";
import { STATUS_STYLE, type PullRequestItem } from "./pr-shared";
import { StatusPill, TaskBadge } from "./PrMotion";
import PullRequestActions from "./PullRequestActions";
import PullRequestMeta from "./PullRequestMeta";

export default function PullRequestRow({
  pr,
  names,
  now,
  index,
  expanded,
  onToggle,
  onMerged,
}: {
  pr: PullRequestItem;
  names: Record<string, string>;
  now: number;
  index: number;
  expanded: boolean;
  onToggle: () => void;
  onMerged: (id: string) => void;
}) {
  return (
    <motion.li
      layout="position"
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -30, transition: { duration: 0.25 } }}
      transition={{
        type: "spring",
        stiffness: 300,
        damping: 30,
        delay: Math.min(index, 8) * 0.05,
      }}
      className="overflow-hidden rounded-2xl border bg-card/60"
    >
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-muted/30 sm:px-5"
      >
        <GitPullRequest
          className={cn("size-4 shrink-0", STATUS_STYLE[pr.status].icon)}
        />

        <span className="min-w-0 flex-1 truncate text-sm font-medium">
          {pr.title}{" "}
          <span className="font-normal text-muted-foreground">#{pr.number}</span>
        </span>

        <span className="hidden shrink-0 font-mono text-xs md:inline">
          <span className="text-emerald-400">+{pr.additions}</span>{" "}
          <span className="text-red-400">−{pr.deletions}</span>
        </span>

        <span className="hidden sm:inline">
          <TaskBadge taskType={pr.taskType} taskKey={pr.taskKey} />
        </span>

        {pr.hasConflicts && <TriangleAlert aria-label="Has merge conflicts" className="size-4 shrink-0 text-amber-400" />}

        <StatusPill status={pr.status} short />

        <motion.span animate={{ rotate: expanded ? 180 : 0 }}>
          <ChevronDown className="size-4 text-muted-foreground" />
        </motion.span>
      </button>

      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="details"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="overflow-hidden"
          >
            <div className="space-y-4 border-t px-4 py-4 sm:px-5">
              <PullRequestMeta pr={pr} names={names} now={now} />
              <AgentPipeline
                completed={pr.agentsCompleted}
                names={names}
                baseDelay={0.05}
              />
              <ConflictResolver pr={pr} now={now} />
              <PullRequestActions key={String(pr.hasConflicts)} pr={pr} onMerged={onMerged} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}