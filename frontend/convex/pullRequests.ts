import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
  internalMutation
} from "./_generated/server";
import { AGENT_KEYS, type AgentKey } from "./agentCatalog";
import { RESOLUTION_STALE_MS } from "./conflictConfig";

const importedItem = v.object({
  number: v.number(),
  title: v.string(),
  url: v.string(),
  branch: v.optional(v.string()),
  baseBranch: v.optional(v.string()),
  status: v.union(v.literal("open"), v.literal("merged"), v.literal("closed")),
  filesChanged: v.number(),
  additions: v.number(),
  deletions: v.number(),
  checksPassed: v.boolean(),
  hasConflicts: v.optional(v.boolean()),
  createdAt: v.number(),
  mergedAt: v.optional(v.number()),
  closedAt: v.optional(v.number()),
});

export async function upsertPullRequestFromEvent(
  ctx: MutationCtx,
  workspace: Doc<"workspaces">,
  args: {
    runId: string;
    pullRequestNumber?: number;
    pullRequestUrl?: string;
    pullRequestTitle?: string;
    branch?: string;
    baseBranch?: string;
    filesChanged?: number;
    additions?: number;
    deletions?: number;
  },
  now: number
) {
  if (!args.pullRequestNumber || !args.pullRequestUrl) return;

  const number = args.pullRequestNumber;

  // Which agents did work in this run, and who finished last?
  const usage = await ctx.db
    .query("agentUsage")
    .withIndex("by_run", (q) => q.eq("runId", args.runId))
    .take(50);

  const done = new Set<AgentKey>(usage.map((row) => row.agentKey));
  const agentsCompleted = AGENT_KEYS.filter((key) => done.has(key));

  const last = [...usage].sort((a, b) => b.completedAt - a.completedAt)[0];
  const openedBy: AgentKey = last?.agentKey ?? "developer";

  // Link to the board card that started this run (if any).
  const task = await ctx.db
    .query("boardTasks")
    .withIndex("by_run_id", (q) => q.eq("runId", args.runId))
    .first();

  const fields = {
    title: args.pullRequestTitle?.trim() || task?.title || `Pull request #${number}`,
    url: args.pullRequestUrl,
    branch: args.branch,
    baseBranch: args.baseBranch ?? "main",
    taskId: task?._id,
    taskKey: task?.key,
    taskType: task?.type,
    runId: args.runId,
    filesChanged: args.filesChanged ?? 0,
    additions: args.additions ?? 0,
    deletions: args.deletions ?? 0,
    openedBy,
    agentsCompleted,
    updatedAt: now,
  };

  const existing = await ctx.db
    .query("pullRequests")
    .withIndex("by_workspace_and_number", (q) =>
      q.eq("workspaceId", workspace._id).eq("number", number)
    )
    .unique();

  // Retried events must not create a second row.
  if (existing) {
    await ctx.db.patch(existing._id, fields);
    return;
  }

  await ctx.db.insert("pullRequests", {
    workspaceId: workspace._id,
    clerkId: workspace.clerkId,
    number,
    status: "open",
    checksPassed: true,
    createdAt: now,
    ...fields,
  });
}

// ---------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------

async function getOwnedWorkspace(ctx: QueryCtx | MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) return null;

  const user = await ctx.db
    .query("users")
    .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
    .unique();

  if (!user?.activeWorkspaceId) return null;

  const workspace = await ctx.db.get(user.activeWorkspaceId);
  if (!workspace || workspace.clerkId !== identity.subject) return null;

  return { identity, workspace };
}

// ---------------------------------------------------------------
// Queries
// ---------------------------------------------------------------

// Everything the /dashboard/pull-requests page needs, in one live query.
export const list = query({
  args: {},

  handler: async (ctx) => {
    const owned = await getOwnedWorkspace(ctx);
    if (!owned) return null;

    const { workspace } = owned;

    const rows = await ctx.db
      .query("pullRequests")
      .withIndex("by_workspace_and_created_at", (q) =>
        q.eq("workspaceId", workspace._id)
      )
      .order("desc")
      .take(100);

    const repository = await ctx.db.get(workspace.repositoryId);

    const agents = await ctx.db
      .query("agents")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
      .collect();

    // Agents can be renamed in AI Team, so send the current names.
    const agentNames: Record<string, string> = {};
    for (const key of AGENT_KEYS) {
      agentNames[key] =
        agents.find((agent) => agent.key === key)?.name ??
        key.charAt(0).toUpperCase() + key.slice(1);
    }

    return {
      workspaceName: workspace.name,
      repoFullName: repository?.fullName ?? workspace.name,
      repoUrl: repository?.htmlUrl ?? null,
      agentNames,
      counts: {
        open: rows.filter((row) => row.status === "open").length,
        merged: rows.filter((row) => row.status === "merged").length,
        closed: rows.filter((row) => row.status === "closed").length,
      },
      items: rows.map((row) => ({
        _id: row._id,
        number: row.number,
        title: row.title,
        url: row.url,
        branch: row.branch ?? null,
        baseBranch: row.baseBranch ?? "main",
        status: row.status,
        taskKey: row.taskKey ?? null,
        taskType: row.taskType ?? null,
        filesChanged: row.filesChanged,
        additions: row.additions,
        deletions: row.deletions,
        openedBy: row.openedBy as AgentKey,
        agentsCompleted: row.agentsCompleted as AgentKey[],
        checksPassed: row.checksPassed,
        hasConflicts: row.status === "open" && (row.hasConflicts ?? false),
        resolution: row.resolution ?? null,
        createdAt: row.createdAt,
        mergedAt: row.mergedAt ?? null,
      })),
    };
  },
});

