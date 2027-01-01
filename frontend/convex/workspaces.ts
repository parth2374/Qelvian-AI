// import { v } from "convex/values";
// import {
//   mutation,
//   query,
// } from "./_generated/server";
// import { ensureAgentsForWorkspace } from "./agents";

// export const generateLogoUploadUrl = mutation({
//   args: {},

//   handler: async (ctx) => {
//     const identity = await ctx.auth.getUserIdentity();

//     if (!identity) {
//       throw new Error("Unauthorized");
//     }

//     return await ctx.storage.generateUploadUrl();
//   },
// });

// export const getActiveWorkspace = query({
//   args: {},

//   handler: async (ctx) => {
//     const identity = await ctx.auth.getUserIdentity();

//     if (!identity) {
//       return null;
//     }

//     const user = await ctx.db
//       .query("users")
//       .withIndex("by_clerk_id", (q) =>
//         q.eq("clerkId", identity.subject)
//       )
//       .unique();

//     if (!user?.activeWorkspaceId) {
//       return null;
//     }

//     const workspace = await ctx.db.get(
//       user.activeWorkspaceId
//     );

//     if (!workspace) {
//       return null;
//     }

//     const repository = await ctx.db.get(
//       workspace.repositoryId
//     );

//     const logoUrl = workspace.logoStorageId
//       ? await ctx.storage.getUrl(workspace.logoStorageId)
//       : null;

//     return {
//       ...workspace,
//       repository,
//       logoUrl,
//     };
//   },
// });

// export const getWorkspace = query({
//   args: {
//     workspaceId: v.id("workspaces"),
//   },

//   handler: async (ctx, args) => {
//     const identity = await ctx.auth.getUserIdentity();

//     if (!identity) {
//       return null;
//     }

//     const workspace = await ctx.db.get(
//       args.workspaceId
//     );

//     if (
//       !workspace ||
//       workspace.clerkId !== identity.subject
//     ) {
//       return null;
//     }

//     const repository = await ctx.db.get(
//       workspace.repositoryId
//     );

//     const logoUrl = workspace.logoStorageId
//       ? await ctx.storage.getUrl(workspace.logoStorageId)
//       : null;

//     return {
//       ...workspace,
//       repository,
//       logoUrl,
//     };
//   },
// });

// export const getOwnedByBackendId = query({
//   args: {
//     backendWorkspaceId: v.string(),
//   },

//   handler: async (ctx, args) => {
//     const identity = await ctx.auth.getUserIdentity();

//     if (!identity) {
//       return null;
//     }

//     const workspace = await ctx.db
//       .query("workspaces")
//       .withIndex("by_backend_workspace_id", (q) =>
//         q.eq("backendWorkspaceId", args.backendWorkspaceId)
//       )
//       .unique();

//     if (!workspace || workspace.clerkId !== identity.subject) {
//       return null;
//     }

//     return {
//       _id: workspace._id,
//       backendWorkspaceId: workspace.backendWorkspaceId ?? null,
//       status: workspace.status,
//     };
//   },
// });

// export const createWorkspace = mutation({
//   args: {
//     name: v.string(),
//     slug: v.string(),
//     icon: v.string(),

//     logoStorageId: v.optional(v.id("_storage")),

//     installationId: v.string(),

//     repository: v.object({
//       githubId: v.number(),
//       nodeId: v.string(),

//       name: v.string(),
//       fullName: v.string(),

//       description: v.optional(v.string()),
//       htmlUrl: v.string(),
//       cloneUrl: v.string(),

//       defaultBranch: v.string(),
//       isPrivate: v.boolean(),

//       language: v.optional(v.string()),
//       stars: v.number(),

//       ownerLogin: v.string(),
//     }),
//   },

//   handler: async (ctx, args) => {
//     const identity = await ctx.auth.getUserIdentity();

//     if (!identity) {
//       throw new Error("Unauthorized");
//     }

//     const clerkId = identity.subject;

//     const name = args.name.trim();

//     if (name.length < 2 || name.length > 48) {
//       throw new Error(
//         "Workspace name must contain 2–48 characters."
//       );
//     }

