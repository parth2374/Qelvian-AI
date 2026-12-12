import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import {
  internalQuery,
  internalMutation,
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import {
  BUSY_STATES,
  COLUMN_TO_START_STAGE,
  ESTIMATES,
  MAX_DESCRIPTION_LENGTH,
  MAX_TITLE_LENGTH,
  PRIORITY_RANK,
  STAGE_TO_COLUMN,
  START_STAGE_LABELS,
  columnValidator,
  priorityValidator,
  taskTypeValidator,
} from "./boardCatalog";
import {
  SKILLS,
  STAGE_TO_AGENT,
  availableSkillKeys,
} from "./agentCatalog";

// ---------------------------------------------------------------------
// Helpers (also used by boardSeed.ts and, later, usage.ts)
// ---------------------------------------------------------------------

async function getActiveWorkspaceForUser(ctx: QueryCtx) {
  const identity = await ctx.auth.getUserIdentity();

  if (!identity) {
    return null;
  }

  const user = await ctx.db
    .query("users")
    .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
    .unique();

  if (!user?.activeWorkspaceId) {
    return null;
  }

  const workspace = await ctx.db.get(user.activeWorkspaceId);

  if (!workspace || workspace.clerkId !== identity.subject) {
    return null;
  }

  return { identity, workspace };
}

export async function requireActiveWorkspace(ctx: QueryCtx) {
  const result = await getActiveWorkspaceForUser(ctx);

  if (!result) {
    throw new Error("Unauthorized, or no active workspace.");
  }

  return result;
}

export async function requireOwnedTask(
  ctx: QueryCtx,
  taskId: Id<"boardTasks">
) {
  const identity = await ctx.auth.getUserIdentity();

  if (!identity) {
    throw new Error("Unauthorized");
  }

  const task = await ctx.db.get(taskId);

  if (!task || task.clerkId !== identity.subject) {
    throw new Error("Task not found.");
  }

  return task;
}

// The agents can only be started in a workspace that is fully set up.
function workspaceCanRun(workspace: Doc<"workspaces">) {
  return workspace.status === "ready" && Boolean(workspace.backendWorkspaceId);
}

function keyPrefix(name: string) {
  const letters = name
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase()
    .slice(0, 3);

  return letters.length >= 2 ? letters : "TSK";
}

// Gives the next task number and key (WOR-1, WOR-2, ...) for a workspace.
export async function allocateTaskKey(
  ctx: MutationCtx,
  workspace: Doc<"workspaces">
) {
  const counter = await ctx.db
    .query("boardCounters")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
    .unique();

  const now = Date.now();

  if (!counter) {
    const prefix = keyPrefix(workspace.name);

    await ctx.db.insert("boardCounters", {
      workspaceId: workspace._id,
      prefix,
      lastNumber: 1,
      updatedAt: now,
    });

    return { number: 1, key: `${prefix}-1` };
  }

  const number = counter.lastNumber + 1;

  await ctx.db.patch(counter._id, { lastNumber: number, updatedAt: now });

  return { number, key: `${counter.prefix}-${number}` };
}

export async function logTaskEvent(
  ctx: MutationCtx,
  task: Pick<Doc<"boardTasks">, "_id" | "workspaceId">,
  event: {
    type: Doc<"boardTaskEvents">["type"];
    message: string;
    fromColumn?: Doc<"boardTaskEvents">["fromColumn"];
    toColumn?: Doc<"boardTaskEvents">["toColumn"];
    agentKey?: Doc<"boardTaskEvents">["agentKey"];
    model?: string;
    durationMs?: number;
    inputTokens?: number;
    outputTokens?: number;
    costCents?: number;
    detail?: string;
  }
) {
  await ctx.db.insert("boardTaskEvents", {
    taskId: task._id,
    workspaceId: task.workspaceId,
    ...event,
    createdAt: Date.now(),
  });
}

function validateDueDate(dueDate: string | undefined | null) {
  if (dueDate == null || dueDate === "") return;

  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dueDate);

  if (!match) {
    throw new Error("Due date must look like YYYY-MM-DD.");
  }

  const parsed = new Date(`${dueDate}T00:00:00Z`);

  if (Number.isNaN(parsed.getTime())) {
    throw new Error("Due date is not a real date.");
  }
}

function validateEstimate(estimate: number | undefined | null) {
  if (estimate == null) return;

  if (!(ESTIMATES as readonly number[]).includes(estimate)) {
    throw new Error("Estimate must be one of " + ESTIMATES.join(", ") + ".");
  }
}

function cleanTitle(title: string) {
  const text = title.trim();

  if (!text || text.length > MAX_TITLE_LENGTH) {
    throw new Error(`Title must be 1 to ${MAX_TITLE_LENGTH} characters.`);
  }

  return text;
}

function cleanDescription(description: string | undefined | null) {
  const text = description?.trim();

  if (text && text.length > MAX_DESCRIPTION_LENGTH) {
    throw new Error(
      `Description can be at most ${MAX_DESCRIPTION_LENGTH} characters.`
    );
  }

  return text || undefined;
}

// ---------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------

