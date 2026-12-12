import { v } from "convex/values";

import { query } from "./_generated/server";
import { AGENT_KEYS, monthKey, type AgentKey } from "./agentCatalog";
import {
  BOARD_COLUMNS,
  BUSY_STATES,
  type BoardColumn,
} from "./boardCatalog";

const DAY_MS = 86_400_000;
const WEEK_DAYS = 7;

// Everything the /dashboard overview page needs, in ONE live query.
//
// `tzOffsetMinutes` is `new Date().getTimezoneOffset()` from the browser. It
// is only used to cut the "last 7 days" chart at the user's local midnight,
// and it never changes while the page is open, so the query stays cached.
export const getOverview = query({
  args: {
    tzOffsetMinutes: v.optional(v.number()),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) return null;

    const user = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();

    if (!user?.activeWorkspaceId) return null;

    const workspace = await ctx.db.get(user.activeWorkspaceId);

    if (!workspace || workspace.clerkId !== identity.subject) return null;

    const now = Date.now();
    const offsetMs = (args.tzOffsetMinutes ?? 0) * 60_000;

    // Local calendar-day helpers (local time = UTC - offset).
    const dayIndex = (timestamp: number) =>
      Math.floor((timestamp - offsetMs) / DAY_MS);
    const dayStart = (index: number) => index * DAY_MS + offsetMs;

    const todayIndex = dayIndex(now);
    const weekAgo = now - WEEK_DAYS * DAY_MS;

    const todayKey = new Date(dayStart(todayIndex) - offsetMs)
      .toISOString()
      .slice(0, 10);

    // ---- raw data ---------------------------------------------------
    const repository = await ctx.db.get(workspace.repositoryId);

    const tasks = await ctx.db
      .query("boardTasks")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
      .take(500);

    const pullRequests = await ctx.db
      .query("pullRequests")
      .withIndex("by_workspace_and_created_at", (q) =>
        q.eq("workspaceId", workspace._id)
      )
      .order("desc")
      .take(100);

    const agents = await ctx.db
      .query("agents")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
      .collect();

    const usageRows = await ctx.db
      .query("agentUsage")
      .withIndex("by_workspace_month", (q) =>
        q.eq("workspaceId", workspace._id).eq("month", monthKey(now))
      )
      .take(1000);

    // Same "work on this next" order the Board uses.
    const sorted = [...tasks].sort(
      (a, b) =>
        a.priorityRank - b.priorityRank ||
        (a.dueDate ?? "9999-12-31").localeCompare(b.dueDate ?? "9999-12-31") ||
        a.createdAt - b.createdAt
    );

    const openTasks = sorted.filter((task) => task.column !== "done");
    const isBusy = (task: (typeof tasks)[number]) =>
      BUSY_STATES.includes(task.agentState);

    // ---- headline numbers -------------------------------------------
    const busyTasks = openTasks.filter(isBusy);
    const openPrs = pullRequests.filter((pr) => pr.status === "open");

    const stats = {
      openTasks: openTasks.length,
      createdThisWeek: tasks.filter((task) => task.createdAt >= weekAgo)
        .length,
      inProgress: busyTasks.length,
      queued: openTasks.filter((task) => task.agentState === "queued").length,
      workingAgents: agents.filter(
        (agent) => agent.isActive && agent.status === "working"
      ).length,
      totalAgents: agents.length,
      prsOpen: openPrs.length,
      prsMergedThisWeek: pullRequests.filter(
        (pr) => pr.status === "merged" && (pr.mergedAt ?? 0) >= weekAgo
      ).length,
      completedThisWeek: tasks.filter(
        (task) => task.completedAt !== undefined && task.completedAt >= weekAgo
      ).length,
      doneTotal: tasks.filter((task) => task.column === "done").length,
      totalTasks: tasks.length,
    };

    // ---- board distribution -----------------------------------------
    const pipeline = Object.fromEntries(
      BOARD_COLUMNS.map((column) => [
        column,
        tasks.filter((task) => task.column === column).length,
      ])
    ) as Record<BoardColumn, number>;

    // ---- last 7 days (oldest first) ---------------------------------
    const weekly = Array.from({ length: WEEK_DAYS }, (_, i) => {
      const index = todayIndex - (WEEK_DAYS - 1 - i);

      return {
        dayStart: dayStart(index),
        created: tasks.filter((task) => dayIndex(task.createdAt) === index)
          .length,
        completed: tasks.filter(
          (task) =>
            task.completedAt !== undefined &&
            dayIndex(task.completedAt) === index
        ).length,
        prsOpened: pullRequests.filter((pr) => dayIndex(pr.createdAt) === index)
          .length,
      };
    });

    // ---- lists ------------------------------------------------------
    const slim = (task: (typeof tasks)[number]) => ({
      _id: task._id,
      key: task.key,
      title: task.title,
      type: task.type,
      priority: task.priority,
      column: task.column,
      dueDate: task.dueDate ?? null,
      estimate: task.estimate ?? null,
      agentState: task.agentState,
      activeAgent: task.activeAgent ?? null,
      currentStage: task.currentStage ?? null,
      errorMessage: task.errorMessage ?? null,
    });

    const upcoming = openTasks.slice(0, 6).map(slim);

    const inFlight = busyTasks.slice(0, 4).map(slim);

    // Things a human should look at.
    type AttentionReason = "failed" | "plan" | "review" | "overdue";

    const reasonFor = (
      task: (typeof tasks)[number]
    ): AttentionReason | null => {
      if (task.agentState === "failed") return "failed";
      if (task.agentState === "awaiting_plan") return "plan";
      if (task.agentState === "awaiting_review") return "review";
      if (task.dueDate && task.dueDate < todayKey) return "overdue";
      return null;
    };

    const attention = openTasks
      .map((task) => ({ task, reason: reasonFor(task) }))
      .filter(
        (item): item is { task: (typeof tasks)[number]; reason: AttentionReason } =>
          item.reason !== null
      )
      .slice(0, 5)
      .map(({ reason, task }) => ({ reason, ...slim(task) }));

    const recentPullRequests = pullRequests.slice(0, 4).map((pr) => ({
      _id: pr._id,
      number: pr.number,
      title: pr.title,
      url: pr.url,
      status: pr.status,
      branch: pr.branch ?? null,
      additions: pr.additions,
      deletions: pr.deletions,
      filesChanged: pr.filesChanged,
      openedBy: pr.openedBy as AgentKey,
      createdAt: pr.createdAt,
    }));

    // ---- per-agent performance (this month) --------------------------
    const agentPerformance = AGENT_KEYS.map((key) => {
      const rows = usageRows.filter((row) => row.agentKey === key);
      const failed = rows.filter((row) => row.status === "failed").length;
      const totalDuration = rows.reduce((sum, row) => sum + row.durationMs, 0);

      return {
        key,
        name:
          agents.find((agent) => agent.key === key)?.name ??
          key.charAt(0).toUpperCase() + key.slice(1),
        runs: rows.length,
        failed,
        successRate:
          rows.length > 0
            ? Math.round(((rows.length - failed) / rows.length) * 100)
            : null,
        avgDurationMs: rows.length > 0 ? totalDuration / rows.length : 0,
        costCents: rows.reduce((sum, row) => sum + row.costCents, 0),
      };
    });

    return {
      workspace: {
        _id: workspace._id,
        name: workspace.name,
        status: workspace.status,
        repositoryFullName: repository?.fullName ?? null,
        repositoryUrl: repository?.htmlUrl ?? null,
      },
      stats,
      pipeline,
      weekly,
      upcoming,
      inFlight,
      attention,
      recentPullRequests,
      agentPerformance,
    };
  },
});