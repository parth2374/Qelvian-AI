"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { RefreshCw, Search, X } from "lucide-react";
import NewMenu from "./NewMenu";
import NewTaskDialog from "./NewTaskDialog";
import {
  BUSY_STATES,
  type BoardColumn as ColumnKey,
  type TaskType,
} from "@/convex/boardCatalog";
import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  BOARD_GRID_CLASS,
  COLUMNS,
  TYPE_FILTERS,
  matchesFilters,
  type BoardTask,
  type TypeFilter,
} from "@/lib/board";
import { cn } from "@/lib/utils";
import BoardColumn from "./BoardColumn";
import { useBoardRunner } from "@/hooks/use-board-runner";
import { useReplaceActiveRun } from "@/hooks/use-replace-active-run";
import TaskDetailDialog from "./TaskDetailDialog";
import ReviewChangesDialog from "./ReviewChangesDialog";
import type { Id } from "@/convex/_generated/dataModel";
import AgentPipelineDock, {
  type AgentStatus,
  type DockTask,
} from "./AgentPipelineDock";

const DOCK_AGENT_INDEX = {
  researcher: 0,
  developer: 1,
  tester: 2,
  reviewer: 3,
} as const;

const DOCK_START_INDEX = {
  research: 0,
  development: 1,
  testing: 2,
  review: 3,
} as const;

const DOCK_COLUMN_INDEX: Record<ColumnKey, number> = {
  todo: 0,
  in_development: 1,
  testing: 2,
  in_review: 3,
  done: 3,
};

function buildDockTask(task: BoardTask): DockTask {
  // Agents before the start stage were skipped, so they stay idle.
  const first = task.startStage ? DOCK_START_INDEX[task.startStage] : 0;

  let statusAt: (i: number) => AgentStatus = () => "idle";

  switch (task.agentState) {
    case "starting":
    case "running":
    case "awaiting_plan": {
      const active = task.activeAgent
        ? DOCK_AGENT_INDEX[task.activeAgent]
        : first;

      statusAt = (i) =>
        i < first ? "idle" : i < active ? "done" : i === active ? "running" : "idle";
      break;
    }

    case "awaiting_review":
    case "completed":
      statusAt = (i) => (i < first ? "idle" : "done");
      break;

    case "failed": {
      // The failed run clears activeAgent, so use the column the card stopped in.
      const failedAt = Math.max(DOCK_COLUMN_INDEX[task.column], first);

      statusAt = (i) =>
        i < first ? "idle" : i < failedAt ? "done" : i === failedAt ? "failed" : "idle";
      break;
    }
  }

  return {
    key: task.key,
    title: task.title,
    prNumber: task.prNumber ?? null,
    awaitingReview: task.agentState === "awaiting_review",
    stages: [
      { id: "analyst", status: statusAt(0) },
      { id: "developer", status: statusAt(1) },
      { id: "tester", status: statusAt(2) },
      { id: "reviewer", status: statusAt(3) },
    ],
  };
}

