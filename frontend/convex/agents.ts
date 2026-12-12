import { v } from "convex/values";

import type { Doc } from "./_generated/dataModel";
import { mutation, query, type MutationCtx } from "./_generated/server";
import {
  AGENT_KEYS,
  AGENTS,
  MAX_TURNS,
  MIN_TURNS,
  SKILLS,
  STARTER_CREDITS_CENTS,
  availableSkillKeys,
  monthKey,
  MAX_INSTRUCTIONS_LENGTH,
  previousMonths
} from "./agentCatalog";

// Gives a user their one-time free credits. Does nothing if they have an account.
export async function ensureCreditAccount(
  ctx: MutationCtx,
  clerkId: string
) {
  const existing = await ctx.db
    .query("creditAccounts")
    .withIndex("by_clerk_id", (q) => q.eq("clerkId", clerkId))
    .unique();

  if (existing) {
    return existing._id;
  }

  const now = Date.now();

  const accountId = await ctx.db.insert("creditAccounts", {
    clerkId,
    balanceCents: STARTER_CREDITS_CENTS,
    totalGrantedCents: STARTER_CREDITS_CENTS,
    totalSpentCents: 0,
    createdAt: now,
    updatedAt: now,
  });

  await ctx.db.insert("creditTransactions", {
    clerkId,
    type: "grant",
    amountCents: STARTER_CREDITS_CENTS,
    balanceAfterCents: STARTER_CREDITS_CENTS,
    description: "Welcome credits",
    createdAt: now,
  });

  return accountId;
}

// Creates any missing agents for a workspace. Safe to call many times.
export async function ensureAgentsForWorkspace(
  ctx: MutationCtx,
  workspace: Doc<"workspaces">
) {
  await ensureCreditAccount(ctx, workspace.clerkId);

  const existing = await ctx.db
    .query("agents")
    .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
    .collect();

  const existingKeys = new Set(existing.map((agent) => agent.key));
  const now = Date.now();

  for (const definition of AGENTS) {
    if (existingKeys.has(definition.key)) {
      continue;
    }

    const agentId = await ctx.db.insert("agents", {
      workspaceId: workspace._id,
      clerkId: workspace.clerkId,

      key: definition.key,
      name: definition.name,
      description: definition.description,

      skills: definition.defaultSkills,

      monthlyBudgetCents: definition.defaultBudgetCents,
      maxTurns: definition.defaultMaxTurns,

      isActive: true,
      status: "idle",

      createdAt: now,
      updatedAt: now,
    });

    await ctx.db.insert("agentActivity", {
      workspaceId: workspace._id,
      agentId,
      agentKey: definition.key,
      type: "agent_joined",
      title: `${definition.name} joined the team`,
      description: "Configured with the default instructions, skills and budget.",
      createdAt: now,
    });
  }
}

export const ensureWorkspaceAgents = mutation({
  args: {
    workspaceId: v.id("workspaces"),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Unauthorized");
    }

    const workspace = await ctx.db.get(args.workspaceId);

    if (!workspace || workspace.clerkId !== identity.subject) {
      throw new Error("Workspace not found.");
    }

    await ensureAgentsForWorkspace(ctx, workspace);
  },
});

// Saves a user's custom instructions. Empty text resets the agent
// to the default prompt that lives in the backend.
export const updateAgentInstructions = mutation({
  args: {
    agentId: v.id("agents"),
    instructions: v.optional(v.string()),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Unauthorized");
    }

    const agent = await ctx.db.get(args.agentId);

    if (!agent || agent.clerkId !== identity.subject) {
      throw new Error("Agent not found.");
    }

    const text = args.instructions?.trim();

    if (text && text.length > MAX_INSTRUCTIONS_LENGTH) {
      throw new Error(
        `Instructions can be at most ${MAX_INSTRUCTIONS_LENGTH} characters.`
      );
    }

    const now = Date.now();

    await ctx.db.patch(agent._id, {
      instructions: text ? text : undefined,
      updatedAt: now,
    });

    await ctx.db.insert("agentActivity", {
      workspaceId: agent.workspaceId,
      agentId: agent._id,
      agentKey: agent.key,
      type: "config_updated",
      title: text
        ? `${agent.name} instructions updated`
        : `${agent.name} instructions reset to default`,
      createdAt: now,
    });
  },
});

// The settings sent to the backend with every run, looked up by the
// backend workspace id that the IDE already uses.
export const getRunConfig = query({
  args: {
    backendWorkspaceId: v.string(),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      return null;
    }

    const workspace = await ctx.db
      .query("workspaces")
      .withIndex("by_backend_workspace_id", (q) =>
        q.eq("backendWorkspaceId", args.backendWorkspaceId)
      )
      .unique();

    if (!workspace || workspace.clerkId !== identity.subject) {
      return null;
    }

    const agents = await ctx.db
      .query("agents")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
      .collect();

    const config: Record<
      string,
      {
        instructions?: string;
        maxTurns: number;
        skillPrompts: string[];
        isActive: boolean;
      }
    > = {};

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
  },
});

