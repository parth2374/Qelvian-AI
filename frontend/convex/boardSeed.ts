import { v } from "convex/values";

import { internalMutation } from "./_generated/server";
import { allocateTaskKey, logTaskEvent } from "./board";
import {
  PRIORITY_RANK,
  type BoardColumn,
  type Priority,
  type TaskType,
} from "./boardCatalog";

function dateOffset(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

type Sample = {
  type: TaskType;
  title: string;
  description?: string;
  priority: Priority;
  column: BoardColumn;
  due?: number; // days from today
  estimate?: number;
};

const SAMPLES: Sample[] = [
  {
    type: "feature",
    title: "Landing Website",
    description: "Build the public landing page with hero, features and pricing sections.",
    priority: "urgent",
    column: "in_development",
    due: 2,
    estimate: 8,
  },
  {
    type: "bug",
    title: "Fix login redirect loop",
    description: "Signed-in users bounce between /sign-in and /dashboard.",
    priority: "high",
    column: "todo",
    due: 3,
    estimate: 3,
  },
  {
    type: "feature",
    title: "Add CSV export to reports",
    priority: "medium",
    column: "todo",
    due: 10,
    estimate: 5,
  },
  {
    type: "issue",
    title: "Update README setup steps",
    priority: "low",
    column: "todo",
  },
  {
    type: "bug",
    title: "Low contrast on settings page in dark mode",
    priority: "medium",
    column: "in_review",
    due: 1,
    estimate: 2,
  },
  {
    type: "issue",
    title: "Add lint check to CI",
    priority: "high",
    column: "testing",
    due: -1,
    estimate: 2,
  },
  {
    type: "issue",
    title: "Write pricing page copy",
    priority: "medium",
    column: "done",
    estimate: 1,
  },
];

// Run from the Convex dashboard (Functions -> boardSeed:seedSampleTasks)
// or with the CLI. See the instructions in the chat.
export const seedSampleTasks = internalMutation({
  args: {
    workspaceId: v.id("workspaces"),
    // Insert even if the workspace already has tasks.
    force: v.optional(v.boolean()),
  },

  handler: async (ctx, args) => {
    const workspace = await ctx.db.get(args.workspaceId);

    if (!workspace) {
      throw new Error("Workspace not found.");
    }

    const existing = await ctx.db
      .query("boardTasks")
      .withIndex("by_workspace", (q) => q.eq("workspaceId", workspace._id))
      .first();

    if (existing && !args.force) {
      return { inserted: 0, skipped: "workspace already has tasks" };
    }

    const now = Date.now();

    for (const sample of SAMPLES) {
      const { number, key } = await allocateTaskKey(ctx, workspace);

      const taskId = await ctx.db.insert("boardTasks", {
        workspaceId: workspace._id,
        clerkId: workspace.clerkId,
        number,
        key,
        type: sample.type,
        title: sample.title,
        description: sample.description,
        priority: sample.priority,
        priorityRank: PRIORITY_RANK[sample.priority],
        column: sample.column,
        dueDate: sample.due === undefined ? undefined : dateOffset(sample.due),
        estimate: sample.estimate,
        // "idle" = manual card. Sample data must never start an agent run.
        agentState: "idle",
        completedAt: sample.column === "done" ? now : undefined,
        createdAt: now,
        updatedAt: now,
      });

      await logTaskEvent(
        ctx,
        { _id: taskId, workspaceId: workspace._id },
        {
          type: "created",
          message: `${key} added as sample data`,
          toColumn: sample.column,
        }
      );
    }

    return { inserted: SAMPLES.length };
  },
});