// Everything the Board page needs. Tasks come back already ordered by
// priority, then due date, then age, so every column is in "work on this
// next" order.
export const listBoard = query({
  args: {},

  handler: async (ctx) => {
    const result = await getActiveWorkspaceForUser(ctx);

    if (!result) {
      return null;
    }

    const { workspace } = result;
    const repository = await ctx.db.get(workspace.repositoryId);

    const tasks = await ctx.db
      .query("boardTasks")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
      .take(500);

    tasks.sort(
      (a, b) =>
        a.priorityRank - b.priorityRank ||
        (a.dueDate ?? "9999-12-31").localeCompare(b.dueDate ?? "9999-12-31") ||
        a.createdAt - b.createdAt
    );

    return {
      workspace: {
        _id: workspace._id,
        name: workspace.name,
        status: workspace.status,
        backendWorkspaceId: workspace.backendWorkspaceId ?? null,
        repositoryFullName: repository?.fullName ?? null,
        repositoryUrl: repository?.htmlUrl ?? null,
      },
      tasks,
    };
  },
});

// One task with its history, for the detail dialog.
export const getTask = query({
  args: { taskId: v.id("boardTasks") },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      return null;
    }

    const task = await ctx.db.get(args.taskId);

    if (!task || task.clerkId !== identity.subject) {
      return null;
    }

    const events = await ctx.db
      .query("boardTaskEvents")
      .withIndex("by_task", (q) => q.eq("taskId", task._id))
      .order("desc")
      .take(50);

    return { task, events };
  },
});

// ---------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------

export const createTask = mutation({
  args: {
    type: taskTypeValidator,
    title: v.string(),
    description: v.optional(v.string()),
    priority: priorityValidator,
    column: columnValidator,
    dueDate: v.optional(v.string()),
    estimate: v.optional(v.number()),
  },

  handler: async (ctx, args) => {
    const { identity, workspace } = await requireActiveWorkspace(ctx);

    const title = cleanTitle(args.title);
    const description = cleanDescription(args.description);

    validateDueDate(args.dueDate);
    validateEstimate(args.estimate);

    // Every column except Done is picked up by the agents, starting with
    // the agent that matches the column (see COLUMN_TO_START_STAGE).
    const startStage = COLUMN_TO_START_STAGE[args.column];
    const runnable = startStage !== undefined && workspaceCanRun(workspace);

    const { number, key } = await allocateTaskKey(ctx, workspace);
    const now = Date.now();

    const taskId = await ctx.db.insert("boardTasks", {
      workspaceId: workspace._id,
      clerkId: identity.subject,
      number,
      key,
      type: args.type,
      title,
      description,
      priority: args.priority,
      priorityRank: PRIORITY_RANK[args.priority],
      column: args.column,
      dueDate: args.dueDate || undefined,
      estimate: args.estimate,
      agentState: runnable ? "queued" : "idle",
      startStage: runnable ? startStage : undefined,
      completedAt: args.column === "done" ? now : undefined,
      createdAt: now,
      updatedAt: now,
    });

    await logTaskEvent(
      ctx,
      { _id: taskId, workspaceId: workspace._id },
      {
        type: "created",
        message:
          runnable && startStage
            ? `${key} created and queued for the ${START_STAGE_LABELS[startStage]}`
            : `${key} created`,
        toColumn: args.column,
      }
    );

    return taskId;
  },
});

export const updateTask = mutation({
  args: {
    taskId: v.id("boardTasks"),
    title: v.optional(v.string()),
    description: v.optional(v.string()),
    priority: v.optional(priorityValidator),
    // null = remove the value
    dueDate: v.optional(v.union(v.string(), v.null())),
    estimate: v.optional(v.union(v.number(), v.null())),
  },

  handler: async (ctx, args) => {
    const task = await requireOwnedTask(ctx, args.taskId);

    const patch: Partial<Doc<"boardTasks">> = { updatedAt: Date.now() };
    const changed: string[] = [];

    if (args.title !== undefined) {
      patch.title = cleanTitle(args.title);
      changed.push("title");
    }

    if (args.description !== undefined) {
      patch.description = cleanDescription(args.description);
      changed.push("description");
    }

    if (args.priority !== undefined && args.priority !== task.priority) {
      patch.priority = args.priority;
      patch.priorityRank = PRIORITY_RANK[args.priority];
      changed.push("priority");
    }

    if (args.dueDate !== undefined) {
      validateDueDate(args.dueDate);
      patch.dueDate = args.dueDate || undefined;
      changed.push("due date");
    }

    if (args.estimate !== undefined) {
      validateEstimate(args.estimate);
      patch.estimate = args.estimate ?? undefined;
      changed.push("estimate");
    }

    if (changed.length === 0) {
      return;
    }

    await ctx.db.patch(task._id, patch);

    await logTaskEvent(ctx, task, {
      type: "updated",
      message: `Updated ${changed.join(", ")}`,
    });
  },
});