//     const connection = await ctx.db
//       .query("githubConnections")
//       .withIndex("by_clerk_id", (q) =>
//         q.eq("clerkId", clerkId)
//       )
//       .unique();

//     if (
//       !connection ||
//       connection.installationId !== args.installationId
//     ) {
//       throw new Error(
//         "GitHub connection is missing or invalid."
//       );
//     }

//     const existingSlug = await ctx.db
//       .query("workspaces")
//       .withIndex("by_slug", (q) =>
//         q.eq("slug", args.slug)
//       )
//       .unique();

//     if (existingSlug) {
//       throw new Error(
//         "This workspace URL is already in use."
//       );
//     }

//     const now = Date.now();

//     const existingRepository = await ctx.db
//       .query("repositories")
//       .withIndex("by_clerk_github_id", (q) =>
//         q
//           .eq("clerkId", clerkId)
//           .eq("githubId", args.repository.githubId)
//       )
//       .unique();

//     let repositoryId;

//     const repositoryData = {
//       clerkId,
//       githubConnectionId: connection._id,
//       ...args.repository,
//       updatedAt: now,
//     };

//     if (existingRepository) {
//       await ctx.db.patch(
//         existingRepository._id,
//         repositoryData
//       );

//       repositoryId = existingRepository._id;
//     } else {
//       repositoryId = await ctx.db.insert(
//         "repositories",
//         {
//           ...repositoryData,
//           createdAt: now,
//         }
//       );
//     }

//     const workspaceId = await ctx.db.insert(
//       "workspaces",
//       {
//         clerkId,
//         name,
//         slug: args.slug,
//         icon: args.icon,
//         logoStorageId: args.logoStorageId,

//         githubConnectionId: connection._id,
//         repositoryId,

//         status: "creating",

//         createdAt: now,
//         updatedAt: now,
//       }
//     );

//     const createdWorkspace = await ctx.db.get(workspaceId);

//     if (createdWorkspace) {
//       await ensureAgentsForWorkspace(ctx, createdWorkspace);
//     }

//     const user = await ctx.db
//       .query("users")
//       .withIndex("by_clerk_id", (q) =>
//         q.eq("clerkId", clerkId)
//       )
//       .unique();

//     if (user) {
//       await ctx.db.patch(user._id, {
//         activeWorkspaceId: workspaceId,
//         updatedAt: now,
//       });
//     }

//     return {
//       workspaceId,
//       repositoryId,
//     };
//   },
// });

// export const updateWorkspaceStatus = mutation({
//   args: {
//     workspaceId: v.id("workspaces"),
//     status: v.union(
//       v.literal("creating"),
//       v.literal("cloning"),
//       v.literal("ready"),
//       v.literal("failed")
//     ),
//   },

//   handler: async (ctx, args) => {
//     const identity = await ctx.auth.getUserIdentity();

//     if (!identity) {
//       throw new Error("Unauthorized");
//     }

//     const workspace = await ctx.db.get(
//       args.workspaceId
//     );

//     if (
//       !workspace ||
//       workspace.clerkId !== identity.subject
//     ) {
//       throw new Error("Workspace not found.");
//     }

//     await ctx.db.patch(workspace._id, {
//       status: args.status,
//       updatedAt: Date.now(),
//     });
//   },
// });

// export const attachBackendWorkspace = mutation({
//   args: {
//     workspaceId: v.id("workspaces"),
//     backendWorkspaceId: v.string(),
//   },

//   handler: async (ctx, args) => {
//     const identity = await ctx.auth.getUserIdentity();

//     if (!identity) {
//       throw new Error("Unauthorized");
//     }

//     const workspace = await ctx.db.get(
//       args.workspaceId
//     );

//     if (
//       !workspace ||
//       workspace.clerkId !== identity.subject
//     ) {
//       throw new Error("Workspace not found.");
//     }

//     await ctx.db.patch(workspace._id, {
//       backendWorkspaceId: args.backendWorkspaceId,
//       status: "cloning",
//       updatedAt: Date.now(),
//     });

//     return true;
//   },
// });

// export const updateWorkspaceSettings = mutation({
//   args: {
//     workspaceId: v.id("workspaces"),
//     name: v.string(),
//     icon: v.string(),
//     logoStorageId: v.optional(v.id("_storage")),
//     removeLogo: v.optional(v.boolean()),
//   },

