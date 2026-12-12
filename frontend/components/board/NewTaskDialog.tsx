"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { Loader2, Plus } from "lucide-react";

import { api } from "@/convex/_generated/api";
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
  ESTIMATES,
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
  PRIORITIES,
  type BoardColumn,
  type Priority,
  type TaskType,
} from "@/convex/boardCatalog";
import { COLUMNS, PRIORITY_META, TYPE_META } from "@/lib/board";
import { cn } from "@/lib/utils";

const FIELD =
  "h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none transition-colors focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 dark:[color-scheme:dark]";

const TYPES: TaskType[] = ["issue", "bug", "feature"];

// What happens to a new card, by the column it is created in.
const COLUMN_HINTS: Record<BoardColumn, string> = {
  todo: "The AI team picks this up automatically and runs the whole pipeline: Researcher, Developer, Tester, Reviewer. Higher priority and earlier due dates go first.",
  in_development:
    "The Developer starts on this right away, then the Tester and Reviewer check the work.",
  testing:
    "The Tester starts on this, then the Reviewer. This needs code changes that are already in the workspace.",
  in_review:
    "The Reviewer starts on this. This needs code changes that are already in the workspace.",
  done: "Cards created in Done are tracked by hand. The AI team will not start them.",
};

export default function NewTaskDialog({
  initialType,
  initialColumn,
  onClose,
}: {
  initialType: TaskType;
  initialColumn: BoardColumn;
  onClose: () => void;
}) {
  const createTask = useMutation(api.board.createTask);

  const [type, setType] = useState<TaskType>(initialType);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState<Priority>("medium");
  const [column, setColumn] = useState<BoardColumn>(initialColumn);
  const [estimate, setEstimate] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = title.trim().length > 0 && !submitting;

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();

    if (!canSubmit) return;

    setSubmitting(true);
    setError(null);

    try {
      await createTask({
        type,
        title: title.trim(),
        description: description.trim() || undefined,
        priority,
        column,
        dueDate: dueDate || undefined,
        estimate: estimate ? Number(estimate) : undefined,
      });

      onClose();
    } catch (caught) {
      setError(
        caught instanceof Error ? caught.message : "Could not create the task."
      );
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !submitting) onClose();
      }}
    >
      <DialogContent className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-xl">
        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          {/* Header */}
          <div className="border-b p-4 pr-12 sm:p-5 sm:pr-14">
            <DialogTitle className="text-lg">
              New {TYPE_META[type].label.toLowerCase()}
            </DialogTitle>
            <DialogDescription className="mt-1.5">
              Add it to the board. The column you pick decides which agent starts on it.
            </DialogDescription>
          </div>

          {/* Body */}
          <div className="flex-1 space-y-5 overflow-y-auto p-4 sm:p-5">
            {/* Type */}
            <div className="space-y-2">
              <span className="text-sm font-medium">Type</span>

              <div className="grid grid-cols-3 gap-2">
                {TYPES.map((key) => {
                  const meta = TYPE_META[key];
                  const Icon = meta.icon;
                  const selected = type === key;

                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setType(key)}
                      className={cn(
                        "flex flex-col items-start gap-2 rounded-xl border p-3 text-left transition-colors",
                        selected
                          ? "border-blue-500 bg-blue-500/10"
                          : "hover:bg-muted/50"
                      )}
                    >
                      <span
                        className={cn(
                          "grid size-8 place-items-center rounded-lg",
                          meta.tile
                        )}
                      >
                        <Icon className="size-4" />
                      </span>

                      <span>
                        <span className="block text-sm font-medium">
                          {meta.label}
                        </span>
                        <span className="hidden text-xs text-muted-foreground sm:block">
                          {meta.description}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Title */}
            <div className="space-y-1.5">
              <label htmlFor="task-title" className="text-sm font-medium">
                Title
              </label>

              <Input
                id="task-title"
                autoFocus
                value={title}
                maxLength={MAX_TITLE_LENGTH}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="e.g. Add CSV export to reports"
                className="h-10"
              />

              <div className="flex justify-between text-xs text-muted-foreground">
                <span>A short summary the team can scan.</span>
                <span className="tabular-nums">
                  {title.length}/{MAX_TITLE_LENGTH}
                </span>
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <label htmlFor="task-description" className="text-sm font-medium">
                Description{" "}
                <span className="font-normal text-muted-foreground">
                  (optional)
                </span>
              </label>

              <Textarea
                id="task-description"
                value={description}
                maxLength={MAX_DESCRIPTION_LENGTH}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="Context, acceptance criteria and anything the agent should know."
                className="min-h-24 max-h-56"
              />
            </div>

            {/* Priority */}
            <div className="space-y-2">
              <span className="text-sm font-medium">Priority</span>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PRIORITIES.map((key) => {
                  const meta = PRIORITY_META[key];
                  const Icon = meta.icon;
                  const selected = priority === key;

                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setPriority(key)}
                      className={cn(
                        "flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-sm transition-colors",
                        selected
                          ? meta.chip + " font-medium"
                          : "text-muted-foreground hover:bg-muted/50"
                      )}
                    >
                      <Icon className="size-4" />
                      {meta.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Column / Estimate / Due date */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <label htmlFor="task-column" className="text-sm font-medium">
                  Column
                </label>

                <select
                  id="task-column"
                  value={column}
                  onChange={(event) =>
                    setColumn(event.target.value as BoardColumn)
                  }
                  className={FIELD}
                >
                  {COLUMNS.map((item) => (
                    <option key={item.key} value={item.key}>
                      {item.label}
                    </option>
                  ))}
                </select>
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
            </div>

            <p className="text-xs text-muted-foreground">
              {COLUMN_HINTS[column]}
              {column !== "done" &&
                " If the AI team is busy with another task, this card waits in the queue."}
            </p>
          </div>

          {/* Footer */}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t p-4 sm:p-5">
            {error && (
              <p className="mr-auto text-xs text-red-400" role="alert">
                {error}
              </p>
            )}

            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </Button>

            <Button
              type="submit"
              size="lg"
              disabled={!canSubmit}
              className="bg-blue-600 text-white hover:bg-blue-600/90"
            >
              {submitting ? <Loader2 className="animate-spin" /> : <Plus />}
              Create {TYPE_META[type].label.toLowerCase()}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}