// Manual drag-and-drop. Moving a card never starts the agents.
// Drag-and-drop (or the Move menu). Moving a card into a column queues it
// for the agent of that column: In development -> Developer, Testing ->
// Tester, In review -> Reviewer, Todo -> the whole AI team. Done is never
// run. Pass runAgents: false to move a card without starting anything.
export const moveTask = mutation({
  args: {
    taskId: v.id("boardTasks"),
    column: columnValidator,
    runAgents: v.optional(v.boolean()),
  },
 
  handler: async (ctx, args) => {
    const task = await requireOwnedTask(ctx, args.taskId);
 
    if (task.column === args.column) {
      return;
    }
 
    if (BUSY_STATES.includes(task.agentState)) {
      throw new Error(
        "An agent is working on this task. Stop the run before moving it."
      );
    }
 
    const workspace = await ctx.db.get(task.workspaceId);
    const startStage = COLUMN_TO_START_STAGE[args.column];
 
    const shouldRun =
      args.runAgents !== false &&
      startStage !== undefined &&
      task.agentState !== "completed" &&
      workspace !== null &&
      workspaceCanRun(workspace);
 
    const now = Date.now();
 
    await ctx.db.patch(task._id, {
      column: args.column,
      agentState: shouldRun
        ? "queued"
        : task.agentState === "completed"
          ? "completed"
          : "idle",
      startStage: shouldRun ? startStage : undefined,
      runFirst: undefined,
      activeAgent: undefined,
      currentStage: undefined,
      errorMessage: undefined,
      completedAt: args.column === "done" ? now : undefined,
      updatedAt: now,
    });
 
    await logTaskEvent(ctx, task, {
      type: "moved",
      message: "Moved manually",
      fromColumn: task.column,
      toColumn: args.column,
    });
 
    if (shouldRun && startStage) {
      await logTaskEvent(ctx, task, {
        type: "queued",
        message: `Queued for the ${START_STAGE_LABELS[startStage]}`,
      });
    }
  },
});

export const deleteTask = mutation({
  args: { taskId: v.id("boardTasks") },

  handler: async (ctx, args) => {
    const task = await requireOwnedTask(ctx, args.taskId);

    if (BUSY_STATES.includes(task.agentState)) {
      throw new Error(
        "An agent is working on this task. Stop the run before deleting it."
      );
    }

    const events = await ctx.db
      .query("boardTaskEvents")
      .withIndex("by_task", (q) => q.eq("taskId", task._id))
      .take(500);

    for (const event of events) {
      await ctx.db.delete(event._id);
    }

    await ctx.db.delete(task._id);
  },
});

// ---------------------------------------------------------------------
// Agent runs
// ---------------------------------------------------------------------

// A claim whose browser vanished before the backend job existed is released.
const STALE_START_MS = 120_000;

const STAGE_LABELS: Record<string, string> = {
  research: "research",
  development: "implementation",
  baseline_testing: "baseline tests",
  testing: "testing",
  final_verification: "final verification",
  review: "review",
};

const AGENT_NAMES: Record<string, string> = {
  researcher: "Researcher",
  developer: "Developer",
  tester: "Tester",
  reviewer: "Reviewer",
};

function byPriorityThenDue(a: Doc<"boardTasks">, b: Doc<"boardTasks">) {
  return (
    Number(Boolean(b.runFirst)) - Number(Boolean(a.runFirst)) ||
    a.priorityRank - b.priorityRank ||
    (a.dueDate ?? "9999-12-31").localeCompare(b.dueDate ?? "9999-12-31") ||
    a.createdAt - b.createdAt
  );
}

async function completeTask(
  ctx: MutationCtx,
  task: Doc<"boardTasks">,
  fields: {
    prUrl?: string;
    prNumber?: number;
    branch?: string;
    resultSummary?: string;
  },
  now: number
) {
  if (task.agentState === "completed") {
    // The dispatcher can finish the card before the pull-request event
    // arrives. Do not lose the summary in that case.
    if (fields.resultSummary && !task.resultSummary) {
      await ctx.db.patch(task._id, {
        resultSummary: fields.resultSummary,
        updatedAt: now,
      });
    }
    return;
  }

  await ctx.db.patch(task._id, {
    column: "done",
    agentState: "completed",
    activeAgent: undefined,
    currentStage: undefined,
    errorMessage: undefined,
    prUrl: fields.prUrl ?? task.prUrl,
    prNumber: fields.prNumber ?? task.prNumber,
    branch: fields.branch ?? task.branch,
    resultSummary: fields.resultSummary ?? task.resultSummary,
    completedAt: now,
    updatedAt: now,
  });

  await logTaskEvent(ctx, task, {
    type: "pull_request_opened",
    message: fields.prNumber
      ? `Pull request #${fields.prNumber} opened`
      : "Pull request opened",
    fromColumn: task.column,
    toColumn: "done",
  });
}

// A failed card is put back in the queue by itself this many times before
// it shows "The last run failed". Most failures (a flaky model, a git
// hiccup, a restarted backend) are gone on the second try.
const MAX_AUTO_RETRIES = 2;

// Failures a retry cannot fix, because a person has to do something.
const NO_AUTO_RETRY = [
  /more detail/i,
  /clarification/i,
  /turned off/i,
  /credits/i,
  /monthly budget/i,
  /spending limit/i,
  /usage limit/i,
  /not ready/i,
  /not found/i,
  /paused/i,
];

