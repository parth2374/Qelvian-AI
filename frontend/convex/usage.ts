import { v } from "convex/values";
import { upsertPullRequestFromEvent } from "./pullRequests";
import {
  recordModelFailureOnBoardTask,
  recordStageOnBoardTask,
  syncBoardFromAgentEvent,
} from "./board";
import { internalMutation, internalQuery } from "./_generated/server";
import { STAGE_TO_AGENT, monthKey } from "./agentCatalog";
import { ensureCreditAccount } from "./agents";

// Friendly names for the activity timeline.
const STAGE_LABELS: Record<string, string> = {
  research: "research",
  development: "implementation",
  baseline_testing: "baseline tests",
  testing: "testing",
  final_verification: "final verification",
  review: "review",
};

// Costs are fractions of a cent, so keep a few decimals and avoid drift.
const round4 = (value: number) => Math.round(value * 10000) / 10000;

const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

const truncate = (text: string, max: number) => text.length > max ? `${text.slice(0, max - 1)}…` : text;

// Called by the Python backend (through http.ts) for every agent stage.
export const recordAgentEvent = internalMutation({
  args: {
    type: v.union(
      v.literal("stage_started"),
      v.literal("stage_completed"),
      v.literal("model_failed"),
      v.literal("run_finished"),
      v.literal("run_started"),
      v.literal("pull_request_opened"),
      v.literal("run_failed")
    ),
    backendWorkspaceId: v.string(),
    runId: v.string(),
    boardTaskId: v.optional(v.string()),
    stage: v.optional(v.string()),
    model: v.optional(v.string()),
    durationMs: v.optional(v.number()),
    inputTokens: v.optional(v.number()),
    outputTokens: v.optional(v.number()),
    costCents: v.optional(v.number()),
    occurredAt: v.optional(v.number()),
    task: v.optional(v.string()),
    branch: v.optional(v.string()),
    pullRequestNumber: v.optional(v.number()),
    pullRequestUrl: v.optional(v.string()),
    pullRequestTitle: v.optional(v.string()),
    filesChanged: v.optional(v.number()),
    baseBranch: v.optional(v.string()),
    additions: v.optional(v.number()),
    deletions: v.optional(v.number()),
    errorMessage: v.optional(v.string()),
    resultSummary: v.optional(v.string())
  },

  handler: async (ctx, args) => {
    const workspace = await ctx.db
      .query("workspaces")
      .withIndex("by_backend_workspace_id", (q) =>
        q.eq("backendWorkspaceId", args.backendWorkspaceId)
      )
      .unique();

    if (!workspace) {
      return { recorded: false, reason: "unknown workspace" };
    }

    const now = args.occurredAt ?? Date.now();

    await syncBoardFromAgentEvent(
      ctx,
      {
        type: args.type,
        runId: args.runId,
        boardTaskId: args.boardTaskId,
        workspaceId: workspace._id,
        stage: args.stage,
        branch: args.branch,
        pullRequestNumber: args.pullRequestNumber,
        pullRequestUrl: args.pullRequestUrl,
        errorMessage: args.errorMessage,
        resultSummary: args.resultSummary,
      },
      now
    );

    if (args.type === "model_failed") {
      if (args.stage) {
        await recordModelFailureOnBoardTask(
          ctx,
          {
            runId: args.runId,
            workspaceId: workspace._id,
            stage: args.stage,
            model: args.model,
            errorMessage: args.errorMessage,
          },
          now
        );
      }

      return { recorded: true };
    }

    if (args.type === "pull_request_opened") {
      await upsertPullRequestFromEvent(ctx, workspace, args, now);
    }

    const agents = await ctx.db
      .query("agents")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
      .collect();

    // The run ended (finished, failed, paused or stopped): nobody is working.
    if (args.type === "run_finished") {
      for (const agent of agents) {
        if (agent.status === "working") {
          await ctx.db.patch(agent._id, { status: "idle", currentStage: undefined, currentTask: undefined });
        }
      }

      return { recorded: true };
    }

    if (
      args.type === "run_started" ||
      args.type === "pull_request_opened" ||
      args.type === "run_failed"
    ) {
      // A failure belongs to whoever was working; the rest belong to the Developer.
      const owner =
        args.type === "run_failed"
          ? (agents.find((item) => item.status === "working") ??
            agents.find((item) => item.key === "developer"))
          : agents.find((item) => item.key === "developer");

      if (!owner) {
        return { recorded: false, reason: "unknown agent" };
      }

      const activityType =
        args.type === "run_failed" ? "build_failed" : args.type;

      // The backend sets "running" again after plan approval, so dedupe per run.
      const recent = await ctx.db
        .query("agentActivity")
        .withIndex("by_agent", (q) => q.eq("agentId", owner._id))
        .order("desc")
        .take(100);

      if (
        recent.some(
          (row) => row.runId === args.runId && row.type === activityType
        )
      ) {
        return { recorded: false, reason: "duplicate" };
      }

      const runUsage = await ctx.db
        .query("agentUsage")
        .withIndex("by_run", (q) => q.eq("runId", args.runId))
        .collect();

      const runCost = round4(
        runUsage.reduce((sum, row) => sum + row.costCents, 0)
      );

      let title: string;
      let description: string | undefined;

      if (args.type === "run_started") {
        const task = args.task?.trim();
        title = task ? `Started “${truncate(task, 80)}”` : "Started a new run";
      } else if (args.type === "pull_request_opened") {
        title =
          "Opened pull request" +
          (args.pullRequestNumber ? ` #${args.pullRequestNumber}` : "") +
          (args.pullRequestTitle
            ? ` ${truncate(args.pullRequestTitle, 60)}`
            : "");

        description =
          [
            args.branch ? `Branch ${args.branch}` : null,
            args.filesChanged
              ? `${args.filesChanged} file${args.filesChanged === 1 ? "" : "s"} changed`
              : null,
          ]
            .filter(Boolean)
            .join(" · ") || undefined;
      } else {
        title = args.branch ? `Run failed on ${args.branch}` : "Run failed";
        description = args.errorMessage
          ? truncate(args.errorMessage, 160)
          : undefined;
      }

      await ctx.db.insert("agentActivity", {
        workspaceId: workspace._id,
        agentId: owner._id,
        agentKey: owner.key,
        type: activityType,
        title,
        description,
        costCents:
          args.type !== "run_started" && runCost > 0 ? runCost : undefined,
        runId: args.runId,
        metadata: {
          branch: args.branch,
          pullRequestNumber: args.pullRequestNumber,
          pullRequestUrl: args.pullRequestUrl,
          filesChanged: args.filesChanged,
        },
        createdAt: now,
      });

      await ctx.db.patch(owner._id, { lastActiveAt: now });

      return { recorded: true };
    }

    const stage = args.stage;
    const agentKey = stage ? STAGE_TO_AGENT[stage] : undefined;
    const agent = agents.find((item) => item.key === agentKey);

    if (!stage || !agent) {
      return { recorded: false, reason: "unknown stage" };
    }

    if (args.type === "stage_started") {
      await ctx.db.patch(agent._id, { status: "working", lastActiveAt: now, currentStage: undefined, currentTask: args.task ? truncate(args.task, 140) : undefined, });

      return { recorded: true };
    }

    // ---- stage_completed ------------------------------------------------
    const runUsage = await ctx.db
      .query("agentUsage")
      .withIndex("by_run", (q) => q.eq("runId", args.runId))
      .collect();

    // Retries of the same event must not be counted twice.
    if (
      runUsage.some(
        (row) =>
          row.agentId === agent._id &&
          row.stage === stage &&
          row.completedAt === now
      )
    ) {
      return { recorded: false, reason: "duplicate" };
    }

    const cost = round4(Math.max(0, args.costCents ?? 0));
    const durationMs = Math.max(0, args.durationMs ?? 0);
    const month = monthKey(now);

    // A run counts once per agent, even if that agent has several stages.
    const isFirstStageOfRun = !runUsage.some((row) => row.agentId === agent._id);

    await ctx.db.insert("agentUsage", {
      workspaceId: workspace._id,
      agentId: agent._id,
      agentKey: agent.key,
      clerkId: workspace.clerkId,
      runId: args.runId,
      stage,
      model: args.model,
      status: "completed",
      startedAt: now - durationMs,
      completedAt: now,
      durationMs,
      inputTokens: args.inputTokens,
      outputTokens: args.outputTokens,
      costCents: cost,
      month,
      createdAt: now,
    });

    await recordStageOnBoardTask(
      ctx,
      {
        runId: args.runId,
        workspaceId: workspace._id,
        stage,
        agentKey: agent.key,
        model: args.model,
        durationMs,
        inputTokens: args.inputTokens,
        outputTokens: args.outputTokens,
        costCents: cost,
      },
      now
    );

    const spendRow = await ctx.db
      .query("agentMonthlySpend")
      .withIndex("by_agent_month", (q) =>
        q.eq("agentId", agent._id).eq("month", month)
      )
      .unique();

    if (spendRow) {
      await ctx.db.patch(spendRow._id, {
        spentCents: round4(spendRow.spentCents + cost),
        runCount: spendRow.runCount + (isFirstStageOfRun ? 1 : 0),
        updatedAt: now,
      });
    } else {
      await ctx.db.insert("agentMonthlySpend", {
        workspaceId: workspace._id,
        agentId: agent._id,
        month,
        spentCents: cost,
        runCount: 1,
        updatedAt: now,
      });
    }

    await ctx.db.patch(agent._id, {
      status: "idle",
      lastActiveAt: now,
      currentStage: undefined,
      currentTask: undefined,
    });

    // Deduct from the user's credits, never below zero.
    await ensureCreditAccount(ctx, workspace.clerkId);

    const account = await ctx.db
      .query("creditAccounts")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", workspace.clerkId))
      .unique();

    if (account && cost > 0) {
      const charged = Math.min(cost, account.balanceCents);
      const balanceAfter = round4(account.balanceCents - charged);

      await ctx.db.patch(account._id, {
        balanceCents: balanceAfter,
        totalSpentCents: round4(account.totalSpentCents + charged),
        updatedAt: now,
      });

      await ctx.db.insert("creditTransactions", {
        clerkId: workspace.clerkId,
        workspaceId: workspace._id,
        agentId: agent._id,
        type: "usage",
        amountCents: -charged,
        balanceAfterCents: balanceAfter,
        description: `${agent.name}: ${STAGE_LABELS[stage] ?? stage}`,
        createdAt: now,
      });
    }

    await ctx.db.insert("agentActivity", {
      workspaceId: workspace._id,
      agentId: agent._id,
      agentKey: agent.key,
      type: "stage_completed",
      title: `${agent.name} finished ${STAGE_LABELS[stage] ?? stage}`,
      description: args.model ? `Model: ${args.model.replace("gemini/", "")}` : undefined,
      costCents: cost,
      runId: args.runId,
      createdAt: now,
    });

    return { recorded: true };
  },
});