//   handler: async (ctx, args) => {
//     const identity = await ctx.auth.getUserIdentity();

//     if (!identity) {
//       throw new Error("Unauthorized");
//     }

//     const workspace = await ctx.db.get(args.workspaceId);

//     if (!workspace || workspace.clerkId !== identity.subject) {
//       throw new Error("Workspace not found.");
//     }

//     const name = args.name.trim();

//     if (name.length < 2 || name.length > 48) {
//       throw new Error("Workspace name must contain 2–48 characters.");
//     }

//     if (args.icon.length === 0 || args.icon.length > 24) {
//       throw new Error("Invalid icon.");
//     }

//     let logoStorageId = workspace.logoStorageId;

//     if (args.removeLogo) {
//       logoStorageId = undefined;
//     } else if (args.logoStorageId) {
//       logoStorageId = args.logoStorageId;
//     }

//     if (workspace.logoStorageId && workspace.logoStorageId !== logoStorageId) {
//       await ctx.storage.delete(workspace.logoStorageId);
//     }

//     await ctx.db.patch(workspace._id, {
//       name,
//       icon: args.icon,
//       logoStorageId,
//       updatedAt: Date.now(),
//     });

//     return true;
//   },
// });

// export const setWorkspaceReady = mutation({
//   args: {
//     workspaceId: v.id("workspaces"),
//     status: v.union(
//       v.literal("ready"),
//       v.literal("failed")
//     ),
//   },

//   handler: async (ctx, args) => {
//     const identity = await ctx.auth.getUserIdentity();

//     if (!identity) {
//       throw new Error("Unauthorized");
//     }

//     const workspace = await ctx.db.get(
//       args.workspaceId
//     );

//     if (
//       !workspace ||
//       workspace.clerkId !== identity.subject
//     ) {
//       throw new Error("Workspace not found.");
//     }

//     await ctx.db.patch(workspace._id, {
//       status: args.status,
//       updatedAt: Date.now(),
//     });

//     if (args.status === "ready") {
//         const user = await ctx.db
//             .query("users")
//             .withIndex("by_clerk_id", (q) =>
//             q.eq("clerkId", identity.subject)
//             )
//             .unique();

//         if (user) {
//             await ctx.db.patch(user._id, {
//             onboardingCompleted: true,
//             activeWorkspaceId: workspace._id,
//             updatedAt: Date.now(),
//             });
//         }
//     }
//   },
// });

// export const selectRepository = mutation({
//   args: {
//     installationId: v.string(),

//     repository: v.object({
//       githubId: v.number(),
//       nodeId: v.string(),
//       name: v.string(),
//       fullName: v.string(),
//       description: v.optional(v.string()),
//       htmlUrl: v.string(),
//       cloneUrl: v.string(),
//       defaultBranch: v.string(),
//       isPrivate: v.boolean(),
//       language: v.optional(v.string()),
//       stars: v.number(),
//       ownerLogin: v.string(),
//     }),
//   },

//   handler: async (ctx, args) => {
//     const identity = await ctx.auth.getUserIdentity();

//     if (!identity) {
//       throw new Error("Unauthorized");
//     }

//     const clerkId = identity.subject;

//     const connection = await ctx.db
//       .query("githubConnections")
//       .withIndex("by_clerk_id", (q) =>
//         q.eq("clerkId", clerkId)
//       )
//       .unique();

//     if (
//       !connection ||
//       connection.installationId !== args.installationId
//     ) {
//       throw new Error("Invalid GitHub connection.");
//     }

//     const existing = await ctx.db
//       .query("repositories")
//       .withIndex("by_clerk_github_id", (q) =>
//         q
//           .eq("clerkId", clerkId)
//           .eq("githubId", args.repository.githubId)
//       )
//       .unique();

//     const now = Date.now();

//     const values = {
//       clerkId,
//       githubConnectionId: connection._id,
//       ...args.repository,
//       updatedAt: now,
//     };

//     const repositoryId = existing
//       ? existing._id
//       : await ctx.db.insert("repositories", {
//           ...values,
//           createdAt: now,
//         });

