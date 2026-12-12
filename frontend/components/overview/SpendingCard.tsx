"use client";

import { useQuery } from "convex/react";
import { motion } from "framer-motion";
import { Wallet } from "lucide-react";

import { api } from "@/convex/_generated/api";
import { AGENT_THEME } from "@/components/ai-team/agent-theme";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatBudget,
  formatMoney,
  monthName,
  percentOf,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import AnimatedNumber from "./AnimatedNumber";
import OverviewCard from "./OverviewCard";

// Bar color gets warmer the closer the month gets to the budget.
function budgetTone(percent: number) {
  if (percent >= 90) return "from-red-500 to-orange-400";
  if (percent >= 70) return "from-amber-500 to-yellow-400";
  return "from-blue-500 to-cyan-400";
}

export default function SpendingCard() {
  const spending = useQuery(api.agents.getSpendingSummary);
  const team = useQuery(api.agents.getTeamOverview);

  const credits = team?.credits ?? null;

  return (
    <OverviewCard
      title="Spending & credits"
      icon={Wallet}
      iconClassName="bg-emerald-500/15 text-emerald-400"
      href="/dashboard/ai-team"
      linkLabel="Details"
      delay={0.05}
      bodyClassName="flex flex-col gap-5 p-5"
    >
      {spending === undefined ? (
        <>
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-24 w-full" />
        </>
      ) : spending === null ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          Select a workspace to see spending.
        </p>
      ) : (
        (() => {
          const percent = percentOf(spending.spentCents, spending.budgetCents);
          const maxHistory = Math.max(
            1,
            ...spending.history.map((item) => item.spentCents)
          );
          const creditsPercent = credits
            ? percentOf(credits.balanceCents, credits.totalGrantedCents)
            : 0;

          return (
            <>
              {/* This month */}
              <div>
                <p className="text-xs text-muted-foreground">
                  Spent in {monthName(spending.month)}
                </p>
                <p className="mt-1 flex items-baseline gap-2">
                  <span className="text-3xl font-semibold tracking-tight tabular-nums">
                    <AnimatedNumber
                      value={spending.spentCents}
                      format={(cents) => formatMoney(cents)}
                      delay={0.2}
                    />
                  </span>
                  <span className="text-sm text-muted-foreground">
                    of {formatBudget(spending.budgetCents)} budget
                  </span>
                </p>

                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/8">
                  <motion.div
                    className={cn(
                      "h-full origin-left rounded-full bg-linear-to-r",
                      budgetTone(percent)
                    )}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 1, ease: "easeOut", delay: 0.4 }}
                    style={{ width: `${Math.min(percent, 100)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {percent}% of the monthly budget used
                </p>
              </div>

              {/* Split by agent */}
              {spending.spentCents > 0 && (
                <div>
                  <motion.div
                    className="flex h-2 origin-left overflow-hidden rounded-full bg-white/8"
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ duration: 0.9, ease: "easeOut", delay: 0.5 }}
                  >
                    {spending.breakdown.map((agent) => (
                      <span
                        key={agent.key}
                        className={AGENT_THEME[agent.key].bar}
                        style={{
                          width: `${(agent.spentCents / spending.spentCents) * 100}%`,
                        }}
                      />
                    ))}
                  </motion.div>

                  <ul className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
                    {spending.breakdown.map((agent) => (
                      <li
                        key={agent.key}
                        className="flex items-center gap-1.5 text-[11px] text-muted-foreground"
                      >
                        <span
                          className={cn(
                            "size-2 rounded-full",
                            AGENT_THEME[agent.key].bar
                          )}
                        />
                        {agent.name}
                        <span className="font-medium text-foreground tabular-nums">
                          {formatMoney(agent.spentCents)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 6 month history */}
              <div>
                <p className="mb-2 text-xs text-muted-foreground">
                  Last 6 months
                </p>
                <div className="flex h-20 items-end gap-2">
                  {spending.history.map((item, index) => {
                    const isCurrent = index === spending.history.length - 1;

                    return (
                      <div
                        key={item.month}
                        className="group relative flex h-full flex-1 flex-col items-center justify-end gap-1"
                      >
                        <span className="pointer-events-none absolute -top-5 rounded bg-popover px-1.5 py-0.5 text-[10px] whitespace-nowrap opacity-0 shadow transition-opacity group-hover:opacity-100">
                          {formatMoney(item.spentCents)}
                        </span>
                        <motion.div
                          className={cn(
                            "w-full origin-bottom rounded-t-md",
                            isCurrent
                              ? "bg-linear-to-t from-blue-600 to-cyan-400"
                              : "bg-white/15 group-hover:bg-white/25"
                          )}
                          initial={{ scaleY: 0 }}
                          animate={{ scaleY: 1 }}
                          transition={{
                            type: "spring",
                            stiffness: 140,
                            damping: 18,
                            delay: 0.5 + index * 0.07,
                          }}
                          style={{
                            height: `${Math.max((item.spentCents / maxHistory) * 100, 4)}%`,
                          }}
                        />
                        <span
                          className={cn(
                            "text-[10px]",
                            isCurrent
                              ? "font-semibold text-foreground"
                              : "text-muted-foreground"
                          )}
                        >
                          {monthName(item.month).slice(0, 3)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Credits */}
              {credits && (
                <div className="rounded-xl border border-white/6 bg-white/3 p-3.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Credits left</span>
                    <span className="font-semibold tabular-nums">
                      {formatMoney(credits.balanceCents)}
                      <span className="font-normal text-muted-foreground">
                        {" "}
                        / {formatMoney(credits.totalGrantedCents)}
                      </span>
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/8">
                    <motion.div
                      className={cn(
                        "h-full origin-left rounded-full bg-linear-to-r",
                        creditsPercent <= 10
                          ? "from-red-500 to-orange-400"
                          : "from-emerald-500 to-teal-400"
                      )}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 1, ease: "easeOut", delay: 0.7 }}
                      style={{ width: `${creditsPercent}%` }}
                    />
                  </div>
                </div>
              )}
            </>
          );
        })()
      )}
    </OverviewCard>
  );
}