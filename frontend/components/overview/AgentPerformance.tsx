"use client";

import { motion } from "framer-motion";
import { Gauge } from "lucide-react";
import type { FunctionReturnType } from "convex/server";

import { api } from "@/convex/_generated/api";
import { AGENT_THEME } from "@/components/ai-team/agent-theme";
import { formatCost, formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";
import AnimatedNumber from "./AnimatedNumber";
import OverviewCard from "./OverviewCard";

type AgentStat = NonNullable<
  FunctionReturnType<typeof api.dashboard.getOverview>
>["agentPerformance"][number];

function rateTone(rate: number | null) {
  if (rate === null) return "bg-white/15";
  if (rate >= 90) return "bg-emerald-400";
  if (rate >= 70) return "bg-amber-400";
  return "bg-red-400";
}

function AgentRow({
  agent,
  maxRuns,
  index,
}: {
  agent: AgentStat;
  maxRuns: number;
  index: number;
}) {
  const theme = AGENT_THEME[agent.key];
  const Icon = theme.icon;

  return (
    <motion.li
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.25 + index * 0.08 }}
      className="group px-5 py-4 transition-colors hover:bg-white/4"
    >
      <div className="flex items-center gap-3">
        <div
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl text-white transition-transform duration-300 group-hover:scale-110 group-hover:-rotate-6",
            theme.tile
          )}
        >
          <Icon className="size-4" />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-3">
            <p className="truncate text-sm font-medium">{agent.name}</p>
            <p className="shrink-0 text-xs text-muted-foreground">
              <span className="font-semibold text-foreground tabular-nums">
                {agent.runs}
              </span>{" "}
              run{agent.runs === 1 ? "" : "s"}
            </p>
          </div>

          {/* Runs relative to the busiest agent */}
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/8">
            <motion.div
              className={cn("h-full origin-left rounded-full", theme.bar)}
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.9, ease: "easeOut", delay: 0.4 + index * 0.08 }}
              style={{
                width: `${agent.runs > 0 ? Math.max((agent.runs / maxRuns) * 100, 6) : 0}%`,
              }}
            />
          </div>
        </div>
      </div>

      <dl className="mt-3 grid grid-cols-3 gap-2 pl-12 text-xs">
        <div>
          <dt className="text-muted-foreground">Success</dt>
          <dd className="mt-0.5 flex items-center gap-1.5 font-medium tabular-nums">
            <span
              className={cn("size-1.5 rounded-full", rateTone(agent.successRate))}
            />
            {agent.successRate === null ? "-" : `${agent.successRate}%`}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Avg time</dt>
          <dd className="mt-0.5 font-medium tabular-nums">
            {agent.runs > 0 ? formatDuration(agent.avgDurationMs) : "-"}
          </dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Cost</dt>
          <dd className="mt-0.5 font-medium tabular-nums">
            {formatCost(agent.costCents)}
          </dd>
        </div>
      </dl>
    </motion.li>
  );
}

export default function AgentPerformance({ agents }: { agents: AgentStat[] }) {
  const totalRuns = agents.reduce((sum, agent) => sum + agent.runs, 0);
  const totalFailed = agents.reduce((sum, agent) => sum + agent.failed, 0);
  const overall =
    totalRuns > 0
      ? Math.round(((totalRuns - totalFailed) / totalRuns) * 100)
      : null;
  const maxRuns = Math.max(1, ...agents.map((agent) => agent.runs));

  return (
    <OverviewCard
      title="Agent performance"
      icon={Gauge}
      iconClassName="bg-orange-500/15 text-orange-400"
      href="/dashboard/ai-team"
      linkLabel="AI team"
      delay={0.12}
      headerRight={
        <span className="hidden text-xs text-muted-foreground sm:inline">
          This month ·{" "}
          <span className="font-semibold text-foreground tabular-nums">
            <AnimatedNumber value={totalRuns} />
          </span>{" "}
          runs
          {overall !== null && (
            <>
              {" · "}
              <span className="font-semibold text-foreground tabular-nums">
                {overall}%
              </span>{" "}
              success
            </>
          )}
        </span>
      }
    >
      {totalRuns === 0 ? (
        <div className="flex h-full flex-col items-center justify-center gap-3 px-6 py-14 text-center">
          <motion.div
            animate={{ rotate: [0, 12, -12, 0] }}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
            className="flex size-14 items-center justify-center rounded-full bg-orange-500/10 text-orange-400"
          >
            <Gauge className="size-6" />
          </motion.div>
          <div>
            <p className="text-sm font-medium">No runs this month</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Success rate, speed and cost per agent will appear here.
            </p>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-white/6">
          {agents.map((agent, index) => (
            <AgentRow
              key={agent.key}
              agent={agent}
              maxRuns={maxRuns}
              index={index}
            />
          ))}
        </ul>
      )}
    </OverviewCard>
  );
}