// Everything the AI Team page needs, for the user's active workspace.
export const getTeamOverview = query({
  args: {},

  handler: async (ctx) => {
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

    const repository = await ctx.db.get(workspace.repositoryId);
    const month = monthKey(Date.now());

    const agents = await ctx.db
      .query("agents")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
      .collect();

    const monthlySpend = await ctx.db
      .query("agentMonthlySpend")
      .withIndex("by_workspace_month", (q) =>
        q.eq("workspaceId", workspace._id).eq("month", month)
      )
      .collect();

    const spendByAgent = new Map(
      monthlySpend.map((row) => [row.agentId, row])
    );

    // Show agents in the order the backend pipeline runs them.
        const sortedAgents = [...agents].sort(
      (a, b) => AGENT_KEYS.indexOf(a.key) - AGENT_KEYS.indexOf(b.key)
    );

    const items = await Promise.all(
      sortedAgents.map(async (agent) => {
        const spend = spendByAgent.get(agent._id);

        // Latest real activity (settings changes don't count).
        const lastActivity = await ctx.db
          .query("agentActivity")
          .withIndex("by_agent", (q) => q.eq("agentId", agent._id))
          .order("desc")
          .filter((q) => q.neq(q.field("type"), "config_updated"))
          .first();

        return {
          _id: agent._id,
          key: agent.key,
          name: agent.name,
          description: agent.description,
          instructions: agent.instructions ?? null,
          skills: agent.skills,
          isActive: agent.isActive,
          status: agent.status,
          lastActiveAt: agent.lastActiveAt ?? null,
          monthlyBudgetCents: agent.monthlyBudgetCents,
          maxTurns: agent.maxTurns,
          spentCents: spend?.spentCents ?? 0,
          runCount: spend?.runCount ?? 0,
          currentStage: agent.currentStage ?? null,
          currentTask: agent.currentTask ?? null,
          lastActivity: lastActivity
            ? { title: lastActivity.title, createdAt: lastActivity.createdAt }
            : null,
        };
      })
    );

    const credits = await ctx.db
      .query("creditAccounts")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();

    return {
      workspace: {
        _id: workspace._id,
        name: workspace.name,
        repositoryFullName: repository?.fullName ?? null,
      },
      month,
      agents: items,
      totals: {
        activeCount: items.filter((agent) => agent.isActive).length,
        totalCount: items.length,
        workingCount: items.filter((agent) => agent.status === "working")
          .length,
        spentCents: items.reduce((sum, agent) => sum + agent.spentCents, 0),
        budgetCents: items.reduce(
          (sum, agent) => sum + agent.monthlyBudgetCents,
          0
        ),
      },
      credits: credits
        ? {
            balanceCents: credits.balanceCents,
            totalGrantedCents: credits.totalGrantedCents,
          }
        : null,
    };
  },
});

// Saves everything from the Configure modal in one go.
export const updateAgentConfig = mutation({
  args: {
    agentId: v.id("agents"),
    description: v.string(),
    // Missing = use the default prompt that lives in the backend.
    instructions: v.optional(v.string()),
    skills: v.array(v.string()),
    monthlyBudgetCents: v.number(),
    maxTurns: v.number(),
    isActive: v.boolean(),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Unauthorized");
    }

    const agent = await ctx.db.get(args.agentId);

    if (!agent || agent.clerkId !== identity.subject) {
      throw new Error("Agent not found.");
    }

    const description = args.description.trim();

    if (!description || description.length > 500) {
      throw new Error("Description must be 1 to 500 characters.");
    }

    const instructions = args.instructions?.trim() || undefined;

    if (instructions && instructions.length > MAX_INSTRUCTIONS_LENGTH) {
      throw new Error(
        `Instructions can be at most ${MAX_INSTRUCTIONS_LENGTH} characters.`
      );
    }

    const allowedSkills = new Set(availableSkillKeys(agent.key));
    const skills = [...new Set(args.skills)];

    if (skills.some((skillKey) => !allowedSkills.has(skillKey))) {
      throw new Error("This agent cannot use one of the selected skills.");
    }

    if (
      !Number.isInteger(args.monthlyBudgetCents) ||
      args.monthlyBudgetCents < 0 ||
      args.monthlyBudgetCents > 1_000_000
    ) {
      throw new Error("Budget must be between $0 and $10,000.");
    }

    if (
      !Number.isInteger(args.maxTurns) ||
      args.maxTurns < MIN_TURNS ||
      args.maxTurns > MAX_TURNS
    ) {
      throw new Error(
        `Max turns must be a whole number from ${MIN_TURNS} to ${MAX_TURNS}.`
      );
    }

    const changed: string[] = [];

    if (description !== agent.description) changed.push("description");
    if (instructions !== agent.instructions) changed.push("instructions");
    if ([...skills].sort().join() !== [...agent.skills].sort().join()) {
      changed.push("skills");
    }
    if (args.monthlyBudgetCents !== agent.monthlyBudgetCents) {
      changed.push("budget");
    }
    if (args.maxTurns !== agent.maxTurns) changed.push("max turns");
    if (args.isActive !== agent.isActive) {
      changed.push(args.isActive ? "turned on" : "turned off");
    }

    if (changed.length === 0) {
      return;
    }

    const now = Date.now();

    await ctx.db.patch(agent._id, {
      description,
      instructions,
      skills,
      monthlyBudgetCents: args.monthlyBudgetCents,
      maxTurns: args.maxTurns,
      isActive: args.isActive,
      updatedAt: now,
    });

    await ctx.db.insert("agentActivity", {
      workspaceId: agent.workspaceId,
      agentId: agent._id,
      agentKey: agent.key,
      type: "config_updated",
      title: `${agent.name} configuration updated`,
      description: `Changed: ${changed.join(", ")}.`,
      createdAt: now,
    });
  },
});

