"use client";

import { useState } from "react";
import {
  ArrowRightLeft,
  CalendarDays,
  ClipboardCheck,
  Coins,
  Ellipsis,
  Eye,
  GitPullRequest,
  Trash2,
} from "lucide-react";

import { AGENT_THEME } from "@/components/ai-team/agent-theme";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AGENT_STATE_META,
  COLUMNS,
  DRAG_TYPE,
  DUE_TONE_CLASS,
  PRIORITY_META,
  TYPE_META,
  dueInfo,
  type BoardTask,
} from "@/lib/board";
import { formatCost, formatTokens } from "@/lib/format";
import { BUSY_STATES, type BoardColumn } from "@/convex/boardCatalog";
import { cn } from "@/lib/utils";

export default function TaskCard({
  task,
  onDelete,
  onOpen,
  onReview,
  onMove,
}: {
  task: BoardTask;
  onDelete: (task: BoardTask) => void;
  onOpen: (task: BoardTask) => void;
  onReview: (task: BoardTask) => void;
  onMove: (task: BoardTask, column: BoardColumn) => void;
}) {
  const [dragging, setDragging] = useState(false);

  const type = TYPE_META[task.type];
  const TypeIcon = type.icon;

  const priority = PRIORITY_META[task.priority];
  const PriorityIcon = priority.icon;

  const state = AGENT_STATE_META[task.agentState];
  const StateIcon = state.icon;

  const due = task.dueDate
    ? dueInfo(task.dueDate, task.column === "done")
    : null;

  const agent = task.activeAgent ? AGENT_THEME[task.activeAgent] : null;
  const AgentIcon = agent?.icon;

  const busy = BUSY_STATES.includes(task.agentState);
  const needsReview = task.agentState === "awaiting_review";

  return (
    <div
      role="button"
      tabIndex={0}
      aria-label={`Open ${task.key}: ${task.title}`}
      draggable={!busy}
      onClick={() => onOpen(task)}
      onKeyDown={(event) => {
        // Ignore keys pressed inside the menu or on the PR link.
        if (event.target !== event.currentTarget) return;

        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          onOpen(task);
        }
      }}
      onDragStart={(event) => {
        event.dataTransfer.setData(DRAG_TYPE, task._id);
        event.dataTransfer.effectAllowed = "move";
        setDragging(true);
      }}
      onDragEnd={() => setDragging(false)}
      className={cn(
        "group rounded-xl border bg-card p-3 text-card-foreground shadow-xs transition-colors outline-none",
        "hover:border-foreground/20 focus-visible:ring-3 focus-visible:ring-ring/50",
        busy ? "cursor-pointer" : "cursor-grab active:cursor-grabbing",
        dragging && "opacity-40"
      )}
    >
      <div className="flex items-center gap-2">
        <span
          className={cn(
            "grid size-6 shrink-0 place-items-center rounded-md",
            type.tile
          )}
          title={type.label}
        >
          <TypeIcon className="size-3.5" />
        </span>

        <span className="truncate font-mono text-xs text-muted-foreground">
          {task.key}
        </span>

        {/* Stops clicks inside the menu from opening the card. */}
        <div
          className="ml-auto flex items-center gap-1"
          onClick={(event) => event.stopPropagation()}
        >
          {StateIcon && (
            <span
              className={cn(
                "grid size-6 place-items-center rounded-full",
                state.className
              )}
              title={state.label}
            >
              <StateIcon
                className={cn("size-3.5", state.spin && "animate-spin")}
              />
            </span>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  aria-label={`Actions for ${task.key}`}
                />
              }
            >
              <Ellipsis />
            </DropdownMenuTrigger>

            {/* The menu is portaled, but React clicks still bubble to the card. */}
            <DropdownMenuContent
              align="end"
              className="min-w-44"
              onClick={(event) => event.stopPropagation()}
            >
              <DropdownMenuItem onClick={() => onOpen(task)}>
                <Eye />
                Open details
              </DropdownMenuItem>

              {needsReview && (
                <DropdownMenuItem onClick={() => onReview(task)}>
                  <ClipboardCheck />
                  Review changes
                </DropdownMenuItem>
              )}

              <DropdownMenuSub>
                <DropdownMenuSubTrigger disabled={busy}>
                  <ArrowRightLeft className="size-4" />
                  Move to
                </DropdownMenuSubTrigger>

                <DropdownMenuSubContent>
                  {COLUMNS.filter((column) => column.key !== task.column).map(
                    (column) => (
                      <DropdownMenuItem
                        key={column.key}
                        onClick={() => onMove(task, column.key)}
                      >
                        <span
                          className={cn("size-2 rounded-full", column.dot)}
                        />
                        {column.label}
                      </DropdownMenuItem>
                    )
                  )}
                </DropdownMenuSubContent>
              </DropdownMenuSub>

              <DropdownMenuItem
                variant="destructive"
                disabled={busy}
                onClick={() => onDelete(task)}
              >
                <Trash2 />
                Delete
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <p className="mt-2 line-clamp-2 text-sm font-medium leading-snug">
        {task.title}
      </p>

      {task.agentState === "failed" && task.errorMessage && (
        <p className="mt-1.5 line-clamp-2 text-xs text-red-400">
          {task.errorMessage}
        </p>
      )}

      {task.agentState === "completed" && task.resultSummary && (
        <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">
          {task.resultSummary.split("\n")[1] ?? task.resultSummary}
        </p>
      )}

      {needsReview && (
        <Button
          size="xs"
          variant="secondary"
          className="mt-2.5 w-full"
          onClick={(event) => {
            event.stopPropagation();
            onReview(task);
          }}
        >
          <ClipboardCheck />
          Review changes
        </Button>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5">
        <span
          className={cn(
            "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium",
            priority.chip
          )}
        >
          <PriorityIcon className="size-3" />
          {priority.label}
        </span>

        {due && (
          <span
            className={cn(
              "inline-flex items-center gap-1 text-xs",
              DUE_TONE_CLASS[due.tone]
            )}
          >
            <CalendarDays className="size-3" />
            {due.label}
          </span>
        )}

        {task.estimate !== undefined && (
          <span className="rounded-md bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
            {task.estimate} pt{task.estimate === 1 ? "" : "s"}
          </span>
        )}

        {task.costCents !== undefined && task.costCents > 0 && (
          <span
            className="inline-flex items-center gap-1 text-xs text-muted-foreground"
            title={`${formatTokens(task.inputTokens ?? 0)} in / ${formatTokens(
              task.outputTokens ?? 0
            )} out tokens`}
          >
            <Coins className="size-3" />
            {formatCost(task.costCents)}
          </span>
        )}

        {task.prUrl && (
          <a
            href={task.prUrl}
            target="_blank"
            rel="noreferrer"
            onClick={(event) => event.stopPropagation()}
            className="inline-flex items-center gap-1 text-xs text-emerald-400 hover:underline"
          >
            <GitPullRequest className="size-3" />
            {task.prNumber ? `#${task.prNumber}` : "PR"}
          </a>
        )}

        {agent && AgentIcon && (
          <span
            className={cn(
              "ml-auto grid size-6 place-items-center rounded-full text-white",
              agent.tile
            )}
            title={`${task.activeAgent} agent`}
          >
            <AgentIcon className="size-3.5" />
          </span>
        )}
      </div>
    </div>
  );
}