//     if (existing) {
//       await ctx.db.patch(repositoryId, values);
//     }

//     const user = await ctx.db
//       .query("users")
//       .withIndex("by_clerk_id", (q) =>
//         q.eq("clerkId", clerkId)
//       )
//       .unique();

//     if (!user) {
//       throw new Error("User profile not found.");
//     }

//     await ctx.db.patch(user._id, {
//       selectedRepositoryId: repositoryId,
//       updatedAt: now,
//     });

//     return repositoryId;
//   },
// });

// export const listMyWorkspaces = query({
//   args: {},

//   handler: async (ctx) => {
//     const identity = await ctx.auth.getUserIdentity();

//     if (!identity) {
//       return [];
//     }

//     const workspaces = await ctx.db
//       .query("workspaces")
//       .withIndex("by_clerk_id", (q) =>
//         q.eq("clerkId", identity.subject)
//       )
//       .order("desc")
//       .collect();

//     return await Promise.all(
//       workspaces.map(async (workspace) => {
//         const repository = await ctx.db.get(
//           workspace.repositoryId
//         );

//         const logoUrl = workspace.logoStorageId
//           ? await ctx.storage.getUrl(workspace.logoStorageId)
//           : null;

//         return {
//           _id: workspace._id,
//           name: workspace.name,
//           slug: workspace.slug,
//           icon: workspace.icon,
//           status: workspace.status,
//           createdAt: workspace.createdAt,
//           logoUrl,
//           repositoryFullName: repository?.fullName ?? null,
//         };
//       })
//     );
//   },
// });

// export const setActiveWorkspace = mutation({
//   args: {
//     workspaceId: v.id("workspaces"),
//   },

//   handler: async (ctx, args) => {
//     const identity = await ctx.auth.getUserIdentity();

//     if (!identity) {
//       throw new Error("Unauthorized");
//     }

//     const workspace = await ctx.db.get(args.workspaceId);

//     if (!workspace || workspace.clerkId !== identity.subject) {
//       throw new Error("Workspace not found.");
//     }

//     const user = await ctx.db
//       .query("users")
//       .withIndex("by_clerk_id", (q) =>
//         q.eq("clerkId", identity.subject)
//       )
//       .unique();

//     if (!user) {
//       throw new Error("User not found.");
//     }

//     await ctx.db.patch(user._id, {
//       activeWorkspaceId: workspace._id,
//       updatedAt: Date.now(),
//     });
//   },
// });

import { v } from "convex/values";
import {
  mutation,
  query,
} from "./_generated/server";
import { ensureAgentsForWorkspace } from "./agents";

export const generateLogoUploadUrl = mutation({
  args: {},

  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Unauthorized");
    }

    return await ctx.storage.generateUploadUrl();
  },
});

export const getActiveWorkspace = query({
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

    if (!user?.activeWorkspaceId) {
      return null;
    }

    const workspace = await ctx.db.get(
      user.activeWorkspaceId
    );

    if (!workspace) {
      return null;
    }

    const repository = await ctx.db.get(
      workspace.repositoryId
    );

    const logoUrl = workspace.logoStorageId
      ? await ctx.storage.getUrl(workspace.logoStorageId)
      : null;

    return {
      ...workspace,
      repository,
      logoUrl,
    };
  },
});

export const getWorkspace = query({
  args: {
    workspaceId: v.id("workspaces"),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      return null;
    }

    const workspace = await ctx.db.get(
      args.workspaceId
    );

    if (
      !workspace ||
      workspace.clerkId !== identity.subject
    ) {
      return null;
    }

    const repository = await ctx.db.get(
      workspace.repositoryId
    );

    const logoUrl = workspace.logoStorageId
      ? await ctx.storage.getUrl(workspace.logoStorageId)
      : null;

    return {
      ...workspace,
      repository,
      logoUrl,
    };
  },
});

export const getOwnedByBackendId = query({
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

    const repository = await ctx.db.get(workspace.repositoryId);
    const connection = await ctx.db.get(workspace.githubConnectionId);

    return {
      _id: workspace._id,
      backendWorkspaceId: workspace.backendWorkspaceId ?? null,
      status: workspace.status,
      repositoryUrl: repository?.htmlUrl ?? null,
      installationId: connection?.installationId ?? null,
    };
  },
});

