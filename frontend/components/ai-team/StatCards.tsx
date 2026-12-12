import type { ReactNode } from "react";
import { Bot, Coins, type LucideIcon } from "lucide-react";

import { formatBudget, formatMoney, percentOf } from "@/lib/format";
import { cn } from "@/lib/utils";
import UsageBar from "./UsageBar";

function StatCard({
  label,
  icon: Icon,
  tileClassName,
  children,
}: {
  label: string;
  icon: LucideIcon;
  tileClassName: string;
  children: ReactNode;
}) {
  return (
    <div className="rounded-2xl border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted-foreground">{label}</p>

        <div
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl",
            tileClassName
          )}
        >
          <Icon className="size-4" />
        </div>
      </div>

      {children}
    </div>
  );
}

export default function StatCards({
  activeCount,
  totalCount,
  workingCount,
  creditsBalanceCents,
  creditsGrantedCents,
}: {
  activeCount: number;
  totalCount: number;
  workingCount: number;
  creditsBalanceCents: number;
  creditsGrantedCents: number;
}) {
  const creditsUsedPercent = percentOf(
    creditsGrantedCents - creditsBalanceCents,
    creditsGrantedCents
  );

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <StatCard
        label="Active agents"
        icon={Bot}
        tileClassName="bg-pink-500/15 text-pink-400"
      >
        <p className="mt-3 text-3xl font-semibold tracking-tight">
          {activeCount}
          <span className="ml-1 text-base font-normal text-muted-foreground">
            / {totalCount}
          </span>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {workingCount > 0
            ? `${workingCount} working now`
            : "None working right now"}
        </p>
      </StatCard>

      <StatCard
        label="Credits left"
        icon={Coins}
        tileClassName="bg-emerald-500/15 text-emerald-400"
      >
        <p className="mt-3 text-3xl font-semibold tracking-tight">
          {formatMoney(creditsBalanceCents)}
        </p>
        <div className="mt-2">
          <UsageBar percent={creditsUsedPercent} barClassName="bg-emerald-500" />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          of {formatBudget(creditsGrantedCents)} free credits
        </p>
      </StatCard>
    </div>
  );
}