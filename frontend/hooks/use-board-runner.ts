"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { BUSY_STATES } from "@/convex/boardCatalog";
import { approvePlan, getJobStatus, startWorkspaceJob } from "@/lib/api";
import { buildAgentPrompt, type BoardTask } from "@/lib/board";

const POLL_MS = 2000;

// The backend can say "this workspace is busy" even when the board thinks
// it is free (for example the IDE is running an agent, or the previous run
// is still stopping). The card goes back in the queue and we wait a bit.
const BUSY_HOLD: Record<string, { ms: number; note: string }> = {
  still_stopping: {
    ms: 3000,
    note: "The previous run is still stopping.",
  },
  workspace_busy: {
    ms: 8000,
    note: "Another agent run is using this workspace (for example from the IDE).",
  },
  awaiting_review: {
    ms: 10000,
    note: "Changes from an earlier run are still waiting for review.",
  },
};

const sleep = (ms: number) =>
  new Promise<void>((resolve) => window.setTimeout(resolve, ms));

type RunnerBoard = {
  workspace: { status: string; backendWorkspaceId: string | null };
  tasks: BoardTask[];
};

function friendlyError(message: string) {
  if (/clarification/i.test(message)) {
    return "The agent needs more detail to continue. Add context to the description and run it again.";
  }

  return message;
}

