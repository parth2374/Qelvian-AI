"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ExternalLink, FileCode2, GitPullRequest } from "lucide-react";
import type { FunctionReturnType } from "convex/server";

import { api } from "@/convex/_generated/api";
import { AGENT_THEME } from "@/components/ai-team/agent-theme";
import { StatusPill } from "@/components/pull-requests/PrMotion";
import { useNow } from "@/hooks/use-now";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import OverviewCard from "./OverviewCard";

type PullRequest = NonNullable<
  FunctionReturnType<typeof api.dashboard.getOverview>
>["recentPullRequests"][number];

function PrRow({
  pr,
  index,
  now,
}: {
  pr: PullRequest;
  index: number;
  now: number;
}) {
  const theme = AGENT_THEME[pr.openedBy];
  const Icon = theme.icon;
  const changed = pr.additions + pr.deletions;
  const addShare = changed > 0 ? (pr.additions / changed) * 100 : 0;

  return (
    <motion.li
      initial={{ opacity: 0, x: -18 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{
        type: "spring",
        stiffness: 260,
        damping: 26,
        delay: 0.25 + index * 0.07,
      }}
      className="group relative flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-white/4"
    >
      <span
        aria-hidden
        className="absolute top-2.5 bottom-2.5 left-0 w-0.5 origin-center scale-y-0 rounded-full bg-emerald-400 transition-transform duration-300 group-hover:scale-y-100"
      />

      <div
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-xl text-white",
          theme.tile
        )}
        title={`Opened by ${pr.openedBy}`}
      >
        <Icon className="size-4" />
      </div>

      <div className="min-w-0 flex-1">
        <Link
          href="/dashboard/pull-requests"
          className="block truncate text-sm font-medium hover:underline"
        >
          {pr.title}
        </Link>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
          <span className="font-mono">#{pr.number}</span>
          {pr.branch && (
            <span className="max-w-40 truncate font-mono">{pr.branch}</span>
          )}
          <span>{timeAgo(pr.createdAt, now)}</span>
        </p>
      </div>

      {/* Size of the change */}
      <div className="hidden w-36 shrink-0 md:block">
        <div className="flex items-center justify-between text-[11px] tabular-nums">
          <span className="text-emerald-400">+{pr.additions}</span>
          <span className="flex items-center gap-1 text-muted-foreground">
            <FileCode2 className="size-3" />
            {pr.filesChanged}
          </span>
          <span className="text-red-400">-{pr.deletions}</span>
        </div>
        <div className="mt-1 flex h-1 overflow-hidden rounded-full bg-red-400/70">
          <motion.span
            className="h-full origin-left bg-emerald-400"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 0.8, delay: 0.5 + index * 0.07 }}
            style={{ width: `${addShare}%` }}
          />
        </div>
      </div>

      <StatusPill status={pr.status} short />

      <a
        href={pr.url}
        target="_blank"
        rel="noreferrer"
        aria-label={`Open pull request #${pr.number} on GitHub`}
        className="shrink-0 rounded-md p-1.5 text-muted-foreground transition-colors hover:bg-white/10 hover:text-foreground"
      >
        <ExternalLink className="size-4" />
      </a>
    </motion.li>
  );
}

export default function RecentPullRequests({
  pullRequests,
}: {
  pullRequests: PullRequest[];
}) {
  const now = useNow();

  return (
    <OverviewCard
      title="Recent pull requests"
      icon={GitPullRequest}
      iconClassName="bg-emerald-500/15 text-emerald-400"
      href="/dashboard/pull-requests"
      linkLabel="View all"
      delay={0.05}
    >
      {pullRequests.length === 0 ? (
        <div className="flex flex-col items-center gap-3 px-6 py-12 text-center">
          <motion.div
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            className="flex size-14 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400"
          >
            <GitPullRequest className="size-6" />
          </motion.div>
          <div>
            <p className="text-sm font-medium">No pull requests yet</p>
            <p className="mt-1 text-xs text-muted-foreground">
              When your AI team finishes a task, its pull request shows up here.
            </p>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-white/6">
          {pullRequests.map((pr, index) => (
            <PrRow key={pr._id} pr={pr} index={index} now={now} />
          ))}
        </ul>
      )}
    </OverviewCard>
  );
}