export const createWorkspace = mutation({
  args: {
    name: v.string(),
    slug: v.string(),
    icon: v.string(),

    logoStorageId: v.optional(v.id("_storage")),

    installationId: v.string(),

    repository: v.object({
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
    }),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Unauthorized");
    }

    const clerkId = identity.subject;

    const name = args.name.trim();

    if (name.length < 2 || name.length > 48) {
      throw new Error(
        "Workspace name must contain 2–48 characters."
      );
    }

    const connection = await ctx.db
      .query("githubConnections")
      .withIndex("by_clerk_id", (q) =>
        q.eq("clerkId", clerkId)
      )
      .unique();

    if (
      !connection ||
      connection.installationId !== args.installationId
    ) {
      throw new Error(
        "GitHub connection is missing or invalid."
      );
    }

    const existingSlug = await ctx.db
      .query("workspaces")
      .withIndex("by_slug", (q) =>
        q.eq("slug", args.slug)
      )
      .unique();

    if (existingSlug) {
      throw new Error(
        "This workspace URL is already in use."
      );
    }

    const now = Date.now();

    const existingRepository = await ctx.db
      .query("repositories")
      .withIndex("by_clerk_github_id", (q) =>
        q
          .eq("clerkId", clerkId)
          .eq("githubId", args.repository.githubId)
      )
      .unique();

    let repositoryId;

    const repositoryData = {
      clerkId,
      githubConnectionId: connection._id,
      ...args.repository,
      updatedAt: now,
    };

    if (existingRepository) {
      await ctx.db.patch(
        existingRepository._id,
        repositoryData
      );

      repositoryId = existingRepository._id;
    } else {
      repositoryId = await ctx.db.insert(
        "repositories",
        {
          ...repositoryData,
          createdAt: now,
        }
      );
    }

    const workspaceId = await ctx.db.insert(
      "workspaces",
      {
        clerkId,
        name,
        slug: args.slug,
        icon: args.icon,
        logoStorageId: args.logoStorageId,

        githubConnectionId: connection._id,
        repositoryId,

        status: "creating",

        createdAt: now,
        updatedAt: now,
      }
    );

    const createdWorkspace = await ctx.db.get(workspaceId);

    if (createdWorkspace) {
      await ensureAgentsForWorkspace(ctx, createdWorkspace);
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) =>
        q.eq("clerkId", clerkId)
      )
      .unique();

    if (user) {
      await ctx.db.patch(user._id, {
        activeWorkspaceId: workspaceId,
        updatedAt: now,
      });
    }

    return {
      workspaceId,
      repositoryId,
    };
  },
});

export const updateWorkspaceStatus = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    status: v.union(
      v.literal("creating"),
      v.literal("cloning"),
      v.literal("ready"),
      v.literal("failed")
    ),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Unauthorized");
    }

    const workspace = await ctx.db.get(
      args.workspaceId
    );

    if (
      !workspace ||
      workspace.clerkId !== identity.subject
    ) {
      throw new Error("Workspace not found.");
    }

    await ctx.db.patch(workspace._id, {
      status: args.status,
      updatedAt: Date.now(),
    });
  },
});

export const attachBackendWorkspace = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    backendWorkspaceId: v.string(),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Unauthorized");
    }

    const workspace = await ctx.db.get(
      args.workspaceId
    );

    if (
      !workspace ||
      workspace.clerkId !== identity.subject
    ) {
      throw new Error("Workspace not found.");
    }

    await ctx.db.patch(workspace._id, {
      backendWorkspaceId: args.backendWorkspaceId,
      status: "cloning",
      updatedAt: Date.now(),
    });

    return true;
  },
});