// Starts queued tasks (highest priority, earliest due date first) and
// follows their backend jobs. Column moves are done by Convex from the
// backend's own events; this hook only starts jobs, approves the plan,
// and reports waiting/failed/stopped states.
export function useBoardRunner(board: RunnerBoard | null | undefined) {
  const claimNext = useMutation(api.board.claimNext);
  const attachRun = useMutation(api.board.attachRun);
  const reportRun = useMutation(api.board.reportRun);
  const markCompleted = useMutation(api.board.markCompleted);
  const releaseClaim = useMutation(api.board.releaseClaim);

  const backendWorkspaceId = board?.workspace.backendWorkspaceId ?? null;

  // The same agent settings the IDE sends with every run.
  const agentConfig = useQuery(
    api.agents.getRunConfig,
    backendWorkspaceId ? { backendWorkspaceId } : "skip"
  );

  const [error, setError] = useState<string | null>(null);

  // Short pause of the queue after a "busy" answer from the backend.
  const [waitingNote, setWaitingNote] = useState<string | null>(null);
  const holdTimer = useRef<number | undefined>(undefined);

  const alive = useRef(false);
  const watching = useRef<Set<string>>(new Set());
  const claiming = useRef(false);

  useEffect(() => {
    alive.current = true;
    const watched = watching.current;

    return () => {
      alive.current = false;
      watched.clear();
      claiming.current = false;
      window.clearTimeout(holdTimer.current);
    };
  }, []);

  const holdQueue = useCallback((ms: number, note: string) => {
    setWaitingNote(note);
    window.clearTimeout(holdTimer.current);

    holdTimer.current = window.setTimeout(() => {
      if (alive.current) setWaitingNote(null);
    }, ms);
  }, []);

  // Follows one backend job until it needs a human or ends.
  const watchRun = useCallback(
    async (taskId: Id<"boardTasks">, runId: string) => {
      watching.current.add(taskId);

      let approved = false;

      try {
        while (alive.current) {
          let job;

          try {
            job = await getJobStatus(runId);
          } catch (caught) {
            const message = caught instanceof Error ? caught.message : "";

            if (/not found/i.test(message)) {
              await reportRun({
                taskId,
                state: "failed",
                message:
                  "The backend no longer has this run (it may have restarted). Run it again.",
              });
              return;
            }

            // Network blip: try again.
            await sleep(POLL_MS * 2);
            continue;
          }

          if (!alive.current) return;

          const status: string = job.status;

          if (status === "awaiting_plan_approval") {
            // Hands-off flow: approve the plan the Researcher produced.
            if (!approved) {
              approved = true;

              try {
                await approvePlan(
                  runId,
                  job.implementation_plan ||
                    "Implement the task as described."
                );
              } catch {
                approved = false;
              }
            }
          } else if (status === "awaiting_hunk_review") {
            await reportRun({ taskId, state: "awaiting_review" });
            return;
          } else if (status === "completed") {
            await markCompleted({
              taskId,
              prUrl: job.pr_url ?? undefined,
              prNumber: job.pr_number ?? undefined,
              branch: job.branch_name ?? undefined,
            });
            return;
          } else if (status === "failed") {
            await reportRun({
              taskId,
              state: "failed",
              message: friendlyError(String(job.error ?? "The run failed.")),
            });
            return;
          } else if (status === "cancelled") {
            await reportRun({ taskId, state: "cancelled" });
            return;
          }

          await sleep(POLL_MS);
        }
      } finally {
        watching.current.delete(taskId);
      }
    },
    [reportRun, markCompleted]
  );

  // Creates the backend job for a task this tab just claimed.
  const startRun = useCallback(
    async (task: BoardTask, workspaceId: string, config: unknown) => {
      watching.current.add(task._id);

      let jobId: string;

      try {
        jobId = await startWorkspaceJob(
          workspaceId,
          buildAgentPrompt(task),
          config ?? undefined,
          // The column the card was put in decides which agent starts.
          { startStage: task.startStage ?? "research" }
        );

        await attachRun({ taskId: task._id, runId: jobId });
      } catch (caught) {
        const hold = BUSY_HOLD[(caught as { code?: string }).code ?? ""];

        if (hold) {
          // Not a failure: put the card back in the queue and try later.
          watching.current.delete(task._id);

          await releaseClaim({ taskId: task._id }).catch(() => {});
          holdQueue(hold.ms, hold.note);
          return;
        }

        const message =
          caught instanceof Error
            ? caught.message
            : "Could not start the AI team.";

        watching.current.delete(task._id);

        await reportRun({
          taskId: task._id,
          state: "failed",
          message,
        }).catch(() => {});

        // Pause the queue until the user presses Refresh, so one problem
        // (no credits, agent turned off) does not fail every queued card.
        setError(message);
        return;
      }

      watching.current.delete(task._id);
      await watchRun(task._id, jobId);
    },
    [attachRun, reportRun, watchRun, releaseClaim, holdQueue]
  );

  // 1) Follow runs that are already going (also after a page reload).
  useEffect(() => {
    if (!board) return;

    for (const task of board.tasks) {
      if (!task.runId) continue;

      if (
        task.agentState !== "running" &&
        task.agentState !== "awaiting_plan" &&
        task.agentState !== "starting"
      ) {
        continue;
      }

      if (watching.current.has(task._id)) continue;

      void watchRun(task._id, task.runId);
    }
  }, [board, watchRun]);

  // 2) Start the next queued task when nothing is running.
  useEffect(() => {
    if (!board || error || waitingNote || claiming.current) return;

    const { workspace, tasks } = board;
    const workspaceId = workspace.backendWorkspaceId;

    if (workspace.status !== "ready" || !workspaceId) return;
    if (agentConfig === undefined) return; // still loading

    if (!tasks.some((task) => task.agentState === "queued")) return;
    if (tasks.some((task) => BUSY_STATES.includes(task.agentState))) return;

    claiming.current = true;

    claimNext({})
      .then((task) => {
        if (task && alive.current) {
          void startRun(task, workspaceId, agentConfig);
        }
      })
      .catch((caught) => console.error("Could not claim a task:", caught))
      .finally(() => {
        claiming.current = false;
      });
  }, [board, error, waitingNote, agentConfig, claimNext, startRun]);

  return {
    error,
    // Set while the queue is paused because the backend workspace is busy.
    waiting: waitingNote,
    retry: () => setError(null),
  };
}