import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import {
  agentStateValidator,
  columnValidator,
  priorityValidator,
  startStageValidator,
  taskEventTypeValidator,
  taskTypeValidator,
} from "./boardCatalog";
import { agentWindowValidator } from "./ideCatalog";

const agentKeyValidator = v.union(
  v.literal("researcher"),
  v.literal("developer"),
  v.literal("tester"),
  v.literal("reviewer")
);

export default defineSchema({
  users: defineTable({
    clerkId: v.string(),

    email: v.optional(v.string()),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    username: v.optional(v.string()),
    imageUrl: v.optional(v.string()),

    onboardingCompleted: v.optional(v.boolean()),
    activeWorkspaceId: v.optional(v.id("workspaces")),

    createdAt: v.number(),
    updatedAt: v.number(),
    selectedRepositoryId: v.optional(
      v.id("repositories")
    ),
  }).index("by_clerk_id", ["clerkId"]),

  githubConnections: defineTable({
    clerkId: v.string(),

    installationId: v.string(),

    accountLogin: v.string(),
    accountType: v.string(),
    accountAvatarUrl: v.optional(v.string()),
    githubUserId: v.optional(v.number()),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_installation_id", ["installationId"]),

  repositories: defineTable({
    clerkId: v.string(),
    githubConnectionId: v.id("githubConnections"),

    githubId: v.number(),
    nodeId: v.string(),

    name: v.string(),
    fullName: v.string(),

    description: v.optional(v.string()),
    htmlUrl: v.string(),
    cloneUrl: v.string(),

    defaultBranch: v.string(),
    isPrivate: v.boolean(),

    language: v.optional(v.string()),
    stars: v.number(),

    ownerLogin: v.string(),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_clerk_github_id", ["clerkId", "githubId"]),

  workspaces: defineTable({
    clerkId: v.string(),

    name: v.string(),
    slug: v.string(),

    icon: v.string(),
    logoStorageId: v.optional(v.id("_storage")),

    githubConnectionId: v.id("githubConnections"),
    repositoryId: v.id("repositories"),

    status: v.union(
      v.literal("creating"),
      v.literal("cloning"),
      v.literal("ready"),
      v.literal("failed")
    ),

    backendWorkspaceId: v.optional(v.string()),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_clerk_id", ["clerkId"])
    .index("by_slug", ["slug"])
    .index("by_backend_workspace_id", ["backendWorkspaceId"]),

  agents: defineTable({
    workspaceId: v.id("workspaces"),
    clerkId: v.string(),

    key: agentKeyValidator,
    name: v.string(),

    description: v.string(),

    // undefined = use the default prompt that lives in the backend.
    instructions: v.optional(v.string()),

    skills: v.array(v.string()),

    monthlyBudgetCents: v.number(),
    maxTurns: v.number(),

    isActive: v.boolean(),
    status: v.union(v.literal("idle"), v.literal("working")),
    lastActiveAt: v.optional(v.number()),
    currentStage: v.optional(v.string()),
    currentTask: v.optional(v.string()),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_workspace", ["workspaceId"])
    .index("by_workspace_key", ["workspaceId", "key"])
    .index("by_clerk_id", ["clerkId"]),

  agentMonthlySpend: defineTable({
    workspaceId: v.id("workspaces"),
    agentId: v.id("agents"),

    // "YYYY-MM"
    month: v.string(),

    spentCents: v.number(),
    runCount: v.number(),

    updatedAt: v.number(),
  })
    .index("by_workspace_month", ["workspaceId", "month"])
    .index("by_agent_month", ["agentId", "month"]),

  agentUsage: defineTable({
    workspaceId: v.id("workspaces"),
    agentId: v.id("agents"),
    agentKey: agentKeyValidator,
    clerkId: v.string(),

    // Backend job/run id this stage belonged to.
    runId: v.string(),
    stage: v.string(),
    model: v.optional(v.string()),

    status: v.union(v.literal("completed"), v.literal("failed")),

    startedAt: v.number(),
    completedAt: v.number(),
    durationMs: v.number(),

    // The backend does not report these yet; reserved for later.
    inputTokens: v.optional(v.number()),
    outputTokens: v.optional(v.number()),

    costCents: v.number(),

    // "YYYY-MM"
    month: v.string(),

    createdAt: v.number(),
  })
    .index("by_agent", ["agentId"])
    .index("by_workspace_month", ["workspaceId", "month"])
    .index("by_run", ["runId"]),

  agentActivity: defineTable({
    workspaceId: v.id("workspaces"),
    agentId: v.id("agents"),
    agentKey: agentKeyValidator,

    type: v.union(
      v.literal("agent_joined"),
      v.literal("run_started"),
      v.literal("stage_completed"),
      v.literal("stage_failed"),
      v.literal("pull_request_opened"),
      v.literal("build_failed"),
      v.literal("config_updated")
    ),

    title: v.string(),
    description: v.optional(v.string()),

    costCents: v.optional(v.number()),
    runId: v.optional(v.string()),

    metadata: v.optional(
      v.object({
        branch: v.optional(v.string()),
        pullRequestNumber: v.optional(v.number()),
        pullRequestUrl: v.optional(v.string()),
        filesChanged: v.optional(v.number()),
        additions: v.optional(v.number()),
        deletions: v.optional(v.number()),
      })
    ),

    createdAt: v.number(),
  })
    .index("by_agent", ["agentId"])
    .index("by_workspace", ["workspaceId"]),

  creditAccounts: defineTable({
    clerkId: v.string(),

    balanceCents: v.number(),
    totalGrantedCents: v.number(),
    totalSpentCents: v.number(),

    createdAt: v.number(),
    updatedAt: v.number(),
  }).index("by_clerk_id", ["clerkId"]),

  creditTransactions: defineTable({
    clerkId: v.string(),
    workspaceId: v.optional(v.id("workspaces")),
    agentId: v.optional(v.id("agents")),

    type: v.union(
      v.literal("grant"),
      v.literal("usage"),
      v.literal("adjustment")
    ),

    // Positive for grants, negative for usage.
    amountCents: v.number(),
    balanceAfterCents: v.number(),

    description: v.string(),

    createdAt: v.number(),
  }).index("by_clerk_id", ["clerkId"]),

    // ---------------------------------------------------------------
  // Board
  // ---------------------------------------------------------------

  boardTasks: defineTable({
    workspaceId: v.id("workspaces"),
    clerkId: v.string(),

    // Per-workspace sequence: number 1 -> key "WOR-1".
    number: v.number(),
    key: v.string(),

    type: taskTypeValidator,
    title: v.string(),
    description: v.optional(v.string()),

    priority: priorityValidator,
    // 0 = urgent ... 3 = low. Stored so the queue can be ordered.
    priorityRank: v.number(),

    column: columnValidator,

    // "YYYY-MM-DD"
    dueDate: v.optional(v.string()),
    // Story points.
    estimate: v.optional(v.number()),

    // ---- agent work -------------------------------------------------
    agentState: agentStateValidator,
    // Which agent is doing the work right now.
    activeAgent: v.optional(
      v.union(
        v.literal("researcher"),
        v.literal("developer"),
        v.literal("tester"),
        v.literal("reviewer")
      )
    ),
    currentStage: v.optional(v.string()),
    startStage: v.optional(startStageValidator),
    // Run this card before the other queued ones ("stop and run this").
    runFirst: v.optional(v.boolean()),
    // Backend job id.
    runId: v.optional(v.string()),

    branch: v.optional(v.string()),
    prUrl: v.optional(v.string()),
    prNumber: v.optional(v.number()),
    errorMessage: v.optional(v.string()),
    // How many times the board re-queued this card by itself after a
    // failure. Reset to 0 whenever a person runs the card.
    autoRetries: v.optional(v.number()),

    costCents: v.optional(v.number()),
    inputTokens: v.optional(v.number()),
    outputTokens: v.optional(v.number()),
    // Short text shown on the finished card.
    resultSummary: v.optional(v.string()),

    startedAt: v.optional(v.number()),
    completedAt: v.optional(v.number()),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_workspace", ["workspaceId"])
    .index("by_workspace_and_state", ["workspaceId", "agentState"])
    .index("by_run_id", ["runId"])
    .index("by_agent_state", ["agentState"]),

  // History shown on the card detail dialog.
  boardTaskEvents: defineTable({
    taskId: v.id("boardTasks"),
    workspaceId: v.id("workspaces"),

    type: taskEventTypeValidator,
    message: v.string(),

    fromColumn: v.optional(columnValidator),
    toColumn: v.optional(columnValidator),
    agentKey: v.optional(
      v.union(
        v.literal("researcher"),
        v.literal("developer"),
        v.literal("tester"),
        v.literal("reviewer")
      )
    ),

    model: v.optional(v.string()),
    durationMs: v.optional(v.number()),
    inputTokens: v.optional(v.number()),
    outputTokens: v.optional(v.number()),
    costCents: v.optional(v.number()),
    detail: v.optional(v.string()),
    createdAt: v.number(),
  })
    .index("by_task", ["taskId"])
    .index("by_workspace", ["workspaceId"]),

  // Hands out WOR-1, WOR-2, ... per workspace.
  boardCounters: defineTable({
    workspaceId: v.id("workspaces"),
    prefix: v.string(),
    lastNumber: v.number(),
    updatedAt: v.number(),
  }).index("by_workspace", ["workspaceId"]),

  // ---------------------------------------------------------------
  // IDE (per user, per workspace)
  // ---------------------------------------------------------------

  ideStates: defineTable({
    workspaceId: v.id("workspaces"),
    clerkId: v.string(),

    openTabs: v.array(v.string()),
    activeTab: v.optional(v.string()),
    recentFiles: v.array(v.string()),
    expandedFolders: v.array(v.string()),

    sidebarView: v.string(),
    sidebarOpen: v.boolean(),
    bottomOpen: v.boolean(),
    bottomTab: v.string(),
    agentOpen: v.boolean(),
    agentWindow: v.optional(agentWindowValidator),
    agentExpanded: v.optional(v.boolean()),
    agentMode: v.optional(v.string()),
    agentModel: v.optional(v.string()),
    uiMode: v.optional(v.string()),
    layoutPreset: v.optional(v.string()),
    runCommand: v.optional(v.string()),
    terminalCount: v.optional(v.number()),
    updatedAt: v.number(),
  }).index("by_workspace_and_clerk_id", ["workspaceId", "clerkId"]),

  ideChatMessages: defineTable({
    workspaceId: v.id("workspaces"),
    clerkId: v.string(),

    role: v.union(
      v.literal("user"),
      v.literal("assistant"),
      v.literal("system")
    ),
    content: v.string(),
    meta: v.optional(v.any()),

    createdAt: v.number(),
  }).index("by_workspace_and_clerk_id", ["workspaceId", "clerkId"]),

  ideSettings: defineTable({
    clerkId: v.string(),
    zoom: v.number(),
    updatedAt: v.number(),
  }).index("by_clerk_id", ["clerkId"]),

  // ---------------------------------------------------------------
  // Pull requests opened by the AI team
  // ---------------------------------------------------------------

  pullRequests: defineTable({
    workspaceId: v.id("workspaces"),
    clerkId: v.string(),

    // GitHub PR number (#12) and links
    number: v.number(),
    title: v.string(),
    url: v.string(),

    branch: v.optional(v.string()),
    baseBranch: v.optional(v.string()),

    // "open" until merged/closed (merge happens from the dashboard or GitHub)
    status: v.union(
      v.literal("open"),
      v.literal("merged"),
      v.literal("closed")
    ),

    // Linked board card, e.g. "TP-21" / "feature"
    taskId: v.optional(v.id("boardTasks")),
    taskKey: v.optional(v.string()),
    taskType: v.optional(taskTypeValidator),

    runId: v.optional(v.string()),

    filesChanged: v.number(),
    additions: v.number(),
    deletions: v.number(),

    // Which agent finished last (shown as "Opened by Tester")
    openedBy: agentKeyValidator,
    // Agents that completed a stage in this run (shown as chips with a check)
    agentsCompleted: v.array(agentKeyValidator),

    // Every PR is only opened after final verification passed.
    checksPassed: v.boolean(),

    // True while GitHub says the branch conflicts with its base.
    hasConflicts: v.optional(v.boolean()),

    // Progress and result of the AI conflict solver.
    resolution: v.optional(
      v.object({
        status: v.union(v.literal("running"), v.literal("resolved"), v.literal("failed")),
        step: v.string(),
        files: v.array(v.string()),
        summary: v.optional(v.string()),
        error: v.optional(v.string()),
        updatedAt: v.number(),
      })
    ),

    mergedAt: v.optional(v.number()),
    closedAt: v.optional(v.number()),
    lastSyncedAt: v.optional(v.number()),

    createdAt: v.number(),
    updatedAt: v.number(),
  })
    .index("by_workspace_and_created_at", ["workspaceId", "createdAt"])
    .index("by_workspace_and_number", ["workspaceId", "number"])
    .index("by_run_id", ["runId"]),
});