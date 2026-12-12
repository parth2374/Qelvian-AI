"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Radio } from "lucide-react";
import type { FunctionReturnType } from "convex/server";

import { api } from "@/convex/_generated/api";
import { AGENT_THEME } from "@/components/ai-team/agent-theme";
import { STAGE_LABELS } from "@/components/office/office-config";
import { cn } from "@/lib/utils";
import OverviewCard from "./OverviewCard";

type Run = NonNullable<
  FunctionReturnType<typeof api.dashboard.getOverview>
>["inFlight"][number];

// The backend stages grouped into the 4 steps shown on the track.
const STEPS = ["Research", "Develop", "Test", "Review"];

const STAGE_STEP: Record<string, number> = {
  research: 0,
  development: 1,
  baseline_testing: 2,
  testing: 2,
  final_verification: 2,
  review: 3,
};

function RunRow({ run, index }: { run: Run; index: number }) {
  const step = run.currentStage ? (STAGE_STEP[run.currentStage] ?? 0) : 0;
  const waiting =
    run.agentState === "awaiting_plan" || run.agentState === "awaiting_review";
  const theme = run.activeAgent ? AGENT_THEME[run.activeAgent] : null;
  const AgentIcon = theme?.icon;

  const status = waiting
    ? run.agentState === "awaiting_plan"
      ? "Waiting for plan approval"
      : "Waiting for your review"
    : run.agentState === "starting"
      ? "Starting up"
      : ((run.currentStage && STAGE_LABELS[run.currentStage]) ?? "Working");

  return (
    <motion.li
      initial={{ opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.25 + index * 0.08 }}
    >
      <Link
        href="/dashboard/board"
        className="group block px-5 py-4 transition-colors hover:bg-white/4"
      >
        <div className="flex items-center gap-3">
          <div
            className={cn(
              "relative flex size-9 shrink-0 items-center justify-center rounded-xl text-white",
              theme?.tile ?? "bg-zinc-600"
            )}
          >
            {AgentIcon && <AgentIcon className="size-4" />}
            {!waiting && (
              <span className="absolute -top-0.5 -right-0.5 size-2.5 animate-pulse rounded-full border-2 border-card bg-emerald-400" />
            )}
          </div>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{run.title}</p>
            <p className="mt-0.5 truncate text-xs text-muted-foreground">
              <span className="font-mono">{run.key}</span> · {status}
            </p>
          </div>
        </div>

        {/* 4-step track */}
        <div className="mt-3 flex items-center gap-1.5">
          {STEPS.map((label, stepIndex) => {
            const done = stepIndex < step;
            const current = stepIndex === step;

            return (
              <div key={label} className="flex-1">
                <div className="relative h-1.5 overflow-hidden rounded-full bg-white/8">
                  <motion.div
                    className={cn(
                      "absolute inset-0 origin-left rounded-full",
                      done || current ? "bg-emerald-400" : "bg-transparent",
                      current && waiting && "bg-violet-400"
                    )}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: done ? 1 : current ? 0.55 : 0 }}
                    transition={{ duration: 0.8, delay: 0.4 + stepIndex * 0.1 }}
                  />
                  {current && !waiting && (
                    <motion.div
                      className="absolute inset-y-0 w-1/3 bg-linear-to-r from-transparent via-white/60 to-transparent"
                      initial={{ x: "-100%" }}
                      animate={{ x: "300%" }}
                      transition={{
                        duration: 1.4,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                    />
                  )}
                </div>
                <p
                  className={cn(
                    "mt-1 text-[10px]",
                    current ? "text-foreground" : "text-muted-foreground/60"
                  )}
                >
                  {label}
                </p>
              </div>
            );
          })}
        </div>
      </Link>
    </motion.li>
  );
}

export default function LiveRuns({ runs }: { runs: Run[] }) {
  return (
    <OverviewCard
      title="Working right now"
      icon={Radio}
      iconClassName="bg-emerald-500/15 text-emerald-400"
      href="/dashboard/ai-team"
      linkLabel="AI team"
      delay={0.12}
      headerRight={
        runs.length > 0 ? (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-400">
            <span className="size-1.5 animate-pulse rounded-full bg-emerald-400" />
            Live
          </span>
        ) : null
      }
      bodyClassName="flex flex-col"
    >
      {runs.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <motion.div
            animate={{ scale: [1, 1.08, 1], opacity: [0.7, 1, 0.7] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
            className="flex size-14 items-center justify-center rounded-full bg-zinc-500/10 text-zinc-400"
          >
            <Radio className="size-6" />
          </motion.div>
          <div>
            <p className="text-sm font-medium">Your agents are idle</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Runs show up here the moment an agent starts working.
            </p>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-white/6">
          {runs.map((run, index) => (
            <RunRow key={run._id} run={run} index={index} />
          ))}
        </ul>
      )}
    </OverviewCard>
  );
}