export const updateWorkspaceSettings = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    name: v.string(),
    icon: v.string(),
    logoStorageId: v.optional(v.id("_storage")),
    removeLogo: v.optional(v.boolean()),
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

    const name = args.name.trim();

    if (name.length < 2 || name.length > 48) {
      throw new Error("Workspace name must contain 2–48 characters.");
    }

    if (args.icon.length === 0 || args.icon.length > 24) {
      throw new Error("Invalid icon.");
    }

    let logoStorageId = workspace.logoStorageId;

    if (args.removeLogo) {
      logoStorageId = undefined;
    } else if (args.logoStorageId) {
      logoStorageId = args.logoStorageId;
    }

    if (workspace.logoStorageId && workspace.logoStorageId !== logoStorageId) {
      await ctx.storage.delete(workspace.logoStorageId);
    }

    await ctx.db.patch(workspace._id, {
      name,
      icon: args.icon,
      logoStorageId,
      updatedAt: Date.now(),
    });

    return true;
  },
});

export const setWorkspaceReady = mutation({
  args: {
    workspaceId: v.id("workspaces"),
    status: v.union(
      v.literal("ready"),
      v.literal("failed")
    ),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Unauthorized");
    }

    const workspace = await ctx.db.get(
      args.workspaceId
    );

    if (
      !workspace ||
      workspace.clerkId !== identity.subject
    ) {
      throw new Error("Workspace not found.");
    }

    await ctx.db.patch(workspace._id, {
      status: args.status,
      updatedAt: Date.now(),
    });

    if (args.status === "ready") {
        const user = await ctx.db
            .query("users")
            .withIndex("by_clerk_id", (q) =>
            q.eq("clerkId", identity.subject)
            )
            .unique();

        if (user) {
            await ctx.db.patch(user._id, {
            onboardingCompleted: true,
            activeWorkspaceId: workspace._id,
            updatedAt: Date.now(),
            });
        }
    }
  },
});

export const selectRepository = mutation({
  args: {
    installationId: v.string(),

    repository: v.object({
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
    }),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Unauthorized");
    }

    const clerkId = identity.subject;

    const connection = await ctx.db
      .query("githubConnections")
      .withIndex("by_clerk_id", (q) =>
        q.eq("clerkId", clerkId)
      )
      .unique();

    if (
      !connection ||
      connection.installationId !== args.installationId
    ) {
      throw new Error("Invalid GitHub connection.");
    }

    const existing = await ctx.db
      .query("repositories")
      .withIndex("by_clerk_github_id", (q) =>
        q
          .eq("clerkId", clerkId)
          .eq("githubId", args.repository.githubId)
      )
      .unique();

    const now = Date.now();

    const values = {
      clerkId,
      githubConnectionId: connection._id,
      ...args.repository,
      updatedAt: now,
    };

    const repositoryId = existing
      ? existing._id
      : await ctx.db.insert("repositories", {
          ...values,
          createdAt: now,
        });

    if (existing) {
      await ctx.db.patch(repositoryId, values);
    }

    const user = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) =>
        q.eq("clerkId", clerkId)
      )
      .unique();

    if (!user) {
      throw new Error("User profile not found.");
    }

    await ctx.db.patch(user._id, {
      selectedRepositoryId: repositoryId,
      updatedAt: now,
    });

    return repositoryId;
  },
});

export const listMyWorkspaces = query({
  args: {},

  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      return [];
    }

    const workspaces = await ctx.db
      .query("workspaces")
      .withIndex("by_clerk_id", (q) =>
        q.eq("clerkId", identity.subject)
      )
      .order("desc")
      .collect();

    return await Promise.all(
      workspaces.map(async (workspace) => {
        const repository = await ctx.db.get(
          workspace.repositoryId
        );

        const logoUrl = workspace.logoStorageId
          ? await ctx.storage.getUrl(workspace.logoStorageId)
          : null;

        return {
          _id: workspace._id,
          name: workspace.name,
          slug: workspace.slug,
          icon: workspace.icon,
          status: workspace.status,
          createdAt: workspace.createdAt,
          logoUrl,
          repositoryFullName: repository?.fullName ?? null,
        };
      })
    );
  },
});

export const setActiveWorkspace = mutation({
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

    const user = await ctx.db
      .query("users")
      .withIndex("by_clerk_id", (q) =>
        q.eq("clerkId", identity.subject)
      )
      .unique();

    if (!user) {
      throw new Error("User not found.");
    }

    await ctx.db.patch(user._id, {
      activeWorkspaceId: workspace._id,
      updatedAt: Date.now(),
    });
  },
});