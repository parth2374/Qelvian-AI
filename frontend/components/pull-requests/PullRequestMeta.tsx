"use client";

import { motion } from "framer-motion";
import { FileText, GitBranch } from "lucide-react";

import { timeAgo } from "@/lib/format";
import type { PullRequestItem } from "./pr-shared";
import { CountUp } from "./PrMotion";

export default function PullRequestMeta({
  pr,
  names,
  now,
}: {
  pr: PullRequestItem;
  names: Record<string, string>;
  now: number;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.15 }}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground sm:text-sm"
    >
      <span className="inline-flex max-w-full items-center gap-1.5 rounded-md bg-muted/50 px-2 py-1 font-mono text-xs">
        <GitBranch className="size-3.5 shrink-0" />
        <span className="truncate">
          {pr.branch ?? "branch"} → {pr.baseBranch}
        </span>
      </span>

      <span className="inline-flex items-center gap-1.5">
        <FileText className="size-3.5" />
        {pr.filesChanged} file{pr.filesChanged === 1 ? "" : "s"} changed
      </span>

      <span className="font-mono font-medium">
        <CountUp prefix="+" value={pr.additions} className="text-emerald-400" />{" "}
        <CountUp
          prefix="−"
          value={pr.deletions}
          delay={0.1}
          className="text-red-400"
        />
      </span>

      <span>
        Opened by {names[pr.openedBy] ?? pr.openedBy} ·{" "}
        {timeAgo(pr.createdAt, now)}
      </span>
    </motion.div>
  );
}