// Raw git / shell output is useless on a card.
function friendlyFailure(message: string) {
  const text = message.replace(/\s+/g, " ").trim();

  if (/cmd\(|exit code|git (diff|add|apply|reset)|index\.lock/i.test(text)) {
    return "A git step failed while collecting the changes.";
  }

  return text || "The run failed.";
}

async function failTask(
  ctx: MutationCtx,
  task: Doc<"boardTasks">,
  message: string,
  now: number
) {
  if (task.agentState === "failed") return;

  const reason = friendlyFailure(message);
  const retries = task.autoRetries ?? 0;

  if (
    BUSY_STATES.includes(task.agentState) &&
    retries < MAX_AUTO_RETRIES &&
    !NO_AUTO_RETRY.some((pattern) => pattern.test(reason))
  ) {
    await ctx.db.patch(task._id, {
      agentState: "queued",
      runId: undefined,
      activeAgent: undefined,
      currentStage: undefined,
      errorMessage: undefined,
      autoRetries: retries + 1,
      updatedAt: now,
    });

    await logTaskEvent(ctx, task, {
      type: "queued",
      message: `The run failed. Trying again automatically (${retries + 1} of ${MAX_AUTO_RETRIES})`,
      detail: reason.slice(0, 300),
    });

    return;
  }

  await ctx.db.patch(task._id, {
    agentState: "failed",
    activeAgent: undefined,
    currentStage: undefined,
    errorMessage: reason.slice(0, 300),
    updatedAt: now,
  });

  await logTaskEvent(ctx, task, {
    type: "failed",
    message: reason.slice(0, 160),
  });
}

// Called from usage.recordAgentEvent for every event the Python backend
// sends. This is what moves a card when an agent starts a stage.
export async function syncBoardFromAgentEvent(
  ctx: MutationCtx,
  event: {
    type: string;
    runId: string;
    boardTaskId?: string;
    workspaceId: Id<"workspaces">;
    stage?: string;
    branch?: string;
    pullRequestNumber?: number;
    pullRequestUrl?: string;
    errorMessage?: string;
    resultSummary?: string;
  },
  now: number
) {
  let task: Doc<"boardTasks"> | null = await ctx.db
    .query("boardTasks")
    .withIndex("by_run_id", (q) => q.eq("runId", event.runId))
    .first();

  // The backend can send its first events before the dispatcher has called
  // attach (which is what stores the runId). Find the card by the task id
  // the backend carries, and adopt the runId now. Only a card that is
  // "starting" and has no run yet can be adopted, so a late event from an
  // old run can never hijack a card.
  if (!task && event.boardTaskId) {
    const taskId = ctx.db.normalizeId("boardTasks", event.boardTaskId);
    const candidate = taskId ? await ctx.db.get(taskId) : null;

    if (
      candidate &&
      candidate.workspaceId === event.workspaceId &&
      candidate.agentState === "starting" &&
      !candidate.runId
    ) {
      await ctx.db.patch(candidate._id, { runId: event.runId, updatedAt: now });
      task = { ...candidate, runId: event.runId, updatedAt: now };
    }
  }

  if (!task) return;

  if (event.type === "pull_request_opened") {
    await completeTask(
      ctx,
      task,
      {
        prUrl: event.pullRequestUrl,
        prNumber: event.pullRequestNumber,
        branch: event.branch,
        resultSummary: event.resultSummary
      },
      now
    );
    return;
  }

  // Late events must not revive a task that was stopped, failed or finished.
  if (!BUSY_STATES.includes(task.agentState)) return;

  if (event.type === "run_failed") {
    await failTask(ctx, task, event.errorMessage ?? "The run failed.", now);
    return;
  }

  if (event.type === "run_finished") {
    if (task.activeAgent || task.currentStage) {
      await ctx.db.patch(task._id, {
        activeAgent: undefined,
        currentStage: undefined,
        updatedAt: now,
      });
    }
    return;
  }

  if (event.type === "stage_started" && event.stage) {
    const agentKey = STAGE_TO_AGENT[event.stage];

    if (!agentKey) return;

    // Retried events must not log twice.
    if (task.currentStage === event.stage && task.activeAgent === agentKey) {
      return;
    }

    const column = STAGE_TO_COLUMN[event.stage] ?? task.column;
    const message = `${AGENT_NAMES[agentKey]} started ${
      STAGE_LABELS[event.stage] ?? event.stage
    }`;

    await ctx.db.patch(task._id, {
      column,
      activeAgent: agentKey,
      currentStage: event.stage,
      agentState: "running",
      updatedAt: now,
    });

    await logTaskEvent(ctx, task, {
      type: column !== task.column ? "moved" : "agent_stage",
      message,
      fromColumn: column !== task.column ? task.column : undefined,
      toColumn: column !== task.column ? column : undefined,
      agentKey,
    });
  }
}

// Called from usage.recordAgentEvent when a stage finishes. Adds the
// stage's cost and tokens to the card and writes a "stage finished" row
// in the card's history.
export async function recordStageOnBoardTask(
  ctx: MutationCtx,
  stage: {
    runId: string;
    workspaceId: Id<"workspaces">;
    stage: string;
    agentKey: "researcher" | "developer" | "tester" | "reviewer";
    model?: string;
    durationMs: number;
    inputTokens?: number;
    outputTokens?: number;
    costCents: number;
  },
  now: number
) {
  // usage.ts runs syncBoardFromAgentEvent first, so the card already has
  // its runId by the time we get here.
  const task = await ctx.db
    .query("boardTasks")
    .withIndex("by_run_id", (q) => q.eq("runId", stage.runId))
    .first();

  if (!task || task.workspaceId !== stage.workspaceId) return;

  const round4 = (value: number) => Math.round(value * 10000) / 10000;

  await ctx.db.patch(task._id, {
    costCents: round4((task.costCents ?? 0) + stage.costCents),
    inputTokens: (task.inputTokens ?? 0) + (stage.inputTokens ?? 0),
    outputTokens: (task.outputTokens ?? 0) + (stage.outputTokens ?? 0),
    updatedAt: now,
  });

  await logTaskEvent(ctx, task, {
    type: "stage_completed",
    message: `${AGENT_NAMES[stage.agentKey]} finished ${
      STAGE_LABELS[stage.stage] ?? stage.stage
    }`,
    agentKey: stage.agentKey,
    model: stage.model,
    durationMs: stage.durationMs,
    inputTokens: stage.inputTokens,
    outputTokens: stage.outputTokens,
    costCents: stage.costCents,
  });
}

// Called from usage.recordAgentEvent when a Gemini model fails during a
// stage. The backend then continues with the next model, so the card keeps
// running. This only leaves a trace in the card's history.
export async function recordModelFailureOnBoardTask(
  ctx: MutationCtx,
  failure: {
    runId: string;
    workspaceId: Id<"workspaces">;
    stage: string;
    model?: string;
    errorMessage?: string;
  },
  now: number
) {
  const task = await ctx.db
    .query("boardTasks")
    .withIndex("by_run_id", (q) => q.eq("runId", failure.runId))
    .first();

  if (!task || task.workspaceId !== failure.workspaceId) return;

  const agentKey = STAGE_TO_AGENT[failure.stage];
  const model = failure.model?.replace("gemini/", "");
  const detail = failure.errorMessage?.slice(0, 300);

  const message = `${agentKey ? AGENT_NAMES[agentKey] : "Agent"}: ${
    model ?? "model"
  } failed during ${STAGE_LABELS[failure.stage] ?? failure.stage}`;

  // Retried events must not log twice.
  const recent = await ctx.db
    .query("boardTaskEvents")
    .withIndex("by_task", (q) => q.eq("taskId", task._id))
    .order("desc")
    .take(5);

  if (
    recent.some(
      (row) =>
        row.type === "model_failed" &&
        row.message === message &&
        row.detail === detail &&
        now - row.createdAt < 30_000
    )
  ) {
    return;
  }

  await logTaskEvent(ctx, task, {
    type: "model_failed",
    message,
    agentKey,
    model: failure.model,
    detail,
  });
}

// The runner calls this. It hands out the next task atomically, so two
// open tabs can never start two runs at once.
export const claimNext = mutation({
  args: {},

  handler: async (ctx) => {
    const { workspace } = await requireActiveWorkspace(ctx);

    if (workspace.status !== "ready" || !workspace.backendWorkspaceId) {
      return null;
    }

    const now = Date.now();

    const starting = await ctx.db
      .query("boardTasks")
      .withIndex("by_workspace_and_state", (q) =>
        q.eq("workspaceId", workspace._id).eq("agentState", "starting")
      )
      .take(20);

    for (const task of starting) {
      if (!task.runId && now - task.updatedAt > STALE_START_MS) {
        await ctx.db.patch(task._id, { agentState: "queued", updatedAt: now });
      }
    }

    // One run at a time: the agents share a single git working tree.
    for (const state of BUSY_STATES) {
      const busy = await ctx.db
        .query("boardTasks")
        .withIndex("by_workspace_and_state", (q) =>
          q.eq("workspaceId", workspace._id).eq("agentState", state)
        )
        .first();

      if (busy) return null;
    }

    const queued = await ctx.db
      .query("boardTasks")
      .withIndex("by_workspace_and_state", (q) =>
        q.eq("workspaceId", workspace._id).eq("agentState", "queued")
      )
      .take(100);

    if (queued.length === 0) return null;

    queued.sort(byPriorityThenDue);
    const next = queued[0];

    await ctx.db.patch(next._id, {
      agentState: "starting",
      runId: undefined,
      activeAgent: undefined,
      currentStage: undefined,
      errorMessage: undefined,
      completedAt: undefined,
      startedAt: now,
      updatedAt: now,
    });

    return { ...next, agentState: "starting" as const };
  },
});

// The backend job exists: remember its id so events can find this card.
export const attachRun = mutation({
  args: {
    taskId: v.id("boardTasks"),
    runId: v.string(),
  },

  handler: async (ctx, args) => {
    const task = await requireOwnedTask(ctx, args.taskId);

    await ctx.db.patch(task._id, {
      runId: args.runId,
      agentState: "running",
      runFirst: undefined,
      updatedAt: Date.now(),
    });

    await logTaskEvent(ctx, task, {
      type: "agent_started",
      message: "The AI team started working on this task",
    });
  },
});

// The runner reports what it sees when polling the backend job.
export const reportRun = mutation({
  args: {
    taskId: v.id("boardTasks"),
    state: v.union(
      v.literal("running"),
      v.literal("awaiting_plan"),
      v.literal("awaiting_review"),
      v.literal("failed"),
      v.literal("cancelled")
    ),
    message: v.optional(v.string()),
  },

  handler: async (ctx, args) => {
    const task = await requireOwnedTask(ctx, args.taskId);
    const now = Date.now();

    if (task.agentState === "completed") return;

    switch (args.state) {
      case "running":
      case "awaiting_plan":
        if (task.agentState !== args.state) {
          await ctx.db.patch(task._id, {
            agentState: args.state,
            updatedAt: now,
          });
        }
        break;

      case "awaiting_review":
        if (task.agentState !== "awaiting_review") {
          await ctx.db.patch(task._id, {
            agentState: "awaiting_review",
            column: "in_review",
            activeAgent: undefined,
            currentStage: undefined,
            updatedAt: now,
          });

          await logTaskEvent(ctx, task, {
            type: "review_ready",
            message: "Changes are ready for your review",
            fromColumn: task.column !== "in_review" ? task.column : undefined,
            toColumn: task.column !== "in_review" ? "in_review" : undefined,
          });
        }
        break;

      case "failed":
        await failTask(ctx, task, args.message ?? "The run failed.", now);
        break;

      case "cancelled":
        // Stop button and runner can both report this. Only the first counts.
        if (!BUSY_STATES.includes(task.agentState)) break;

        await ctx.db.patch(task._id, {
          agentState: "idle",
          column: "todo",
          runId: undefined,
          activeAgent: undefined,
          currentStage: undefined,
          errorMessage: undefined,
          updatedAt: now,
        });

        await logTaskEvent(ctx, task, {
          type: "stopped",
          message: "Run stopped",
          fromColumn: task.column !== "todo" ? task.column : undefined,
          toColumn: task.column !== "todo" ? "todo" : undefined,
        });
        break;
    }
  },
});

export const markCompleted = mutation({
  args: {
    taskId: v.id("boardTasks"),
    prUrl: v.optional(v.string()),
    prNumber: v.optional(v.number()),
    branch: v.optional(v.string()),
  },

  handler: async (ctx, args) => {
    const task = await requireOwnedTask(ctx, args.taskId);

    await completeTask(
      ctx,
      task,
      { prUrl: args.prUrl, prNumber: args.prNumber, branch: args.branch },
      Date.now()
    );
  },
});

// For manual cards and failed runs: queue the card again. It runs from the
// agent of the column it is in (Done restarts from Todo).
export const runWithAgents = mutation({
  args: { taskId: v.id("boardTasks") },
 
  handler: async (ctx, args) => {
    const { workspace } = await requireActiveWorkspace(ctx);
    const task = await requireOwnedTask(ctx, args.taskId);
 
    if (task.workspaceId !== workspace._id) {
      throw new Error("Task not found.");
    }
 
    if (BUSY_STATES.includes(task.agentState)) {
      throw new Error("An agent is already working on this task.");
    }
 
    if (task.agentState === "completed") {
      throw new Error("This task already has a pull request.");
    }
 
    if (!workspaceCanRun(workspace)) {
      throw new Error("The workspace is not ready yet.");
    }
 
    const column = task.column === "done" ? "todo" : task.column;
    const startStage = COLUMN_TO_START_STAGE[column] ?? "research";
    const now = Date.now();
 
    await ctx.db.patch(task._id, {
      column,
      agentState: "queued",
      startStage,
      autoRetries: 0,
      runFirst: undefined,
      runId: undefined,
      activeAgent: undefined,
      currentStage: undefined,
      errorMessage: undefined,
      prUrl: undefined,
      prNumber: undefined,
      branch: undefined,
      resultSummary: undefined,
      completedAt: undefined,
      updatedAt: now,
    });
 
    await logTaskEvent(ctx, task, {
      type: "queued",
      message: `Queued for the ${START_STAGE_LABELS[startStage]}`,
      fromColumn: column !== task.column ? task.column : undefined,
      toColumn: column !== task.column ? column : undefined,
    });
  },
});
 
// "Stop the current task and run this one instead."
// The agent that is working right now is stopped (its card goes back to
// Todo), and this card is queued to run next. It returns the backend job
// ids that were stopped; the browser must call the backend stop endpoint
// for each of them.
export const replaceActiveRun = mutation({
  args: { taskId: v.id("boardTasks") },
 
  handler: async (ctx, args) => {
    const { workspace } = await requireActiveWorkspace(ctx);
    const task = await requireOwnedTask(ctx, args.taskId);
 
    if (task.workspaceId !== workspace._id) {
      throw new Error("Task not found.");
    }
 
    if (BUSY_STATES.includes(task.agentState)) {
      throw new Error("An agent is already working on this task.");
    }
 
    if (task.agentState === "completed") {
      throw new Error("This task already has a pull request.");
    }
 
    if (!workspaceCanRun(workspace)) {
      throw new Error("The workspace is not ready yet.");
    }
 
    const now = Date.now();
    const stoppedRunIds: string[] = [];
 
    for (const state of BUSY_STATES) {
      const busy = await ctx.db
        .query("boardTasks")
        .withIndex("by_workspace_and_state", (q) =>
          q.eq("workspaceId", workspace._id).eq("agentState", state)
        )
        .take(5);
 
      for (const other of busy) {
        if (other._id === task._id) continue;
 
        // The agents are done; a person still has to look at the changes.
        // Stopping would throw that work away, so ask for a decision first.
        if (state === "awaiting_review") {
          throw new Error(
            `${other.key} has changes waiting for your review. Approve or reject them first.`
          );
        }
 
        if (other.runId) {
          stoppedRunIds.push(other.runId);
        }
 
        await ctx.db.patch(other._id, {
          agentState: "idle",
          column: "todo",
          startStage: undefined,
          runFirst: undefined,
          runId: undefined,
          activeAgent: undefined,
          currentStage: undefined,
          errorMessage: undefined,
          updatedAt: now,
        });
 
        await logTaskEvent(ctx, other, {
          type: "stopped",
          message: `Stopped so ${task.key} could run`,
          fromColumn: other.column !== "todo" ? other.column : undefined,
          toColumn: other.column !== "todo" ? "todo" : undefined,
        });
      }
    }
 
    const column = task.column === "done" ? "todo" : task.column;
    const startStage = COLUMN_TO_START_STAGE[column] ?? "research";
 
    await ctx.db.patch(task._id, {
      column,
      agentState: "queued",
      startStage,
      autoRetries: 0,
      runFirst: true,
      runId: undefined,
      activeAgent: undefined,
      currentStage: undefined,
      errorMessage: undefined,
      prUrl: undefined,
      prNumber: undefined,
      branch: undefined,
      resultSummary: undefined,
      completedAt: undefined,
      updatedAt: now,
    });
 
    await logTaskEvent(ctx, task, {
      type: "queued",
      message: `Queued to run next with the ${START_STAGE_LABELS[startStage]}`,
      fromColumn: column !== task.column ? task.column : undefined,
      toColumn: column !== task.column ? column : undefined,
    });
 
    return { stoppedRunIds };
  },
});
 
// The runner claimed a card, but the backend said "busy / still stopping".
// Put the card back in the queue instead of failing it.
export const releaseClaim = mutation({
  args: { taskId: v.id("boardTasks") },
 
  handler: async (ctx, args) => {
    const task = await requireOwnedTask(ctx, args.taskId);
 
    if (task.agentState !== "starting" || task.runId) return;
 
    await ctx.db.patch(task._id, {
      agentState: "queued",
      updatedAt: Date.now(),
    });
  },
});

// ---------------------------------------------------------------------
// Backend dispatcher: called by the Python backend (see http.ts)
// ---------------------------------------------------------------------

const TYPE_LABELS: Record<string, string> = {
  issue: "Issue",
  bug: "Bug",
  feature: "Feature",
};

const PRIORITY_LABELS: Record<string, string> = {
  urgent: "Urgent",
  high: "High",
  medium: "Medium",
  low: "Low",
};

// Same text as buildAgentPrompt in lib/board.ts. Keep the two in sync.
function buildTaskPrompt(task: Doc<"boardTasks">) {
  const action =
    task.type === "bug"
      ? "Fix this bug"
      : task.type === "feature"
        ? "Implement this feature"
        : "Complete this task";

  const facts = [
    `Board task ${task.key} (${TYPE_LABELS[task.type] ?? task.type})`,
    `Priority: ${PRIORITY_LABELS[task.priority] ?? task.priority}`,
    task.dueDate ? `Due: ${task.dueDate}` : null,
    task.estimate !== undefined ? `Estimate: ${task.estimate} points` : null,
  ].filter(Boolean);

  const lines = [`${action}: ${task.title}`, facts.join(" · ")];

  if (task.description?.trim()) {
    lines.push("", "Details:", task.description.trim());
  }

  lines.push("");

  if (task.type === "bug") {
    lines.push(
      "Find the root cause first and apply the smallest correct fix. Add or update a test that covers it when practical."
    );
  } else if (task.type === "feature") {
    lines.push(
      "Follow the repository's existing patterns and keep the change focused on this feature."
    );
  } else {
    lines.push("Keep the change focused on what this task asks for.");
  }

  if (task.priority === "urgent") {
    lines.push("This is urgent: prefer the smallest safe change.");
  }

  return lines.join("\n");
}

// Same as agents.getRunConfig, without the user login check.
async function loadRunConfig(
  ctx: MutationCtx,
  workspaceId: Id<"workspaces">
) {
  const agents = await ctx.db
    .query("agents")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", workspaceId))
    .collect();

  const config: Record<string, unknown> = {};

  for (const agent of agents) {
    const allowed = new Set(availableSkillKeys(agent.key));

    const skillPrompts = agent.skills
      .filter((skillKey) => allowed.has(skillKey))
      .map((skillKey) => SKILLS.find((skill) => skill.key === skillKey)?.prompt)
      .filter((prompt): prompt is string => Boolean(prompt));

    config[agent.key] = {
      ...(agent.instructions ? { instructions: agent.instructions } : {}),
      maxTurns: agent.maxTurns,
      skillPrompts,
      isActive: agent.isActive,
    };
  }

  return config;
}

// Hands out the next queued card of every workspace that is free.
export const dispatchClaim = internalMutation({
  args: { skipBackendWorkspaceIds: v.array(v.string()) },

  handler: async (ctx, args) => {
    const now = Date.now();
    const skip = new Set(args.skipBackendWorkspaceIds);

    // A claim whose backend vanished before the job existed is released.
    const starting = await ctx.db
      .query("boardTasks")
      .withIndex("by_agent_state", (q) => q.eq("agentState", "starting"))
      .take(100);

    for (const task of starting) {
      if (!task.runId && now - task.updatedAt > STALE_START_MS) {
        await ctx.db.patch(task._id, { agentState: "queued", updatedAt: now });
      }
    }

    const queued = await ctx.db
      .query("boardTasks")
      .withIndex("by_agent_state", (q) => q.eq("agentState", "queued"))
      .take(200);

    const byWorkspace = new Map<Id<"workspaces">, Doc<"boardTasks">[]>();

    for (const task of queued) {
      const list = byWorkspace.get(task.workspaceId) ?? [];
      list.push(task);
      byWorkspace.set(task.workspaceId, list);
    }

    const claims = [];

    for (const [workspaceId, tasks] of byWorkspace) {
      const workspace = await ctx.db.get(workspaceId);

      if (!workspace || !workspaceCanRun(workspace)) continue;

      const backendWorkspaceId = workspace.backendWorkspaceId as string;

      if (skip.has(backendWorkspaceId)) continue;

      // One run at a time: the agents share a single git working tree.
      let busy = false;

      for (const state of BUSY_STATES) {
        const found = await ctx.db
          .query("boardTasks")
          .withIndex("by_workspace_and_state", (q) =>
            q.eq("workspaceId", workspaceId).eq("agentState", state)
          )
          .first();

        if (found) {
          busy = true;
          break;
        }
      }

      if (busy) continue;

      tasks.sort(byPriorityThenDue);
      const next = tasks[0];

      await ctx.db.patch(next._id, {
        agentState: "starting",
        runId: undefined,
        activeAgent: undefined,
        currentStage: undefined,
        errorMessage: undefined,
        completedAt: undefined,
        startedAt: now,
        updatedAt: now,
      });

      claims.push({
        taskId: next._id,
        backendWorkspaceId,
        prompt: buildTaskPrompt(next),
        startStage:
          next.startStage ?? COLUMN_TO_START_STAGE[next.column] ?? "research",
        agentConfig: await loadRunConfig(ctx, workspaceId),
      });
    }

    return claims;
  },
});

// The backend job exists. ok:false means the card was stopped or replaced
// in the meantime, so the backend must stop the job again.
export const dispatchAttach = internalMutation({
  args: { taskId: v.id("boardTasks"), runId: v.string() },

  handler: async (ctx, args) => {
    const task = await ctx.db.get(args.taskId);

    if (!task) return { ok: false };

    // Early events may already have adopted this run (see
    // syncBoardFromAgentEvent). That is fine: same run, still busy.
    const alreadyAdopted =
      task.runId === args.runId && BUSY_STATES.includes(task.agentState);

    if (task.agentState !== "starting" && !alreadyAdopted) {
      return { ok: false };
    }

    await ctx.db.patch(task._id, {
      runId: args.runId,
      agentState: alreadyAdopted ? task.agentState : "running",
      runFirst: undefined,
      updatedAt: Date.now(),
    });

    await logTaskEvent(ctx, task, {
      type: "agent_started",
      message: "The AI team started working on this task",
    });

    return { ok: true };
  },
});

// The backend was busy: put the card back in the queue.
export const dispatchRelease = internalMutation({
  args: { taskId: v.id("boardTasks") },

  handler: async (ctx, args) => {
    const task = await ctx.db.get(args.taskId);

    if (!task || task.agentState !== "starting" || task.runId) return;

    await ctx.db.patch(task._id, {
      agentState: "queued",
      updatedAt: Date.now(),
    });
  },
});

// What the backend saw. Reports for a run that is no longer the card's
// current run (stopped, replaced, restarted) are ignored.
export const dispatchReport = internalMutation({
  args: {
    taskId: v.id("boardTasks"),
    runId: v.optional(v.string()),
    state: v.union(
      v.literal("awaiting_review"),
      v.literal("completed"),
      v.literal("failed"),
      v.literal("cancelled")
    ),
    message: v.optional(v.string()),
    prUrl: v.optional(v.string()),
    prNumber: v.optional(v.number()),
    branch: v.optional(v.string()),
  },

  handler: async (ctx, args) => {
    const task = await ctx.db.get(args.taskId);

    if (!task || task.agentState === "completed") return;

    const matches = args.runId
      ? task.runId === args.runId
      : task.agentState === "starting" && !task.runId;

    if (!matches) return;

    const now = Date.now();

    switch (args.state) {
      case "awaiting_review":
        if (task.agentState !== "awaiting_review") {
          await ctx.db.patch(task._id, {
            agentState: "awaiting_review",
            column: "in_review",
            activeAgent: undefined,
            currentStage: undefined,
            updatedAt: now,
          });

          await logTaskEvent(ctx, task, {
            type: "review_ready",
            message: "Changes are ready for your review",
            fromColumn: task.column !== "in_review" ? task.column : undefined,
            toColumn: task.column !== "in_review" ? "in_review" : undefined,
          });
        }
        break;

      case "completed":
        await completeTask(
          ctx,
          task,
          { prUrl: args.prUrl, prNumber: args.prNumber, branch: args.branch },
          now
        );
        break;

      case "failed":
        await failTask(ctx, task, args.message ?? "The run failed.", now);
        break;

      case "cancelled":
        if (!BUSY_STATES.includes(task.agentState)) break;

        await ctx.db.patch(task._id, {
          agentState: "idle",
          column: "todo",
          runId: undefined,
          activeAgent: undefined,
          currentStage: undefined,
          errorMessage: undefined,
          updatedAt: now,
        });

        await logTaskEvent(ctx, task, {
          type: "stopped",
          message: "Run stopped",
          fromColumn: task.column !== "todo" ? task.column : undefined,
          toColumn: task.column !== "todo" ? "todo" : undefined,
        });
        break;
    }
  },
});

// Runs Convex thinks are active, so the backend can pick them up again
// (or fail them if it lost them, for example after a restart).
export const dispatchRunning = internalQuery({
  args: {},

  handler: async (ctx) => {
    const rows: { taskId: Id<"boardTasks">; runId: string }[] = [];

    for (const state of ["running", "awaiting_plan"] as const) {
      const tasks = await ctx.db
        .query("boardTasks")
        .withIndex("by_agent_state", (q) => q.eq("agentState", state))
        .take(100);

      for (const task of tasks) {
        if (task.runId) rows.push({ taskId: task._id, runId: task.runId });
      }
    }

    return rows;
  },
});