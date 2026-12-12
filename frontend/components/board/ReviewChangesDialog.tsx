"use client";

import { useCallback, useEffect, useState } from "react";
import { useMutation } from "convex/react";
import { Loader2, Trash2 } from "lucide-react";

import HunkReview from "@/components/ide/HunkReview";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { api } from "@/convex/_generated/api";
import { applyHunks, getJobHunks, getJobStatus, stopJob } from "@/lib/api";
import type { BoardTask } from "@/lib/board";

type Hunk = {
  id: string;
  file_path: string;
  header: string;
  content: string;
};

function message(caught: unknown, fallback: string) {
  return caught instanceof Error ? caught.message : fallback;
}

export default function ReviewChangesDialog({
  task,
  onClose,
}: {
  task: BoardTask;
  onClose: () => void;
}) {
  const reportRun = useMutation(api.board.reportRun);
  const markCompleted = useMutation(api.board.markCompleted);

  const runId = task.runId;

  const [hunks, setHunks] = useState<Hunk[]>([]);
  const [accepted, setAccepted] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [applying, setApplying] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!runId) {
      setError("This task has no backend run to review.");
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      const data = await getJobHunks(runId);
      setHunks(data.hunks ?? []);
      setAccepted(new Set());
      setError(null);
    } catch (caught) {
      setError(message(caught, "Could not load the changes."));
    } finally {
      setLoading(false);
    }
  }, [runId]);

  useEffect(() => {
    void load();
  }, [load]);

  const working = applying || discarding;

  function toggle(hunkId: string) {
    setAccepted((previous) => {
      const next = new Set(previous);

      if (next.has(hunkId)) next.delete(hunkId);
      else next.add(hunkId);

      return next;
    });
  }

  // Asks the backend what happened, so the card never gets stuck.
  async function recoverAfterFailure() {
    if (!runId) return false;

    try {
      const job = await getJobStatus(runId);

      if (job.status === "failed") {
        await reportRun({
          taskId: task._id,
          state: "failed",
          message: String(job.error ?? "Final verification failed."),
        });
        return false;
      }

      if (job.status === "awaiting_hunk_review") {
        await reportRun({ taskId: task._id, state: "awaiting_review" });
        return true; // can review again
      }
    } catch {
      // Backend unreachable: leave the card as it is.
    }

    return false;
  }

  async function handleApply() {
    if (!runId || accepted.size === 0 || working) return;

    setApplying(true);
    setError(null);

    try {
      // Stays open while the backend verifies the changes and opens the PR.
      const result = await applyHunks(runId, Array.from(accepted));

      await markCompleted({
        taskId: task._id,
        prUrl: result.pr_url ?? undefined,
        prNumber: result.pr_number ?? undefined,
        branch: result.branch_name ?? undefined,
      });

      onClose();
    } catch (caught) {
      setError(message(caught, "Could not apply the changes."));

      const canRetry = await recoverAfterFailure();

      if (canRetry) {
        await load();
        setError(message(caught, "Could not apply the changes."));
      }

      setApplying(false);
    }
  }

  async function handleDiscard() {
    if (!runId || working) return;

    if (
      !window.confirm(
        `Discard the AI team's changes for ${task.key}? The task goes back to Todo.`
      )
    ) {
      return;
    }

    setDiscarding(true);
    setError(null);

    try {
      try {
        await stopJob(runId);
      } catch (caught) {
        if (!/not found/i.test(message(caught, ""))) throw caught;
      }

      await reportRun({ taskId: task._id, state: "cancelled" });
      onClose();
    } catch (caught) {
      setError(message(caught, "Could not discard the run."));
      setDiscarding(false);
    }
  }

  return (
    <Dialog
      open
      // Closing is blocked while verification runs, so the result is not lost.
      onOpenChange={(open) => {
        if (!open && !working) onClose();
      }}
    >
      <DialogContent className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        <div className="border-b p-4 pr-12 sm:p-5 sm:pr-14">
          <DialogTitle className="text-lg">
            Review changes · {task.key}
          </DialogTitle>
          <DialogDescription className="mt-1.5">
            {task.title}
          </DialogDescription>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4 sm:p-5">
          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-400">
              {error}
            </div>
          )}

          {applying && (
            <div className="flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-300">
              <Loader2 className="size-4 animate-spin" />
              Running final verification and opening the pull request. This can
              take a few minutes. Keep this page open.
            </div>
          )}

          {loading ? (
            <div className="grid h-40 place-items-center">
              <Loader2 className="size-5 animate-spin text-muted-foreground" />
            </div>
          ) : error && hunks.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-white/10 bg-[#0c0c0f] px-5 py-10 text-center">
              <p className="max-w-sm text-sm text-zinc-300">
                The changes could not be loaded.
              </p>
              <p className="max-w-sm text-xs text-zinc-500">
                If the backend was restarted, the run is gone. Discard it
                below and run the task again.
              </p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void load()}
                className="border-white/10 bg-white/4 text-white hover:bg-white/8"
              >
                Try again
              </Button>
            </div>
          ) : (
            <HunkReview
              hunks={hunks as Parameters<typeof HunkReview>[0]["hunks"]}
              acceptedHunks={accepted}
              onToggle={toggle}
              onAcceptAll={() => setAccepted(new Set(hunks.map((h) => h.id)))}
              onRejectAll={() => setAccepted(new Set())}
              onApply={handleApply}
              applying={applying}
            />
          )}
        </div>

        <div className="flex flex-col gap-2 border-t bg-muted/30 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <p className="text-xs text-muted-foreground">
            Not happy with the result? Discard it and the task returns to Todo.
          </p>

          <Button
            variant="destructive"
            disabled={working || !runId}
            onClick={handleDiscard}
          >
            {discarding ? (
              <Loader2 className="animate-spin" />
            ) : (
              <Trash2 />
            )}
            Discard run
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}