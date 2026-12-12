import { v } from "convex/values";

import { query, type QueryCtx } from "./_generated/server";
import { monthKey } from "./agentCatalog";
import { BUSY_STATES } from "./boardCatalog";

// Finds the signed-in user's active workspace (or null).
async function getOwnedWorkspace(ctx: QueryCtx) {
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

// Everything the dashboard header shows, in ONE live query:
// AI team status, current run, attention count, repo, spend and credits.
export const getSummary = query({
  args: {},

  handler: async (ctx) => {
    const owned = await getOwnedWorkspace(ctx);

    if (!owned) return null;

    const { identity, workspace } = owned;
    const month = monthKey(Date.now());

    const repository = await ctx.db.get(workspace.repositoryId);

    // ---- board tasks ------------------------------------------------
    const tasks = await ctx.db
      .query("boardTasks")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
      .take(500);

    const busyTasks = tasks.filter((task) =>
      BUSY_STATES.includes(task.agentState)
    );

    // Prefer a task that is actively running over one that is waiting.
    const currentTask =
      busyTasks.find(
        (task) =>
          task.agentState === "running" || task.agentState === "starting"
      ) ??
      busyTasks[0] ??
      null;

    const queuedCount = tasks.filter(
      (task) => task.agentState === "queued"
    ).length;

    // Tasks that are waiting for the human.
    const needsAttentionCount = tasks.filter(
      (task) =>
        task.agentState === "awaiting_plan" ||
        task.agentState === "awaiting_review"
    ).length;

    const failedCount = tasks.filter(
      (task) => task.agentState === "failed"
    ).length;

    // ---- agents -----------------------------------------------------
    const agents = await ctx.db
      .query("agents")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
      .collect();

    const activeAgents = agents.filter((agent) => agent.isActive);
    const workingAgents = activeAgents.filter(
      (agent) => agent.status === "working"
    );

    // ---- pull requests ----------------------------------------------
    const pullRequests = await ctx.db
      .query("pullRequests")
      .withIndex("by_workspace_and_created_at", (q) =>
        q.eq("workspaceId", workspace._id)
      )
      .order("desc")
      .take(100);

    const openPullRequests = pullRequests.filter(
      (pr) => pr.status === "open"
    ).length;

    // ---- spend + credits -------------------------------------------
    const spendRows = await ctx.db
      .query("agentMonthlySpend")
      .withIndex("by_workspace_month", (q) =>
        q.eq("workspaceId", workspace._id).eq("month", month)
      )
      .collect();

    const spentCents = spendRows.reduce((sum, row) => sum + row.spentCents, 0);

    const budgetCents = activeAgents.reduce(
      (sum, agent) => sum + agent.monthlyBudgetCents,
      0
    );

    const credits = await ctx.db
      .query("creditAccounts")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();

    return {
      workspace: {
        _id: workspace._id,
        name: workspace.name,
        status: workspace.status,
        backendWorkspaceId: workspace.backendWorkspaceId ?? null,
      },

      repository: repository
        ? {
            fullName: repository.fullName,
            htmlUrl: repository.htmlUrl,
            defaultBranch: repository.defaultBranch,
            isPrivate: repository.isPrivate,
          }
        : null,

      team: {
        activeCount: activeAgents.length,
        workingCount: workingAgents.length,
        workingNames: workingAgents.map((agent) => agent.name),
      },

      currentTask: currentTask
        ? {
            key: currentTask.key,
            title: currentTask.title,
            agentState: currentTask.agentState,
            activeAgent: currentTask.activeAgent ?? null,
            currentStage: currentTask.currentStage ?? null,
          }
        : null,

      queuedCount,
      busyCount: busyTasks.length,
      needsAttentionCount,
      failedCount,
      openPullRequests,

      spend: {
        month,
        spentCents,
        budgetCents,
      },

      balanceCents: credits?.balanceCents ?? null,
    };
  },
});

// Server-side search used by the header's command palette (Ctrl/Cmd + K).
// Matches board tasks (by key or title) and pull requests (by #number,
// title or linked task key).
export const search = query({
  args: {
    term: v.string(),
  },

  handler: async (ctx, args) => {
    const owned = await getOwnedWorkspace(ctx);
    const term = args.term.trim().toLowerCase().slice(0, 80);

    if (!owned || term.length === 0) {
      return { tasks: [], pullRequests: [] };
    }

    const { workspace } = owned;

    const tasks = await ctx.db
      .query("boardTasks")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
      .take(500);

    const matchedTasks = tasks
      .filter(
        (task) =>
          task.key.toLowerCase().includes(term) ||
          task.title.toLowerCase().includes(term)
      )
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 6)
      .map((task) => ({
        _id: task._id,
        key: task.key,
        title: task.title,
        column: task.column,
        agentState: task.agentState,
        priority: task.priority,
      }));

    const pullRequests = await ctx.db
      .query("pullRequests")
      .withIndex("by_workspace_and_created_at", (q) =>
        q.eq("workspaceId", workspace._id)
      )
      .order("desc")
      .take(100);

    const numberTerm = term.replace(/^#/, "");

    const matchedPullRequests = pullRequests
      .filter(
        (pr) =>
          pr.title.toLowerCase().includes(term) ||
          String(pr.number) === numberTerm ||
          (pr.taskKey ?? "").toLowerCase().includes(term)
      )
      .slice(0, 4)
      .map((pr) => ({
        _id: pr._id,
        number: pr.number,
        title: pr.title,
        url: pr.url,
        status: pr.status,
      }));

    return { tasks: matchedTasks, pullRequests: matchedPullRequests };
  },
});