// Asked by the backend before it starts a run.
export const checkRunAllowed = internalQuery({
  args: {
    backendWorkspaceId: v.string(),
  },

  handler: async (ctx, args) => {
    const workspace = await ctx.db
      .query("workspaces")
      .withIndex("by_backend_workspace_id", (q) =>
        q.eq("backendWorkspaceId", args.backendWorkspaceId)
      )
      .unique();

    // Nothing to enforce for runs that are not tied to a workspace.
    if (!workspace) {
      return { allowed: true as boolean, reason: undefined as string | undefined };
    }

    const account = await ctx.db
      .query("creditAccounts")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", workspace.clerkId))
      .unique();

    if (account && account.balanceCents <= 0) {
      return {
        allowed: false,
        reason:
          "You have used all of your free credits, so new runs are paused.",
      };
    }

    const month = monthKey(Date.now());

    const agents = await ctx.db
      .query("agents")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
      .collect();

    const spendRows = await ctx.db
      .query("agentMonthlySpend")
      .withIndex("by_workspace_month", (q) =>
        q.eq("workspaceId", workspace._id).eq("month", month)
      )
      .collect();

    const spentByAgent = new Map(
      spendRows.map((row) => [row.agentId, row.spentCents])
    );

    // Only agents that are switched on take part in a run.
    for (const agent of agents) {
      if (!agent.isActive) continue;

      const spent = spentByAgent.get(agent._id) ?? 0;

      if (spent >= agent.monthlyBudgetCents) {
        return {
          allowed: false,
          reason:
            `${agent.name} has used its monthly budget ` +
            `(${money(spent)} of ${money(agent.monthlyBudgetCents)}). ` +
            "Raise it in AI Team or wait until next month.",
        };
      }
    }

    return { allowed: true, reason: undefined };
  },
});