export default function BoardView() {
  const board = useQuery(api.board.listBoard);
  const deleteTask = useMutation(api.board.deleteTask);
  const moveTask = useMutation(api.board.moveTask);
  const runner = useBoardRunner(board);
  const replaceActiveRun = useReplaceActiveRun();
  const [filter, setFilter] = useState<TypeFilter>("all");
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [openId, setOpenId] = useState<Id<"boardTasks"> | null>(null);
  const [reviewId, setReviewId] = useState<Id<"boardTasks"> | null>(null);
  const [creating, setCreating] = useState<{
    type: TaskType;
    column: ColumnKey;
  } | null>(null);

  const tasksByColumn = useMemo(() => {
    const groups = new Map<string, BoardTask[]>(
      COLUMNS.map((column) => [column.key, []])
    );

    for (const task of board?.tasks ?? []) {
      if (matchesFilters(task, filter, search)) {
        groups.get(task.column)?.push(task);
      }
    }

    return groups;
  }, [board?.tasks, filter, search]);

  // Live task for the review dialog, so it follows the card as agents move it.
  const reviewTask = reviewId
    ? (board?.tasks.find((task) => task._id === reviewId) ?? null)
    : null;

  // Highest priority first, because the list is already sorted.
  const waitingForReview = board?.tasks.filter((task) => task.agentState === "awaiting_review") ?? [];

  const activeTask = board?.tasks.find((task) => BUSY_STATES.includes(task.agentState)) ?? null;
  const queuedTasks = board?.tasks.filter((task) => task.agentState === "queued") ?? [];

  const dockTask = useMemo(() => {
    const tasks = board?.tasks ?? [];

    const current =
      tasks.find((task) => BUSY_STATES.includes(task.agentState)) ??
      [...tasks]
        .filter(
          (task) =>
            task.agentState === "completed" || task.agentState === "failed"
        )
        .sort((a, b) => b.updatedAt - a.updatedAt)[0];

    return current ? buildDockTask(current) : null;
  }, [board?.tasks]);

  // Stop the running card and start `task` instead.
  async function handleRunNow(task: BoardTask) {
    if (!activeTask || activeTask._id === task._id) return;

    const ok = window.confirm(
      `Stop ${activeTask.key} “${activeTask.title}” and run ${task.key} instead?\n\n` +
        `${activeTask.key} goes back to Todo and will not restart on its own.`
    );

    if (!ok) return;

    try {
      setError(null);
      await replaceActiveRun(task._id);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not switch.");
    }
  }

  async function handleMove(task: BoardTask, column: ColumnKey) {
    if (task.column === column) return;

    try {
      setError(null);
      await moveTask({ taskId: task._id, column });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not move.");
    }
  }

  function handleDropTask(taskId: string, column: ColumnKey) {
    const task = board?.tasks.find((item) => item._id === taskId);

    if (task) void handleMove(task, column);
  }

  function openReview(taskId: Id<"boardTasks">) {
    setOpenId(null); // close the detail dialog first
    setReviewId(taskId);
  }

  async function handleDelete(task: BoardTask) {
    if (!window.confirm(`Delete ${task.key} “${task.title}”?`)) {
      return;
    }

    try {
      setError(null);
      await deleteTask({ taskId: task._id });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not delete.");
    }
  }

  function handleRefresh() {
    runner.retry();
    setRefreshing(true);
    window.setTimeout(() => setRefreshing(false), 700);
  }

  return (
    <div className="mx-auto flex w-full min-w-0 max-w-400 flex-col gap-5 pb-44 sm:pb-48">
      {/* Heading */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Board
          </h1>

          <p className="mt-1 text-sm text-muted-foreground">
            {board?.workspace.repositoryFullName ? (
              <>
                Issues from{" "}
                <span className="font-mono text-foreground">
                  {board.workspace.repositoryFullName}
                </span>{" "}
                appear here automatically.{" "}
              </>
            ) : (
              "Tasks for this workspace appear here. "
            )}
            Drag cards between columns: the agent of that column picks the
            card up.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="lg" onClick={handleRefresh}>
            <RefreshCw className={cn(refreshing && "animate-spin")} />
            Refresh
          </Button>

          <NewMenu onSelect={(type) => setCreating({ type, column: "todo" })} />
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />

          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search by title, key or #issue"
            className="h-9 pr-8 pl-8"
            aria-label="Search tasks"
          />

          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute top-1/2 right-2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <div
          className="inline-flex w-full items-center rounded-xl border bg-card p-1 sm:w-auto"
          role="tablist"
          aria-label="Filter by type"
        >
          {TYPE_FILTERS.map((item) => (
            <button
              key={item.key}
              type="button"
              role="tab"
              aria-selected={filter === item.key}
              onClick={() => setFilter(item.key)}
              className={cn(
                "flex-1 rounded-lg px-3 py-1 text-sm transition-colors sm:flex-none",
                filter === item.key
                  ? "bg-blue-500/15 font-medium text-blue-400"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
          <span className="min-w-0 flex-1">{error}</span>

          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      {runner.error && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300">
          <span className="min-w-0 flex-1">
            The AI team could not start the next task: {runner.error} Fix it, then press Refresh to continue the queue.
          </span>
        </div>
      )}

      {runner.waiting && (
        <div className="flex items-start gap-2 rounded-xl border border-slate-500/30 bg-slate-500/10 px-3 py-2 text-sm text-slate-300">
          <span className="min-w-0 flex-1">
            Waiting to start the next task. {runner.waiting}
          </span>
        </div>
      )}

      {activeTask &&
        activeTask.agentState !== "awaiting_review" &&
        queuedTasks.length > 0 && (
          <div className="flex flex-col gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300 sm:flex-row sm:items-center">
            <span className="min-w-0 flex-1">
              The AI team is working on {activeTask.key}.{" "}
              {queuedTasks.length === 1
                ? `${queuedTasks[0].key} is waiting in the queue.`
                : `${queuedTasks.length} tasks are waiting in the queue.`}
            </span>

            <Button
              size="sm"
              variant="outline"
              onClick={() => handleRunNow(queuedTasks[0])}
            >
              Stop {activeTask.key} and run {queuedTasks[0].key}
            </Button>
          </div>
      )}

      {waitingForReview.length > 0 && (
        <div className="flex flex-col gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 px-3 py-2 text-sm text-violet-300 sm:flex-row sm:items-center">
          <span className="min-w-0 flex-1">
            {waitingForReview.length === 1
              ? `${waitingForReview[0].key} is ready for your review.`
              : `${waitingForReview.length} tasks are ready for your review.`}
          </span>

          <Button size="sm" onClick={() => openReview(waitingForReview[0]._id)}>
            Review changes
          </Button>
        </div>
      )}

      {/* Columns */}
      {board === null ? (
        <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
          No active workspace selected.
        </div>
      ) : board === undefined ? (
        <div className={BOARD_GRID_CLASS}>
          {COLUMNS.map((column) => (
            <Skeleton key={column.key} className="h-72 rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className={BOARD_GRID_CLASS}>
          {COLUMNS.map((column) => (
            <BoardColumn
              key={column.key}
              column={column}
              tasks={tasksByColumn.get(column.key) ?? []}
              onDelete={handleDelete}
              onAdd={() => setCreating({ type: "issue", column: column.key })}
              onOpen={(task) => setOpenId(task._id)}
              onReview={(task) => openReview(task._id)}
              onMove={handleMove}
              onDropTask={handleDropTask}
            />
          ))}
        </div>
      )}

      {creating && (
        <NewTaskDialog
          initialType={creating.type}
          initialColumn={creating.column}
          onClose={() => setCreating(null)}
        />
      )}

      {openId && (
        <TaskDetailDialog
          taskId={openId}
          activeTask={activeTask}
          onClose={() => setOpenId(null)}
          onReview={openReview}
        />
      )}

      {reviewTask && (
        <ReviewChangesDialog
          key={reviewTask._id}
          task={reviewTask}
          onClose={() => setReviewId(null)}
        />
      )}

      <AgentPipelineDock task={dockTask} />
    </div>
  );
}