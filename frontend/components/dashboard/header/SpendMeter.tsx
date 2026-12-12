"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { Wallet } from "lucide-react";

import AnimatedNumber from "@/components/overview/AnimatedNumber";
import { cn } from "@/lib/utils";
import type { HeaderSummary } from "./types";

const EASE = [0.22, 1, 0.36, 1] as const;

function money(dollars: number) {
  return `$${dollars.toFixed(2)}`;
}

export default function SpendMeter({
  summary,
  className,
}: {
  summary: HeaderSummary;
  className?: string;
}) {
  const reduce = useReducedMotion();

  const { spentCents, budgetCents } = summary.spend;
  const balanceCents = summary.balanceCents;

  const rawPct = budgetCents > 0 ? (spentCents / budgetCents) * 100 : 0;
  const pct = spentCents > 0 ? Math.min(100, Math.max(rawPct, 3)) : 0;

  const barTone =
    rawPct >= 90
      ? "bg-linear-to-r from-red-500 to-orange-400"
      : rawPct >= 70
        ? "bg-linear-to-r from-amber-400 to-orange-300"
        : "bg-linear-to-r from-emerald-400 to-cyan-300";

  return (
    <div className={cn("items-center gap-2", className)}>
      {/* Monthly spend */}
      <motion.div
        whileHover={{ y: -1 }}
        transition={{ type: "spring", stiffness: 400, damping: 22 }}
      >
        <Link
          href="/dashboard/ai-team"
          title={`Spent this month: ${money(spentCents / 100)} of ${money(
            budgetCents / 100
          )} agent budget`}
          className="flex h-9 w-40 flex-col justify-center gap-1.5 rounded-xl border border-white/10 bg-white/4 px-3 outline-none transition-colors hover:border-white/20 hover:bg-white/[0.07] focus-visible:ring-2 focus-visible:ring-white/30"
        >
          <div className="flex items-center justify-between text-[10px] leading-none">
            <span className="text-white/45">This month</span>

            <span className="font-semibold tabular-nums text-white">
              <AnimatedNumber value={spentCents / 100} format={money} />
              {budgetCents > 0 && (
                <span className="font-normal text-white/35">
                  {" "}
                  / {money(budgetCents / 100)}
                </span>
              )}
            </span>
          </div>

          <div className="relative h-1.5 overflow-hidden rounded-full bg-white/10">
            <motion.div
              className={cn("relative h-full overflow-hidden rounded-full", barTone)}
              initial={{ width: reduce ? `${pct}%` : 0 }}
              animate={{ width: `${pct}%` }}
              transition={{ duration: 1, ease: EASE }}
            >
              {!reduce && pct > 0 && (
                <motion.span
                  aria-hidden
                  className="absolute inset-y-0 left-0 w-5 -skew-x-12 bg-white/50 blur-[2px]"
                  initial={{ x: "-120%" }}
                  animate={{ x: "700%" }}
                  transition={{
                    duration: 1.6,
                    ease: "easeInOut",
                    repeat: Infinity,
                    repeatDelay: 1.8,
                  }}
                />
              )}
            </motion.div>
          </div>
        </Link>
      </motion.div>

      {/* Credits balance (extra wide screens only) */}
      {balanceCents !== null && (
        <motion.div
          initial={reduce ? false : { opacity: 0, x: 12 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.4, ease: EASE, delay: 0.15 }}
          title="Remaining credits"
          className="hidden h-9 items-center gap-2 rounded-xl border border-white/10 bg-white/4 px-3 text-xs font-semibold tabular-nums text-white/85 2xl:flex"
        >
          <Wallet className="size-3.5 text-orange-300" />
          <AnimatedNumber value={balanceCents / 100} format={money} />
        </motion.div>
      )}
    </div>
  );
}