// Activity timeline for one agent (newest first). Stats on the drawer
// come from getTeamOverview, so this only returns the timeline.
export const getAgentActivity = query({
  args: {
    agentId: v.id("agents"),
    limit: v.optional(v.number()),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) return null;

    const agent = await ctx.db.get(args.agentId);

    if (!agent || agent.clerkId !== identity.subject) return null;

    const limit = Math.min(Math.max(Math.floor(args.limit ?? 25), 1), 100);

    const rows = await ctx.db
      .query("agentActivity")
      .withIndex("by_agent", (q) => q.eq("agentId", agent._id))
      .order("desc")
      .take(limit + 1);

    return {
      hasMore: rows.length > limit,
      items: rows.slice(0, limit).map((row) => ({
        _id: row._id,
        type: row.type,
        title: row.title,
        description: row.description ?? null,
        costCents: row.costCents ?? null,
        pullRequestUrl: row.metadata?.pullRequestUrl ?? null,
        createdAt: row.createdAt,
      })),
    };
  },
});

// Data for the Monthly spending card: this month per agent + last 6 months.
export const getSpendingSummary = query({
  args: {},

  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) return null;

    const user = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();

    if (!user?.activeWorkspaceId) return null;

    const workspace = await ctx.db.get(user.activeWorkspaceId);

    if (!workspace || workspace.clerkId !== identity.subject) return null;

    const month = monthKey(Date.now());

    const agents = await ctx.db
      .query("agents")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
      .collect();

    const rows = await ctx.db
      .query("agentMonthlySpend")
      .withIndex("by_workspace_month", (q) =>
        q.eq("workspaceId", workspace._id)
      )
      .collect();

    const totalByMonth = new Map<string, number>();

    for (const row of rows) {
      totalByMonth.set(
        row.month,
        (totalByMonth.get(row.month) ?? 0) + row.spentCents
      );
    }

    const breakdown = [...agents]
      .sort((a, b) => AGENT_KEYS.indexOf(a.key) - AGENT_KEYS.indexOf(b.key))
      .map((agent) => ({
        key: agent.key,
        name: agent.name,
        budgetCents: agent.monthlyBudgetCents,
        spentCents:
          rows.find((row) => row.agentId === agent._id && row.month === month)
            ?.spentCents ?? 0,
      }));

    return {
      month,
      spentCents: breakdown.reduce((sum, item) => sum + item.spentCents, 0),
      budgetCents: breakdown.reduce((sum, item) => sum + item.budgetCents, 0),
      breakdown,
      history: previousMonths(month, 6).map((m) => ({
        month: m,
        spentCents: totalByMonth.get(m) ?? 0,
      })),
    };
  },
});

// Activity feed for the whole active workspace (newest first).
export const getWorkspaceActivity = query({
  args: {
    limit: v.optional(v.number()),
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

    const limit = Math.min(Math.max(Math.floor(args.limit ?? 30), 1), 100);

    const rows = await ctx.db
      .query("agentActivity")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
      .order("desc")
      .take(limit + 1);

    const agents = await ctx.db
      .query("agents")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
      .collect();

    const nameById = new Map(agents.map((agent) => [agent._id, agent.name]));

    return {
      workspaceName: workspace.name,
      hasMore: rows.length > limit,
      items: rows.slice(0, limit).map((row) => ({
        _id: row._id,
        type: row.type,
        agentKey: row.agentKey,
        agentName:
          nameById.get(row.agentId) ??
          row.agentKey.charAt(0).toUpperCase() + row.agentKey.slice(1),
        title: row.title,
        description: row.description ?? null,
        costCents: row.costCents ?? null,
        pullRequestUrl: row.metadata?.pullRequestUrl ?? null,
        createdAt: row.createdAt,
      })),
    };
  },
});