import { v } from "convex/values";
import {
  mutation,
  query,
} from "./_generated/server";

export const getConnection = query({
  args: {},

  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      return null;
    }

    return await ctx.db
      .query("githubConnections")
      .withIndex("by_clerk_id", (q) =>
        q.eq("clerkId", identity.subject)
      )
      .unique();
  },
});

export const saveConnection = mutation({
  args: {
    installationId: v.string(),
    accountLogin: v.string(),
    accountType: v.string(),
    accountAvatarUrl: v.optional(v.string()),
    githubUserId: v.optional(v.number()),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Unauthorized");
    }

    const clerkId = identity.subject;

    const existingInstallation = await ctx.db
      .query("githubConnections")
      .withIndex("by_installation_id", (q) =>
        q.eq("installationId", args.installationId)
      )
      .unique();

    if (
      existingInstallation &&
      existingInstallation.clerkId !== clerkId
    ) {
      throw new Error(
        "This GitHub installation belongs to another account."
      );
    }

    const existingConnection = await ctx.db
      .query("githubConnections")
      .withIndex("by_clerk_id", (q) =>
        q.eq("clerkId", clerkId)
      )
      .unique();

    const now = Date.now();

    if (existingConnection) {
      await ctx.db.patch(existingConnection._id, {
        ...args,
        updatedAt: now,
      });

      return existingConnection._id;
    }

    return await ctx.db.insert("githubConnections", {
      clerkId,
      ...args,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const removeConnection = mutation({
  args: {},

  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Unauthorized");
    }

    const connection = await ctx.db
      .query("githubConnections")
      .withIndex("by_clerk_id", (q) =>
        q.eq("clerkId", identity.subject)
      )
      .unique();

    if (!connection) {
      return false;
    }

    const workspaces = await ctx.db
      .query("workspaces")
      .withIndex("by_clerk_id", (q) =>
        q.eq("clerkId", identity.subject)
      )
      .collect();

    if (workspaces.length > 0) {
      throw new Error(
        "Remove or reconnect your workspace before disconnecting GitHub."
      );
    }

    await ctx.db.delete(connection._id);

    return true;
  },
});