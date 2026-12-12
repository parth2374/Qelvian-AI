"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ListTodo, Plus } from "lucide-react";
import type { FunctionReturnType } from "convex/server";

import { api } from "@/convex/_generated/api";
import {
  AGENT_STATE_META,
  COLUMNS,
  DUE_TONE_CLASS,
  PRIORITY_META,
  TYPE_META,
  dueInfo,
} from "@/lib/board";
import { cn } from "@/lib/utils";
import OverviewCard from "./OverviewCard";

export type UpcomingTask = NonNullable<
  FunctionReturnType<typeof api.dashboard.getOverview>
>["upcoming"][number];

const COLUMN_LABEL = Object.fromEntries(
  COLUMNS.map((column) => [column.key, column.label])
) as Record<string, string>;

function TaskRow({ task, index }: { task: UpcomingTask; index: number }) {
  const type = TYPE_META[task.type];
  const priority = PRIORITY_META[task.priority];
  const state = AGENT_STATE_META[task.agentState];
  const TypeIcon = type.icon;
  const PriorityIcon = priority.icon;
  const StateIcon = state.icon;
  const due = task.dueDate ? dueInfo(task.dueDate) : null;

  return (
    <motion.li
      initial={{ opacity: 0, x: -18 }}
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
        className="group relative flex items-center gap-3 px-5 py-3.5 transition-colors hover:bg-white/4"
      >
        {/* Accent bar that grows on hover */}
        <span
          aria-hidden
          className="absolute top-2.5 bottom-2.5 left-0 w-0.5 origin-center scale-y-0 rounded-full bg-blue-400 transition-transform duration-300 group-hover:scale-y-100"
        />

        <div
          className={cn(
            "flex size-9 shrink-0 items-center justify-center rounded-xl transition-transform duration-300 group-hover:scale-110",
            type.tile
          )}
          title={type.label}
        >
          <TypeIcon className="size-4" />
        </div>

        <div className="min-w-0 flex-1 transition-transform duration-300 group-hover:translate-x-0.5">
          <p className="truncate text-sm font-medium">{task.title}</p>

          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span className="font-mono">{task.key}</span>
            <span className="size-0.5 rounded-full bg-muted-foreground/60" />
            <span>{COLUMN_LABEL[task.column] ?? task.column}</span>
            {due && (
              <>
                <span className="size-0.5 rounded-full bg-muted-foreground/60" />
                <span className={DUE_TONE_CLASS[due.tone]}>{due.label}</span>
              </>
            )}
          </p>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {StateIcon && (
            <span
              title={state.label}
              className={cn(
                "flex size-6 items-center justify-center rounded-full",
                state.className
              )}
            >
              <StateIcon
                className={cn("size-3.5", state.spin && "animate-spin")}
              />
            </span>
          )}

          <span
            className={cn(
              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium",
              priority.chip
            )}
          >
            <PriorityIcon className="size-3" />
            {priority.label}
          </span>
        </div>
      </Link>
    </motion.li>
  );
}

export default function UpcomingTasks({
  tasks,
  totalOpen,
}: {
  tasks: UpcomingTask[];
  totalOpen: number;
}) {
  return (
    <OverviewCard
      title="Upcoming tasks"
      icon={ListTodo}
      iconClassName="bg-blue-500/15 text-blue-400"
      href="/dashboard/board"
      linkLabel="View board"
      delay={0.05}
      bodyClassName="flex flex-col"
    >
      {tasks.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-14 text-center">
          <motion.div
            animate={{ y: [0, -6, 0] }}
            transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
            className="flex size-12 items-center justify-center rounded-2xl bg-blue-500/10 text-blue-400"
          >
            <ListTodo className="size-6" />
          </motion.div>
          <div>
            <p className="text-sm font-medium">Nothing in the queue</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Add a task on the board and your AI team will pick it up.
            </p>
          </div>
          <Link
            href="/dashboard/board"
            className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3.5 py-1.5 text-xs font-medium transition-colors hover:bg-white/14"
          >
            <Plus className="size-3.5" />
            Create a task
          </Link>
        </div>
      ) : (
        <>
          <ul className="divide-y divide-white/6">
            {tasks.map((task, index) => (
              <TaskRow key={task._id} task={task} index={index} />
            ))}
          </ul>

          {totalOpen > tasks.length && (
            <Link
              href="/dashboard/board"
              className="mt-auto block border-t border-white/6 px-5 py-3 text-center text-xs text-muted-foreground transition-colors hover:bg-white/4 hover:text-foreground"
            >
              +{totalOpen - tasks.length} more open on the board
            </Link>
          )}
        </>
      )}
    </OverviewCard>
  );
}