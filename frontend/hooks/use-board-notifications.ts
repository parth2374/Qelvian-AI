"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import { COLUMNS } from "@/lib/board";

type Seen = { column: string; agentState: string };

const COLUMN_LABEL = Object.fromEntries(
  COLUMNS.map((column) => [column.key, column.label])
) as Record<string, string>;

const ICON = "/Qelvian%20Logo.png";

function supported() {
  return typeof window !== "undefined" && "Notification" in window;
}

// Like Claude: only bother the user when they are not looking at the page.
function userIsAway() {
  return document.visibilityState === "hidden" || !document.hasFocus();
}

function notify(title: string, body: string, tag: string) {
  if (!supported() || Notification.permission !== "granted") return;

  try {
    const notification = new Notification(title, { body, tag, icon: ICON });

    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } catch {
    // Some mobile browsers do not allow the Notification constructor.
  }
}

// For the "Enable notifications" button. Browsers only allow the permission
// prompt after a click.
export function useNotificationPermission() {
  const [permission, setPermission] = useState<
    NotificationPermission | "unsupported"
  >("unsupported");

  useEffect(() => {
    setPermission(supported() ? Notification.permission : "unsupported");
  }, []);

  const enable = useCallback(async () => {
    if (!supported()) return;

    try {
      setPermission(await Notification.requestPermission());
    } catch {
      // ignore
    }
  }, []);

  return { permission, enable };
}

// Watches the board and shows a notification when a card changes column,
// needs a review, opens a pull request or fails.
export function useBoardNotifications() {
  const board = useQuery(api.board.listBoard);
  const seen = useRef<Map<string, Seen> | null>(null);
  const workspaceId = useRef<string | null>(null);

  useEffect(() => {
    if (!board) return;

    const current = new Map<string, Seen>(
      board.tasks.map((task) => [
        task._id,
        { column: task.column, agentState: task.agentState },
      ])
    );

    // The first snapshot (and a workspace switch) only sets the baseline.
    if (seen.current === null || workspaceId.current !== board.workspace._id) {
      seen.current = current;
      workspaceId.current = board.workspace._id;
      return;
    }

    const previous = seen.current;
    seen.current = current;

    if (!userIsAway()) return;

    for (const task of board.tasks) {
      const before = previous.get(task._id);

      if (!before) continue;

      const label = `${task.key} · ${task.title}`;

      if (task.agentState === "failed" && before.agentState !== "failed") {
        notify(
          "Task failed",
          `${label}\n${task.errorMessage ?? "The run failed."}`,
          task._id
        );
      } else if (
        task.agentState === "completed" &&
        before.agentState !== "completed"
      ) {
        notify("Pull request opened", `${label}\nThe task is done.`, task._id);
      } else if (
        task.agentState === "awaiting_review" &&
        before.agentState !== "awaiting_review"
      ) {
        notify(
          "Ready for your review",
          `${label}\nThe AI team finished the code.`,
          task._id
        );
      } else if (task.column !== before.column) {
        notify(
          `Moved to ${COLUMN_LABEL[task.column] ?? task.column}`,
          `${label}\nFrom ${COLUMN_LABEL[before.column] ?? before.column}`,
          task._id
        );
      }
    }
  }, [board]);
}