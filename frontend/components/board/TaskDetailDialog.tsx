"use client";

import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import {
  Check,
  ClipboardCheck,
  Coins,
  GitBranch,
  GitPullRequest,
  Loader2,
  Play,
  Save,
  Square,
  Trash2,
} from "lucide-react";

import { api } from "@/convex/_generated/api";
import type { Doc, Id } from "@/convex/_generated/dataModel";
import {
  BUSY_STATES,
  ESTIMATES,
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
  PRIORITIES,
  type BoardColumn,
  type Priority,
} from "@/convex/boardCatalog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  AGENT_STATE_META,
  COLUMNS,
  PRIORITY_META,
  TYPE_META,
} from "@/lib/board";
import { formatCost, formatDuration, formatTokens, timeAgo } from "@/lib/format";
import { stopJob } from "@/lib/api";
import { useReplaceActiveRun } from "@/hooks/use-replace-active-run";
import { cn } from "@/lib/utils";
import ConfirmDeleteDialog from "./ConfirmDeleteDialog";

const FIELD = "h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/30 dark:[color-scheme:dark]";

function message(caught: unknown, fallback: string) {
  return caught instanceof Error ? caught.message : fallback;
}

export default function TaskDetailDialog({
  taskId,
  activeTask,
  onClose,
  onReview,
}: {
  taskId: Id<"boardTasks">;
  activeTask: Doc<"boardTasks"> | null;
  onClose: () => void;
  onReview: (taskId: Id<"boardTasks">) => void;
}) {
  const data = useQuery(api.board.getTask, { taskId });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        {data === undefined ? (
          <div className="grid h-60 place-items-center">
            <DialogTitle className="sr-only">Loading task</DialogTitle>
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </div>
        ) : data === null ? (
          <div className="grid h-60 place-items-center p-6 text-center">
            <div>
              <DialogTitle>Task not found</DialogTitle>
              <DialogDescription className="mt-2">
                It may have been deleted.
              </DialogDescription>
              <Button className="mt-4" variant="outline" onClick={onClose}>
                Close
              </Button>
            </div>
          </div>
        ) : (
          <DetailBody
            task={data.task}
            events={data.events}
            activeTask={activeTask}
            onClose={onClose}
            onReview={onReview}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function DetailBody({
  task,
  events,
  activeTask,
  onClose,
  onReview,
}: {
  task: Doc<"boardTasks">;
  events: Doc<"boardTaskEvents">[];
  activeTask: Doc<"boardTasks"> | null;
  onClose: () => void;
  onReview: (taskId: Id<"boardTasks">) => void;
}) {
  const updateTask = useMutation(api.board.updateTask);
  const moveTask = useMutation(api.board.moveTask);
  const deleteTask = useMutation(api.board.deleteTask);
  const runWithAgents = useMutation(api.board.runWithAgents);
  const reportRun = useMutation(api.board.reportRun);
  const replaceActiveRun = useReplaceActiveRun();

  // Starts from the saved values. Live updates from the agents do not
  // overwrite what the user is typing.
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [priority, setPriority] = useState<Priority>(task.priority);
  const [dueDate, setDueDate] = useState(task.dueDate ?? "");
  const [estimate, setEstimate] = useState(
    task.estimate !== undefined ? String(task.estimate) : ""
  );

  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const type = TYPE_META[task.type];
  const TypeIcon = type.icon;
  const state = AGENT_STATE_META[task.agentState];

  const busy = BUSY_STATES.includes(task.agentState);
  const needsReview = task.agentState === "awaiting_review";
  const canRun =
    !busy && task.agentState !== "completed" && task.agentState !== "queued";

  // Another card is using the agents.
  const other =
    activeTask && activeTask._id !== task._id ? activeTask : null;
  // Its changes wait for you: stopping would throw them away.
  const otherNeedsReview = other?.agentState === "awaiting_review";
  const canRunNow =
    other !== null &&
    !otherNeedsReview &&
    (task.agentState === "queued" || canRun);

  const dirty =
    title.trim() !== task.title ||
    description.trim() !== (task.description ?? "") ||
    priority !== task.priority ||
    dueDate !== (task.dueDate ?? "") ||
    estimate !== (task.estimate !== undefined ? String(task.estimate) : "");

  async function run(name: string, action: () => Promise<void>) {
    setPending(name);
    setError(null);

    try {
      await action();
    } catch (caught) {
      setError(message(caught, "Something went wrong."));
    } finally {
      setPending(null);
    }
  }

  const handleSave = () =>
    run("save", async () => {
      await updateTask({
        taskId: task._id,
        title,
        description,
        priority,
        dueDate: dueDate || null,
        estimate: estimate ? Number(estimate) : null,
      });
    });

  const handleRun = () =>
    run("run", async () => {
      await runWithAgents({ taskId: task._id });
    });

  const handleMove = (column: BoardColumn) =>
    run("move", async () => {
      await moveTask({ taskId: task._id, column });
    });

  const handleStop = () =>
    run("stop", async () => {
      if (!task.runId) {
        throw new Error("The run has not started yet. Try again in a moment.");
      }

      try {
        await stopJob(task.runId);
      } catch (caught) {
        // If the backend forgot the job (restart), still free the card.
        if (!/not found/i.test(message(caught, ""))) throw caught;
      }

      await reportRun({ taskId: task._id, state: "cancelled" });
    });

  const handleRunNow = () =>
    run("replace", async () => {
      if (!other) return;

      const ok = window.confirm(
        `Stop ${other.key} “${other.title}” and run ${task.key} instead?\n\n` +
          `${other.key} goes back to Todo and will not restart on its own.`
      );

      if (!ok) return;

      await replaceActiveRun(task._id);
    });

  // The Delete button only opens the confirmation popup.
  const handleDelete = () => setConfirmDelete(true);

  const handleConfirmDelete = async () => {
    setConfirmDelete(false);

    await run("delete", async () => {
      await deleteTask({ taskId: task._id });
      onClose();
    });
  };

  return (
    <>
      {/* Header */}
      <div className="border-b p-4 pr-12 sm:p-5 sm:pr-14">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "grid size-6 place-items-center rounded-md",
              type.tile
            )}
          >
            <TypeIcon className="size-3.5" />
          </span>

          <span className="font-mono text-xs text-muted-foreground">
            {task.key}
          </span>

          {state.label && (
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs",
                state.className
              )}
            >
              {state.icon && (
                <state.icon
                  className={cn("size-3", state.spin && "animate-spin")}
                />
              )}
              {state.label}
            </span>
          )}
        </div>

        <DialogTitle className="sr-only">
          {task.key}: {task.title}
        </DialogTitle>
        <DialogDescription className="sr-only">
          Task details, history and actions.
        </DialogDescription>

        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={MAX_TITLE_LENGTH}
          aria-label="Title"
          className="mt-3 h-10 border-transparent bg-transparent px-1 text-lg font-semibold hover:border-input focus-visible:border-ring"
        />
      </div>

      {/* Body */}
      <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
        {error && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
            {error}
          </div>
        )}

        {task.agentState === "failed" && task.errorMessage && (
          <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">
            <p className="font-medium">The last run failed</p>
            <p className="mt-0.5 max-h-40 overflow-y-auto wrap-break-word text-red-400">
              {task.errorMessage}
            </p>
          </div>
        )}

        {needsReview && (
          <div className="flex flex-col gap-3 rounded-lg border border-violet-500/30 bg-violet-500/10 p-3 sm:flex-row sm:items-center">
            <p className="flex-1 text-sm text-violet-300">
              The AI team finished the code. Choose which changes to keep
              before the pull request is created.
            </p>

            <Button onClick={() => onReview(task._id)}>
              <ClipboardCheck />
              Review changes
            </Button>
          </div>
        )}

        <div className="space-y-1.5">
          <label htmlFor="task-description" className="text-sm font-medium">
            Description
          </label>

          <Textarea
            id="task-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            maxLength={MAX_DESCRIPTION_LENGTH}
            rows={5}
            placeholder="Add context for the AI team: what, where, and what “done” looks like."
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <span className="text-sm font-medium">Priority</span>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PRIORITIES.map((key) => {
                const meta = PRIORITY_META[key];
                const Icon = meta.icon;

                return (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={priority === key}
                    onClick={() => setPriority(key)}
                    className={cn(
                      "flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-sm transition-colors",
                      priority === key
                        ? meta.chip
                        : "text-muted-foreground hover:bg-muted/50"
                    )}
                  >
                    <Icon className="size-3.5" />
                    {meta.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="task-due" className="text-sm font-medium">
              Due date
            </label>
            <input
              id="task-due"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              className={FIELD}
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="task-estimate" className="text-sm font-medium">
              Estimate
            </label>
            <select
              id="task-estimate"
              value={estimate}
              onChange={(event) => setEstimate(event.target.value)}
              className={FIELD}
            >
              <option value="">No estimate</option>
              {ESTIMATES.map((points) => (
                <option key={points} value={points}>
                  {points} {points === 1 ? "point" : "points"}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="task-column" className="text-sm font-medium">
              Column
            </label>
            <select
              id="task-column"
              value={task.column}
              disabled={busy || pending === "move"}
              onChange={(event) =>
                void handleMove(event.target.value as BoardColumn)
              }
              className={FIELD}
            >
              {COLUMNS.map((column) => (
                <option key={column.key} value={column.key}>
                  {column.label}
                </option>
              ))}
            </select>
            {busy && (
              <p className="text-xs text-muted-foreground">
                Locked while an agent is working.
              </p>
            )}
          </div>

          {(task.activeAgent || task.branch || task.prUrl) && (
            <div className="space-y-1.5">
              <span className="text-sm font-medium">Agent work</span>

              <div className="space-y-1 text-sm text-muted-foreground">
                {task.activeAgent && (
                  <p className="capitalize">
                    {task.activeAgent}
                    {task.currentStage
                      ? ` · ${task.currentStage.replace(/_/g, " ")}`
                      : ""}
                  </p>
                )}

                {task.branch && (
                  <p className="flex items-center gap-1.5 break-all font-mono text-xs">
                    <GitBranch className="size-3.5 shrink-0" />
                    {task.branch}
                  </p>
                )}

                {task.prUrl && (
                  <a
                    href={task.prUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-emerald-400 hover:underline"
                  >
                    <GitPullRequest className="size-3.5" />
                    Pull request {task.prNumber ? `#${task.prNumber}` : ""}
                  </a>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Result */}
        {task.resultSummary && (
          <div className="space-y-1.5">
            <h3 className="text-sm font-medium">Result</h3>

            <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-300">
              <p className="mb-1 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wide text-emerald-400">
                <Check className="size-3.5" />
                Completed
              </p>
              <p className="whitespace-pre-line">{task.resultSummary}</p>
            </div>
          </div>
        )}

        {/* Usage */}
        {(task.costCents !== undefined ||
          task.inputTokens !== undefined ||
          task.outputTokens !== undefined) && (
          <div className="space-y-1.5">
            <h3 className="text-sm font-medium">Usage</h3>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-lg border px-3 py-2">
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Coins className="size-3" />
                  Cost
                </p>
                <p className="text-sm font-medium">
                  {formatCost(task.costCents ?? 0)}
                </p>
              </div>

              <div className="rounded-lg border px-3 py-2">
                <p className="text-xs text-muted-foreground">Input tokens</p>
                <p className="text-sm font-medium">
                  {formatTokens(task.inputTokens ?? 0)}
                </p>
              </div>

              <div className="rounded-lg border px-3 py-2">
                <p className="text-xs text-muted-foreground">Output tokens</p>
                <p className="text-sm font-medium">
                  {formatTokens(task.outputTokens ?? 0)}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* History */}
        <div className="space-y-2">
          <h3 className="text-sm font-medium">History</h3>

          {events.length === 0 ? (
            <p className="text-sm text-muted-foreground">No activity yet.</p>
          ) : (
            <ol className="space-y-2 border-l pl-4">
              {events.map((event) => {
                const stageDone = event.type === "stage_completed";
                const modelFailed = event.type === "model_failed";

                const stageStats = stageDone
                  ? [
                      event.model?.replace("gemini/", ""),
                      event.durationMs !== undefined
                        ? formatDuration(event.durationMs)
                        : null,
                      event.inputTokens !== undefined ||
                      event.outputTokens !== undefined
                        ? `${formatTokens(event.inputTokens ?? 0)} in / ${formatTokens(
                            event.outputTokens ?? 0
                          )} out`
                        : null,
                      event.costCents !== undefined
                        ? formatCost(event.costCents)
                        : null,
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : "";

                return (
                  <li key={event._id} className="relative text-sm">
                    <span
                      className={cn(
                        "absolute top-1.5 left-[-1.28rem] size-2 rounded-full",
                        modelFailed
                          ? "bg-amber-500"
                          : stageDone
                            ? "bg-emerald-500"
                            : "bg-muted-foreground/50"
                      )}
                    />

                    <p>{event.message}</p>

                    {stageStats && (
                      <p className="text-xs text-muted-foreground">
                        {stageStats}
                      </p>
                    )}

                    {modelFailed && event.detail && (
                      <p className="line-clamp-3 wrap-break-word text-xs text-amber-400">
                        {event.detail}
                      </p>
                    )}

                    <p className="text-xs text-muted-foreground">
                      {event.fromColumn && event.toColumn
                        ? `${columnLabel(event.fromColumn)} → ${columnLabel(
                            event.toColumn
                          )} · `
                        : ""}
                      {timeAgo(event.createdAt)}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>

      {task.agentState === "queued" && other && (
        <p className="border-t bg-amber-500/10 px-4 py-2 text-xs text-amber-300 sm:px-5">
          {otherNeedsReview
            ? `Waiting for you to review the changes of ${other.key} first.`
            : `Waiting for ${other.key} to finish. The AI team works on one task at a time.`}
        </p>
      )}

      {confirmDelete && (
        <ConfirmDeleteDialog
          task={task}
          onConfirm={handleConfirmDelete}
          onCancel={() => setConfirmDelete(false)}
        />
      )}

      {/* Footer */}
      <div className="flex flex-col-reverse gap-2 border-t bg-muted/30 p-4 sm:flex-row sm:items-center sm:p-5">
        <Button
          variant="destructive"
          disabled={busy || pending !== null}
          onClick={handleDelete}
        >
          <Trash2 />
          Delete
        </Button>

        <div className="flex flex-col gap-2 sm:ml-auto sm:flex-row">
          {busy && !needsReview && (
            <Button
              variant="outline"
              disabled={pending !== null || !task.runId}
              onClick={handleStop}
            >
              {pending === "stop" ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Square />
              )}
              Stop run
            </Button>
          )}

          {canRunNow && other && (
            <Button
              variant="outline"
              disabled={pending !== null}
              onClick={handleRunNow}
            >
              {pending === "replace" ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Square />
              )}
              Stop {other.key} and run this
            </Button>
          )}

          {canRun && (
            <Button
              variant="outline"
              disabled={pending !== null}
              onClick={handleRun}
            >
              {pending === "run" ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Play />
              )}
              {task.agentState === "failed"
                ? "Run again with AI team"
                : "Run with AI team"}
            </Button>
          )}

          <Button
            disabled={!dirty || !title.trim() || pending !== null}
            onClick={handleSave}
          >
            {pending === "save" ? (
              <Loader2 className="animate-spin" />
            ) : (
              <Save />
            )}
            Save changes
          </Button>
        </div>
      </div>
    </>
  );
}

function columnLabel(key: BoardColumn) {
  return COLUMNS.find((column) => column.key === key)?.label ?? key;
}