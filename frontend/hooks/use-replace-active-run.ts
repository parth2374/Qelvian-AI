"use client";

import { useCallback } from "react";
import { useMutation } from "convex/react";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { stopJob } from "@/lib/api";

// "Stop the task the agents are working on and run this one instead."
// Convex frees the busy card and queues this one first; then the backend
// job of the stopped card is stopped here.
export function useReplaceActiveRun() {
  const replaceActiveRun = useMutation(api.board.replaceActiveRun);

  return useCallback(
    async (taskId: Id<"boardTasks">) => {
      const { stoppedRunIds } = await replaceActiveRun({ taskId });

      for (const runId of stoppedRunIds) {
        try {
          await stopJob(runId);
        } catch (caught) {
          const text = caught instanceof Error ? caught.message : "";

          // The backend may have restarted and forgotten the run.
          if (!/not found/i.test(text)) throw caught;
        }
      }
    },
    [replaceActiveRun]
  );
}