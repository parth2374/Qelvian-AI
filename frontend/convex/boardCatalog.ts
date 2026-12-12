import { v } from "convex/values";

export const BOARD_COLUMNS = [
  "todo",
  "in_development",
  "in_review",
  "testing",
  "done",
] as const;
export type BoardColumn = (typeof BOARD_COLUMNS)[number];

export const TASK_TYPES = ["issue", "bug", "feature"] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export const PRIORITIES = ["urgent", "high", "medium", "low"] as const;
export type Priority = (typeof PRIORITIES)[number];

// Lower number = more important. Used to order the queue and the columns.
export const PRIORITY_RANK: Record<Priority, number> = {
  urgent: 0,
  high: 1,
  medium: 2,
  low: 3,
};

// What the AI agents are doing with a task.
//  idle            not handled by agents (manual card)
//  queued          waiting for the runner to start it
//  starting        claimed by the runner, backend job being created
//  running         backend job is running
//  awaiting_plan   backend waits for the plan to be approved
//  awaiting_review backend waits for a human to review the changes
//  completed       pull request opened
//  failed          run failed (see errorMessage)
export const AGENT_STATES = [
  "idle",
  "queued",
  "starting",
  "running",
  "awaiting_plan",
  "awaiting_review",
  "completed",
  "failed",
] as const;
export type AgentState = (typeof AGENT_STATES)[number];

// While a task is in one of these states the workspace is in use,
// so no other task is started and the card cannot be moved or deleted.
export const BUSY_STATES: readonly AgentState[] = [
  "starting",
  "running",
  "awaiting_plan",
  "awaiting_review",
];

export const ESTIMATES = [1, 2, 3, 5, 8, 13] as const;
export const MAX_TITLE_LENGTH = 120;
export const MAX_DESCRIPTION_LENGTH = 4000;

// Backend stage -> board column. Stages that are not listed
// (baseline_testing, research) do not move the card.
// To change when a card moves, edit this one object.
export const STAGE_TO_COLUMN: Record<string, BoardColumn | undefined> = {
  development: "in_development",
  testing: "testing",
  final_verification: "testing",
  review: "in_review",
};

export const columnValidator = v.union(
  v.literal("todo"),
  v.literal("in_development"),
  v.literal("in_review"),
  v.literal("testing"),
  v.literal("done")
);

export const taskTypeValidator = v.union(
  v.literal("issue"),
  v.literal("bug"),
  v.literal("feature")
);

export const priorityValidator = v.union(
  v.literal("urgent"),
  v.literal("high"),
  v.literal("medium"),
  v.literal("low")
);

export const agentStateValidator = v.union(
  v.literal("idle"),
  v.literal("queued"),
  v.literal("starting"),
  v.literal("running"),
  v.literal("awaiting_plan"),
  v.literal("awaiting_review"),
  v.literal("completed"),
  v.literal("failed")
);

export const taskEventTypeValidator = v.union(
  v.literal("created"),
  v.literal("updated"),
  v.literal("moved"),
  v.literal("queued"),
  v.literal("agent_started"),
  v.literal("agent_stage"),
  v.literal("stage_completed"),
  v.literal("model_failed"), 
  v.literal("review_ready"),
  v.literal("pull_request_opened"),
  v.literal("failed"),
  v.literal("stopped")
);

// ---------------------------------------------------------------------
// Where a card enters the AI pipeline
// ---------------------------------------------------------------------

export const START_STAGES = [
  "research",
  "development",
  "testing",
  "review",
] as const;
export type StartStage = (typeof START_STAGES)[number];

// Board column -> start stage. Done is not run by the agents.
// To change what a column triggers, edit this one object.
export const COLUMN_TO_START_STAGE: Record<BoardColumn, StartStage | undefined> = {
  todo: "research",
  in_development: "development",
  testing: "testing",
  in_review: "review",
  done: undefined,
};

export const START_STAGE_LABELS: Record<StartStage, string> = {
  research: "AI team",
  development: "Developer",
  testing: "Tester",
  review: "Reviewer",
};

export const startStageValidator = v.union(
  v.literal("research"),
  v.literal("development"),
  v.literal("testing"),
  v.literal("review")
);