// Used by the Next.js API route right before it talks to GitHub.
export const getMergeTarget = query({
  args: { pullRequestId: v.id("pullRequests") },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return null;

    const pr = await ctx.db.get(args.pullRequestId);
    if (!pr || pr.clerkId !== identity.subject) return null;

    const workspace = await ctx.db.get(pr.workspaceId);
    if (!workspace) return null;

    const repository = await ctx.db.get(workspace.repositoryId);
    const connection = await ctx.db.get(workspace.githubConnectionId);

    if (!repository || !connection) return null;

    return {
      number: pr.number,
      status: pr.status,
      repositoryUrl: repository.htmlUrl,
      installationId: connection.installationId,
      backendWorkspaceId: workspace.backendWorkspaceId ?? "",
    };
  },
});

// Repository details the Next.js route sends to the backend to list every pull request.
export const getRepoTarget = query({
  args: {},

  handler: async (ctx) => {
    const owned = await getOwnedWorkspace(ctx);
    if (!owned) return null;

    const repository = await ctx.db.get(owned.workspace.repositoryId);
    const connection = await ctx.db.get(owned.workspace.githubConnectionId);

    if (!repository || !connection) return null;

    return {
      repositoryUrl: repository.htmlUrl,
      installationId: connection.installationId,
    };
  },
});

// Open pull requests of one IDE workspace, oldest first (the order they should be merged in).
export const listOpenForWorkspace = query({
  args: { backendWorkspaceId: v.string() },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) return [];

    const workspace = await ctx.db
      .query("workspaces")
      .withIndex("by_backend_workspace_id", (q) => q.eq("backendWorkspaceId", args.backendWorkspaceId))
      .unique();

    if (!workspace || workspace.clerkId !== identity.subject) return [];

    const rows = await ctx.db
      .query("pullRequests")
      .withIndex("by_workspace_and_created_at", (q) => q.eq("workspaceId", workspace._id))
      .order("asc")
      .take(100);

    return rows
      .filter((row) => row.status === "open")
      .map((row) => ({
        _id: row._id,
        number: row.number,
        title: row.title,
        url: row.url,
        branch: row.branch ?? null,
        baseBranch: row.baseBranch ?? "main",
        filesChanged: row.filesChanged,
        additions: row.additions,
        deletions: row.deletions,
      }));
  },
});

// ---------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------

// Saves what GitHub says about the PR (after Merge or Sync).
export const applyGithubState = mutation({
  args: {
    pullRequestId: v.id("pullRequests"),
    status: v.union(
      v.literal("open"),
      v.literal("merged"),
      v.literal("closed")
    ),
    additions: v.optional(v.number()),
    deletions: v.optional(v.number()),
    filesChanged: v.optional(v.number()),
    hasConflicts: v.optional(v.boolean()),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const pr = await ctx.db.get(args.pullRequestId);
    if (!pr || pr.clerkId !== identity.subject) {
      throw new Error("Pull request not found.");
    }

    const now = Date.now();

    await ctx.db.patch(pr._id, {
      status: args.status,
      additions: args.additions ?? pr.additions,
      deletions: args.deletions ?? pr.deletions,
      filesChanged: args.filesChanged ?? pr.filesChanged,
      hasConflicts: args.status === "open" ? (args.hasConflicts ?? pr.hasConflicts) : false,
      mergedAt:
        args.status === "merged" ? (pr.mergedAt ?? now) : pr.mergedAt,
      closedAt:
        args.status === "closed" ? (pr.closedAt ?? now) : pr.closedAt,
      lastSyncedAt: now,
      updatedAt: now,
    });
  },
});

// Marks the AI solver as running, unless it already is.
export const startResolution = mutation({
  args: { pullRequestId: v.id("pullRequests") },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const pr = await ctx.db.get(args.pullRequestId);
    if (!pr || pr.clerkId !== identity.subject || pr.status !== "open") {
      throw new Error("Pull request not found.");
    }

    const now = Date.now();
    const current = pr.resolution;

    if (current?.status === "running" && now - current.updatedAt < RESOLUTION_STALE_MS) {
      return { started: false };
    }

    await ctx.db.patch(pr._id, {
      resolution: { status: "running", step: "Starting the AI agent", files: [], updatedAt: now },
      updatedAt: now,
    });

    return { started: true };
  },
});

