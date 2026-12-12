"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  BellRing,
  Clock,
  Hourglass,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { FunctionReturnType } from "convex/server";

import { api } from "@/convex/_generated/api";
import { dueInfo } from "@/lib/board";
import { cn } from "@/lib/utils";
import OverviewCard from "./OverviewCard";

type AttentionItem = NonNullable<
  FunctionReturnType<typeof api.dashboard.getOverview>
>["attention"][number];

const REASON: Record<
  AttentionItem["reason"],
  { icon: LucideIcon; tile: string; label: string }
> = {
  failed: {
    icon: TriangleAlert,
    tile: "bg-red-500/15 text-red-400",
    label: "Run failed",
  },
  plan: {
    icon: Hourglass,
    tile: "bg-violet-500/15 text-violet-400",
    label: "Plan waiting for your approval",
  },
  review: {
    icon: Hourglass,
    tile: "bg-violet-500/15 text-violet-400",
    label: "Changes ready for your review",
  },
  overdue: {
    icon: Clock,
    tile: "bg-amber-500/15 text-amber-400",
    label: "Overdue",
  },
};

export default function NeedsAttention({ items }: { items: AttentionItem[] }) {
  return (
    <OverviewCard
      title="Needs attention"
      icon={BellRing}
      iconClassName="bg-red-500/15 text-red-400"
      href="/dashboard/board"
      linkLabel="Open board"
      delay={0.05}
      headerRight={
        items.length > 0 ? (
          <span className="relative flex size-5 items-center justify-center">
            <span className="absolute inset-0 animate-ping rounded-full bg-red-500/40" />
            <span className="relative flex size-5 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white">
              {items.length}
            </span>
          </span>
        ) : null
      }
      bodyClassName="flex flex-col"
    >
      {items.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-12 text-center">
          <div className="flex size-14 items-center justify-center rounded-full bg-emerald-500/10">
            <svg viewBox="0 0 24 24" className="size-7 text-emerald-400">
              <motion.path
                d="M5 12.5l4.5 4.5L19 7.5"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 0.7, delay: 0.4, ease: "easeOut" }}
              />
            </svg>
          </div>
          <div>
            <p className="text-sm font-medium">All clear</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Nothing is failed, overdue or waiting on you.
            </p>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-white/6">
          {items.map((item, index) => {
            const reason = REASON[item.reason];
            const Icon = reason.icon;
            const due = item.dueDate ? dueInfo(item.dueDate) : null;

            const detail =
              item.reason === "failed"
                ? (item.errorMessage ?? reason.label)
                : item.reason === "overdue" && due
                  ? due.label
                  : reason.label;

            return (
              <motion.li
                key={item._id}
                initial={{ opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{
                  type: "spring",
                  stiffness: 260,
                  damping: 26,
                  delay: 0.25 + index * 0.06,
                }}
              >
                <Link
                  href="/dashboard/board"
                  className="group flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-white/4"
                >
                  <div
                    className={cn(
                      "flex size-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110",
                      reason.tile
                    )}
                  >
                    <Icon className="size-4" />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{item.title}</p>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">
                      <span className="font-mono">{item.key}</span>
                      <span> · {detail}</span>
                    </p>
                  </div>

                  <span className="shrink-0 text-xs text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                    Open
                  </span>
                </Link>
              </motion.li>
            );
          })}
        </ul>
      )}
    </OverviewCard>
  );
}