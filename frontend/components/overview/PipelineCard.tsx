"use client";

import { motion } from "framer-motion";
import { Workflow } from "lucide-react";

import { COLUMNS } from "@/lib/board";
import { percentOf } from "@/lib/format";
import { cn } from "@/lib/utils";
import AnimatedNumber from "./AnimatedNumber";
import OverviewCard from "./OverviewCard";

const RADIUS = 42;

export default function PipelineCard({
  pipeline,
  doneTotal,
  totalTasks,
}: {
  pipeline: Record<string, number>;
  doneTotal: number;
  totalTasks: number;
}) {
  const percent = percentOf(doneTotal, totalTasks);

  return (
    <OverviewCard
      title="Board pipeline"
      icon={Workflow}
      iconClassName="bg-violet-500/15 text-violet-400"
      href="/dashboard/board"
      linkLabel="Open"
      delay={0.12}
      bodyClassName="flex flex-col gap-5 p-5"
    >
      {/* Completion ring */}
      <div className="flex items-center gap-5">
        <div className="relative size-28 shrink-0">
          <svg viewBox="0 0 100 100" className="size-full -rotate-90">
            <defs>
              <linearGradient id="pipeline-ring" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#34d399" />
                <stop offset="100%" stopColor="#38bdf8" />
              </linearGradient>
            </defs>

            <circle
              cx="50"
              cy="50"
              r={RADIUS}
              fill="none"
              stroke="rgba(255,255,255,0.08)"
              strokeWidth="9"
            />
            <motion.circle
              cx="50"
              cy="50"
              r={RADIUS}
              fill="none"
              stroke="url(#pipeline-ring)"
              strokeWidth="9"
              strokeLinecap="round"
              initial={{ pathLength: 0 }}
              animate={{ pathLength: totalTasks > 0 ? percent / 100 : 0 }}
              transition={{ duration: 1.4, ease: "easeOut", delay: 0.4 }}
            />
          </svg>

          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-semibold tabular-nums">
              <AnimatedNumber value={percent} delay={0.4} duration={1.4} />
              <span className="text-sm text-muted-foreground">%</span>
            </span>
            <span className="text-[10px] tracking-wider text-muted-foreground uppercase">
              Done
            </span>
          </div>
        </div>

        <div className="min-w-0">
          <p className="text-sm font-medium">
            {doneTotal} of {totalTasks} task{totalTasks === 1 ? "" : "s"}{" "}
            finished
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {totalTasks === 0
              ? "Create your first task to get started."
              : doneTotal === totalTasks
                ? "Everything on the board is done."
                : `${totalTasks - doneTotal} still moving through the pipeline.`}
          </p>
        </div>
      </div>

      {/* One row per board column */}
      <ul className="space-y-3">
        {COLUMNS.map((column, index) => {
          const count = pipeline[column.key] ?? 0;
          const share = percentOf(count, totalTasks);

          return (
            <motion.li
              key={column.key}
              initial={{ opacity: 0, x: -12 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 + index * 0.07 }}
            >
              <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                <span className="flex items-center gap-2 text-muted-foreground">
                  <span className={cn("size-2 rounded-full", column.dot)} />
                  {column.label}
                </span>
                <span className="font-medium tabular-nums">{count}</span>
              </div>

              <div className="h-1.5 overflow-hidden rounded-full bg-white/8">
                <motion.div
                  className={cn("h-full origin-left rounded-full", column.dot)}
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{
                    duration: 0.9,
                    ease: "easeOut",
                    delay: 0.4 + index * 0.08,
                  }}
                  style={{ width: `${Math.max(share, count > 0 ? 4 : 0)}%` }}
                />
              </div>
            </motion.li>
          );
        })}
      </ul>
    </OverviewCard>
  );
}