// Used when the backend could not even start the solver.
export const failResolution = mutation({
  args: { pullRequestId: v.id("pullRequests"), error: v.string() },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();
    if (!identity) throw new Error("Unauthorized");

    const pr = await ctx.db.get(args.pullRequestId);
    if (!pr || pr.clerkId !== identity.subject || pr.resolution?.status !== "running") return;

    await ctx.db.patch(pr._id, {
      resolution: { ...pr.resolution, status: "failed", step: "Stopped", error: args.error, updatedAt: Date.now() },
    });
  },
});

// Progress sent by the Python backend through /conflict-events.
export const recordResolution = internalMutation({
  args: {
    pullRequestId: v.string(),
    status: v.union(v.literal("running"), v.literal("resolved"), v.literal("failed")),
    step: v.string(),
    files: v.optional(v.array(v.string())),
    summary: v.optional(v.string()),
    error: v.optional(v.string()),
    hasConflicts: v.optional(v.boolean()),
  },

  handler: async (ctx, args) => {
    const id = ctx.db.normalizeId("pullRequests", args.pullRequestId);
    const pr = id ? await ctx.db.get(id) : null;
    if (!pr) return { ok: false };

    const now = Date.now();

    await ctx.db.patch(pr._id, {
      hasConflicts: args.hasConflicts ?? pr.hasConflicts,
      resolution: {
        status: args.status,
        step: args.step,
        files: args.files ?? pr.resolution?.files ?? [],
        summary: args.summary,
        error: args.error,
        updatedAt: now,
      },
      updatedAt: now,
    });

    return { ok: true };
  },
});

// Saves every pull request GitHub knows about. New ones are added, known ones get fresh status and counts.
export const importFromGithub = mutation({
  args: { items: v.array(importedItem) },

  handler: async (ctx, args) => {
    const owned = await getOwnedWorkspace(ctx);
    if (!owned) throw new Error("Unauthorized");

    const { workspace } = owned;
    const now = Date.now();
    let created = 0;

    for (const item of args.items.slice(0, 100)) {
      const existing = await ctx.db
        .query("pullRequests")
        .withIndex("by_workspace_and_number", (q) => q.eq("workspaceId", workspace._id).eq("number", item.number))
        .unique();

      if (existing) {
        await ctx.db.patch(existing._id, {
          status: item.status,
          additions: item.additions,
          deletions: item.deletions,
          filesChanged: item.filesChanged,
          hasConflicts: item.status === "open" ? (item.hasConflicts ?? existing.hasConflicts) : false,
          mergedAt: item.mergedAt ?? existing.mergedAt,
          closedAt: item.closedAt ?? existing.closedAt,
          lastSyncedAt: now,
          updatedAt: now,
        });
        continue;
      }

      await ctx.db.insert("pullRequests", {
        workspaceId: workspace._id,
        clerkId: workspace.clerkId,
        number: item.number,
        title: item.title,
        url: item.url,
        branch: item.branch,
        baseBranch: item.baseBranch,
        status: item.status,
        filesChanged: item.filesChanged,
        additions: item.additions,
        deletions: item.deletions,
        openedBy: "developer",
        agentsCompleted: [],
        checksPassed: item.checksPassed,
        hasConflicts: item.hasConflicts,
        mergedAt: item.mergedAt,
        closedAt: item.closedAt,
        lastSyncedAt: now,
        createdAt: item.createdAt || now,
        updatedAt: now,
      });

      created += 1;
    }

    return { created };
  },
});

// One-off: turns old board cards that already have a PR into rows.
// Run once:  npx convex run pullRequests:backfillFromBoard
export const backfillFromBoard = internalMutation({
  args: {},

  handler: async (ctx) => {
    const workspaces = await ctx.db.query("workspaces").take(200);
    let created = 0;

    for (const workspace of workspaces) {
      const tasks = await ctx.db
        .query("boardTasks")
        .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
        .take(500);

      for (const task of tasks) {
        if (!task.prNumber || !task.prUrl) continue;

        const existing = await ctx.db
          .query("pullRequests")
          .withIndex("by_workspace_and_number", (q) =>
            q.eq("workspaceId", workspace._id).eq("number", task.prNumber!)
          )
          .unique();

        if (existing) continue;

        await upsertPullRequestFromEvent(
          ctx,
          workspace,
          {
            runId: task.runId ?? `board-${task._id}`,
            pullRequestNumber: task.prNumber,
            pullRequestUrl: task.prUrl,
            pullRequestTitle: task.title,
            branch: task.branch,
          },
          task.completedAt ?? task.updatedAt
        );

        created += 1;
      }
    }

    return { created };
  },
});

export const openCount = query({
  args: {},

  handler: async (ctx) => {
    const owned = await getOwnedWorkspace(ctx);
    if (!owned) return 0;

    const rows = await ctx.db
      .query("pullRequests")
      .withIndex("by_workspace_and_created_at", (q) =>
        q.eq("workspaceId", owned.workspace._id)
      )
      .order("desc")
      .take(100);

    return rows.filter((row) => row.status === "open").length;
  },
});