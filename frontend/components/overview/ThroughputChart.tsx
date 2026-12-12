"use client";

import { motion } from "framer-motion";
import { ChartColumn } from "lucide-react";

import { cn } from "@/lib/utils";
import AnimatedNumber from "./AnimatedNumber";
import OverviewCard from "./OverviewCard";

export type WeekDay = {
  dayStart: number;
  created: number;
  completed: number;
  prsOpened: number;
};

const SERIES = [
  {
    key: "created",
    label: "Created",
    bar: "from-blue-400 to-blue-600",
    dot: "bg-blue-500",
  },
  {
    key: "completed",
    label: "Completed",
    bar: "from-emerald-400 to-emerald-600",
    dot: "bg-emerald-500",
  },
  {
    key: "prsOpened",
    label: "PRs opened",
    bar: "from-violet-400 to-violet-600",
    dot: "bg-violet-500",
  },
] as const;

function tooltipPosition(index: number, count: number) {
  if (index <= 1) return "left-0";
  if (index >= count - 2) return "right-0";
  return "left-1/2 -translate-x-1/2";
}

export default function ThroughputChart({ weekly }: { weekly: WeekDay[] }) {
  const highest = Math.max(
    ...weekly.flatMap((day) => [day.created, day.completed, day.prsOpened]),
    0
  );
  // Round the top of the chart up to an even number so the grid looks tidy.
  const top = highest <= 4 ? 4 : Math.ceil(highest / 2) * 2;
  const ticks = [top, top / 2, 0];

  const totals = {
    created: weekly.reduce((sum, day) => sum + day.created, 0),
    completed: weekly.reduce((sum, day) => sum + day.completed, 0),
    prsOpened: weekly.reduce((sum, day) => sum + day.prsOpened, 0),
  };

  const isEmpty = highest === 0;
  const todayStart = weekly[weekly.length - 1]?.dayStart;

  return (
    <OverviewCard
      title="Last 7 days"
      icon={ChartColumn}
      iconClassName="bg-blue-500/15 text-blue-400"
      delay={0.05}
      bodyClassName="flex flex-col gap-5 p-5"
    >
      {/* Totals */}
      <div className="grid grid-cols-3 gap-3">
        {SERIES.map((series, index) => (
          <div
            key={series.key}
            className="rounded-xl border border-white/6 bg-white/3 px-3 py-2.5"
          >
            <p className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              <span className={cn("size-2 rounded-full", series.dot)} />
              {series.label}
            </p>
            <p className="mt-1 text-xl font-semibold tabular-nums">
              <AnimatedNumber
                value={totals[series.key]}
                delay={0.2 + index * 0.1}
              />
            </p>
          </div>
        ))}
      </div>

      {/* Chart */}
      <div className="flex gap-3">
        <div
          className="flex h-48 w-6 shrink-0 flex-col justify-between text-right text-[10px] text-muted-foreground/70 tabular-nums"
          aria-hidden
        >
          {ticks.map((tick) => (
            <span key={tick} className="leading-none">
              {tick}
            </span>
          ))}
        </div>

        <div className="relative min-w-0 flex-1">
          {/* Grid lines */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 flex h-48 flex-col justify-between"
            aria-hidden
          >
            {ticks.map((tick) => (
              <span key={tick} className="h-px w-full bg-white/6" />
            ))}
          </div>

          <div className="relative flex h-48 items-end gap-2 sm:gap-3">
            {weekly.map((day, dayIndex) => {
              return (
                <div
                  key={day.dayStart}
                  className="group relative flex h-full flex-1 items-end justify-center gap-0.5 rounded-lg px-0.5 transition-colors hover:bg-white/4 sm:gap-1"
                >
                  {SERIES.map((series, seriesIndex) => {
                    const value = day[series.key];

                    return (
                      <motion.div
                        key={series.key}
                        initial={{ scaleY: 0 }}
                        animate={{ scaleY: 1 }}
                        transition={{
                          type: "spring",
                          stiffness: 140,
                          damping: 18,
                          delay: 0.3 + dayIndex * 0.07 + seriesIndex * 0.04,
                        }}
                        style={{
                          height: value === 0 ? "3px" : `${(value / top) * 100}%`,
                          transformOrigin: "bottom",
                        }}
                        className={cn(
                          "w-full max-w-4 rounded-t-md bg-linear-to-t",
                          series.bar,
                          value === 0 && "opacity-25"
                        )}
                      />
                    );
                  })}

                  {/* Tooltip */}
                  <div
                    className={cn(
                      "pointer-events-none absolute top-1 z-10 w-32 rounded-lg border border-white/10 bg-popover px-3 py-2 text-xs opacity-0 shadow-xl transition-opacity duration-150 group-hover:opacity-100",
                      tooltipPosition(dayIndex, weekly.length)
                    )}
                  >
                    <p className="mb-1 font-medium">
                      {new Date(day.dayStart).toLocaleDateString("en-US", {
                        weekday: "long",
                      })}
                    </p>
                    {SERIES.map((series) => (
                      <p
                        key={series.key}
                        className="flex items-center justify-between gap-2 text-muted-foreground"
                      >
                        <span className="flex items-center gap-1.5">
                          <span
                            className={cn("size-1.5 rounded-full", series.dot)}
                          />
                          {series.label}
                        </span>
                        <span className="font-medium text-foreground tabular-nums">
                          {day[series.key]}
                        </span>
                      </p>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Day labels */}
          <div className="mt-2 flex gap-2 sm:gap-3">
            {weekly.map((day) => {
              const isToday = day.dayStart === todayStart;

              return (
                <span
                  key={day.dayStart}
                  className={cn(
                    "flex-1 text-center text-[11px]",
                    isToday
                      ? "font-semibold text-foreground"
                      : "text-muted-foreground"
                  )}
                >
                  {isToday
                    ? "Today"
                    : new Date(day.dayStart).toLocaleDateString("en-US", {
                        weekday: "short",
                      })}
                </span>
              );
            })}
          </div>

          {isEmpty && (
            <p className="mt-3 text-center text-xs text-muted-foreground">
              No activity in the last 7 days yet.
            </p>
          )}
        </div>
      </div>
    </OverviewCard>
  );
}