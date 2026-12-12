// import { v } from "convex/values";
// import {
//   mutation,
//   query,
// } from "./_generated/server";

// export const syncCurrentUser = mutation({
//   args: {
//     email: v.optional(v.string()),
//     firstName: v.optional(v.string()),
//     lastName: v.optional(v.string()),
//     username: v.optional(v.string()),
//     imageUrl: v.optional(v.string()),
//   },

//   handler: async (ctx, args) => {
//     const identity = await ctx.auth.getUserIdentity();

//     if (!identity) {
//       throw new Error("Unauthorized");
//     }

//     // Always derive the Clerk ID from the verified token.
//     const clerkId = identity.subject;

//     const existingUser = await ctx.db
//       .query("users")
//       .withIndex("by_clerk_id", (q) =>
//         q.eq("clerkId", clerkId)
//       )
//       .unique();

//     const now = Date.now();

//     if (existingUser) {
//       await ctx.db.patch(existingUser._id, {
//         ...args,
//         updatedAt: now,
//       });

//       return existingUser._id;
//     }

//     return await ctx.db.insert("users", {
//       clerkId,
//       ...args,
//       createdAt: now,
//       updatedAt: now,
//     });
//   },
// });

// export const getCurrentUser = query({
//   args: {},

//   handler: async (ctx) => {
//     const identity = await ctx.auth.getUserIdentity();

//     if (!identity) {
//       return null;
//     }

//     return await ctx.db
//       .query("users")
//       .withIndex("by_clerk_id", (q) =>
//         q.eq("clerkId", identity.subject)
//       )
//       .unique();
//   },
// });

import { v } from "convex/values";
import {
  mutation,
  query,
} from "./_generated/server";

export const syncCurrentUser = mutation({
  args: {
    email: v.optional(v.string()),
    firstName: v.optional(v.string()),
    lastName: v.optional(v.string()),
    username: v.optional(v.string()),
    imageUrl: v.optional(v.string()),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Unauthorized");
    }

    // Always derive the Clerk ID from the verified token.
    const clerkId = identity.subject;

    const existingUser = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) =>
        q.eq("clerkId", clerkId)
      )
      .unique();

    const now = Date.now();

    if (existingUser) {
      await ctx.db.patch(existingUser._id, {
        ...args,
        updatedAt: now,
      });

      return existingUser._id;
    }

    return await ctx.db.insert("users", {
      clerkId,
      ...args,
      createdAt: now,
      updatedAt: now,
    });
  },
});

export const getCurrentUser = query({
  args: {},

  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      return null;
    }

    return await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) =>
        q.eq("clerkId", identity.subject)
      )
      .unique();
  },
});

export const getOnboardingStatus = query({
  args: {},

  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      return null;
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) =>
        q.eq("clerkId", identity.subject)
      )
      .unique();

    return {
      exists: Boolean(user),
      onboardingCompleted:
        user?.onboardingCompleted ?? false,
      activeWorkspaceId:
        user?.activeWorkspaceId ?? null,
    };
  },
});