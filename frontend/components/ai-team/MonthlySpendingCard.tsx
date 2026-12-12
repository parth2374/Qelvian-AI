import { Wallet } from "lucide-react";

import type { AgentKey } from "@/convex/agentCatalog";
import { Skeleton } from "@/components/ui/skeleton";
import {
  formatBudget,
  formatMoney,
  monthName,
  percentOf,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { AGENT_THEME } from "./agent-theme";
import UsageBar from "./UsageBar";

export type SpendingSummary = {
  month: string;
  spentCents: number;
  budgetCents: number;
  breakdown: {
    key: AgentKey;
    name: string;
    spentCents: number;
    budgetCents: number;
  }[];
  history: { month: string; spentCents: number }[];
};

// Straight-line projection. Hidden in the first days of a month (too noisy).
function projectedCents(month: string, spentCents: number) {
  const now = new Date();

  if (month !== now.toISOString().slice(0, 7) || spentCents <= 0) return null;

  const day = now.getUTCDate();
  if (day < 3) return null;

  const [year, mon] = month.split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(year, mon, 0)).getUTCDate();

  return Math.round((spentCents / day) * daysInMonth);
}

export default function MonthlySpendingCard({
  summary,
}: {
  summary: SpendingSummary | null | undefined;
}) {
  if (summary === undefined) {
    return <Skeleton className="h-64 rounded-2xl" />;
  }

  if (summary === null) return null;

  const percent = percentOf(summary.spentCents, summary.budgetCents);
  const projected = projectedCents(summary.month, summary.spentCents);
  const maxHistory = Math.max(1, ...summary.history.map((item) => item.spentCents));

  return (
    <div className="rounded-2xl border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Monthly spending</p>
          <p className="text-xs text-muted-foreground/70">
            {monthName(summary.month)}, all agents
          </p>
        </div>

        <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-violet-500/15 text-violet-400">
          <Wallet className="size-4" />
        </div>
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <p className="text-3xl font-semibold tracking-tight">
            {formatMoney(summary.spentCents)}
            <span className="ml-2 text-sm font-normal text-muted-foreground">
              of {formatBudget(summary.budgetCents)} budget
            </span>
          </p>

          <div className="mt-3">
            <UsageBar percent={percent} barClassName="bg-violet-500" />
          </div>

          <p className="mt-2 text-xs text-muted-foreground">
            {summary.spentCents > 0 && percent === 0 ? "<1" : percent}% used
            {projected !== null && (
              <>
                {" · "}
                <span
                  className={cn(
                    projected > summary.budgetCents && "text-red-400"
                  )}
                >
                  on pace for {formatMoney(projected)} this month
                </span>
              </>
            )}
          </p>

          <p className="mt-5 text-xs font-medium text-muted-foreground">
            By agent
          </p>

          <div className="mt-2 flex h-2 w-full overflow-hidden rounded-full bg-muted">
            {summary.spentCents > 0 &&
              summary.breakdown.map((item) => (
                <div
                  key={item.key}
                  className={AGENT_THEME[item.key].bar}
                  style={{
                    width: `${(item.spentCents / summary.spentCents) * 100}%`,
                  }}
                />
              ))}
          </div>

          <ul className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {summary.breakdown.map((item) => (
              <li
                key={item.key}
                className="flex items-center justify-between gap-2 text-sm"
              >
                <span className="flex min-w-0 items-center gap-2">
                  <span
                    className={cn(
                      "size-2.5 shrink-0 rounded-full",
                      AGENT_THEME[item.key].bar
                    )}
                  />
                  <span className="truncate">{item.name}</span>
                </span>

                <span className="shrink-0 text-muted-foreground">
                  {formatMoney(item.spentCents)}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">
            Last 6 months
          </p>

          <div className="mt-3 flex gap-2">
            {summary.history.map((item) => {
              const isCurrent = item.month === summary.month;

              return (
                <div
                  key={item.month}
                  className="flex min-w-0 flex-1 flex-col items-center gap-1.5"
                  title={`${monthName(item.month)}: ${formatMoney(item.spentCents)}`}
                >
                  <div className="flex h-20 w-full items-end">
                    <div
                      className={cn(
                        "w-full rounded-t-md",
                        isCurrent ? "bg-violet-500" : "bg-violet-500/35"
                      )}
                      style={{
                        height: `${Math.max(3, (item.spentCents / maxHistory) * 100)}%`,
                      }}
                    />
                  </div>

                  <span className="text-[11px] text-muted-foreground">
                    {monthName(item.month).slice(0, 3)}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}