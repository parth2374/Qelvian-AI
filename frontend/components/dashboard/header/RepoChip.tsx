"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, GitBranch, Lock } from "lucide-react";

import { cn } from "@/lib/utils";
import type { HeaderSummary } from "./types";

export default function RepoChip({
  summary,
  className,
}: {
  summary: HeaderSummary;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const repository = summary.repository;

  if (!repository) return null;

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, x: 14 }}
      animate={{ opacity: 1, x: 0 }}
      whileHover={{ y: -1 }}
      transition={{ type: "spring", stiffness: 320, damping: 24 }}
      className={className}
    >
      <a
        href={repository.htmlUrl}
        target="_blank"
        rel="noopener noreferrer"
        title={`Open ${repository.fullName} on GitHub`}
        className={cn(
          "group flex h-9 max-w-64 items-center gap-2 rounded-xl border border-white/10 bg-white/4 px-3 text-xs outline-none transition-colors",
          "hover:border-cyan-300/30 hover:bg-cyan-300/[0.07] focus-visible:ring-2 focus-visible:ring-cyan-300/40"
        )}
      >
        <GitBranch className="size-3.5 shrink-0 text-cyan-300 transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110" />

        <span className="truncate font-medium text-white/80">
          {repository.fullName}
        </span>

        <span className="flex shrink-0 items-center gap-1 rounded-md bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-medium text-white/55">
          {repository.isPrivate && <Lock className="size-2.5" />}
          {repository.defaultBranch}
        </span>

        <ArrowUpRight className="size-3 shrink-0 text-white/30 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-cyan-200" />
      </a>
    </motion.div>
  );
}