import { v } from "convex/values";
import {
  mutation,
  query,
  type MutationCtx,
  type QueryCtx,
} from "./_generated/server";
import { agentWindowValidator } from "./ideCatalog";

const MAX_TABS = 30;
const MAX_RECENT = 20;
const MAX_FOLDERS = 300;
const MAX_CHAT_MESSAGES = 200;
const MAX_CHAT_CONTENT = 20000;

const DEFAULT_STATE = {
  openTabs: [] as string[],
  activeTab: undefined as string | undefined,
  recentFiles: [] as string[],
  expandedFolders: [] as string[],
  sidebarView: "explorer",
  sidebarOpen: true,
  bottomOpen: true,
  bottomTab: "terminal",
  agentOpen: true,
};

// Resolves the Convex workspace for a backend workspace id and makes
// sure it belongs to the signed-in user.
async function getOwnedWorkspace(
  ctx: QueryCtx | MutationCtx,
  backendWorkspaceId: string
) {
  const identity = await ctx.auth.getUserIdentity();

  if (!identity) {
    return null;
  }

  const workspace = await ctx.db
    .query("workspaces")
    .withIndex("by_backend_workspace_id", (q) =>
      q.eq("backendWorkspaceId", backendWorkspaceId)
    )
    .unique();

  if (!workspace || workspace.clerkId !== identity.subject) {
    return null;
  }

  return { workspace, clerkId: identity.subject };
}

// ---------------------------------------------------------------
// Editor / layout state
// ---------------------------------------------------------------

export const getState = query({
  args: {
    backendWorkspaceId: v.string(),
  },

  handler: async (ctx, args) => {
    const owned = await getOwnedWorkspace(ctx, args.backendWorkspaceId);

    if (!owned) {
      return null;
    }

    const state = await ctx.db
      .query("ideStates")
      .withIndex("by_workspace_and_clerk_id", (q) =>
        q
          .eq("workspaceId", owned.workspace._id)
          .eq("clerkId", owned.clerkId)
      )
      .unique();

    if (!state) {
      return { ...DEFAULT_STATE, exists: false };
    }

    return {
      openTabs: state.openTabs,
      activeTab: state.activeTab,
      recentFiles: state.recentFiles,
      expandedFolders: state.expandedFolders,
      sidebarView: state.sidebarView,
      sidebarOpen: state.sidebarOpen,
      bottomOpen: state.bottomOpen,
      bottomTab: state.bottomTab,
      agentOpen: state.agentOpen,
      agentWindow: state.agentWindow,
      agentExpanded: state.agentExpanded,
      agentMode: state.agentMode,
      agentModel: state.agentModel,
      uiMode: state.uiMode,
      layoutPreset: state.layoutPreset,
      runCommand: state.runCommand,
      exists: true,
      terminalCount: state.terminalCount,
    };
  },
});

export const saveState = mutation({
  args: {
    backendWorkspaceId: v.string(),

    openTabs: v.optional(v.array(v.string())),
    activeTab: v.optional(v.union(v.string(), v.null())),
    recentFiles: v.optional(v.array(v.string())),
    expandedFolders: v.optional(v.array(v.string())),

    sidebarView: v.optional(v.string()),
    sidebarOpen: v.optional(v.boolean()),
    bottomOpen: v.optional(v.boolean()),
    bottomTab: v.optional(v.string()),
    agentOpen: v.optional(v.boolean()),
    agentWindow: v.optional(v.union(agentWindowValidator, v.null())),
    agentExpanded: v.optional(v.boolean()),
    agentMode: v.optional(v.string()),
    agentModel: v.optional(v.string()),
    uiMode: v.optional(v.string()),
    layoutPreset: v.optional(v.string()),
    runCommand: v.optional(v.string()),
    terminalCount: v.optional(v.number()),
  },

  handler: async (ctx, args) => {
    const owned = await getOwnedWorkspace(ctx, args.backendWorkspaceId);

    if (!owned) {
      throw new Error("Unauthorized");
    }

    const patch: Record<string, unknown> = { updatedAt: Date.now() };

    if (args.openTabs) patch.openTabs = args.openTabs.slice(0, MAX_TABS);
    if (args.recentFiles) {
      patch.recentFiles = args.recentFiles.slice(0, MAX_RECENT);
    }
    if (args.expandedFolders) {
      patch.expandedFolders = args.expandedFolders.slice(0, MAX_FOLDERS);
    }
    if (args.activeTab !== undefined) {
      patch.activeTab = args.activeTab ?? undefined;
    }
    if (args.sidebarView !== undefined) patch.sidebarView = args.sidebarView;
    if (args.sidebarOpen !== undefined) patch.sidebarOpen = args.sidebarOpen;
    if (args.bottomOpen !== undefined) patch.bottomOpen = args.bottomOpen;
    if (args.bottomTab !== undefined) patch.bottomTab = args.bottomTab;
    if (args.agentOpen !== undefined) patch.agentOpen = args.agentOpen;
    if (args.agentWindow !== undefined) patch.agentWindow = args.agentWindow ?? undefined;

    for (const key of ["agentExpanded", "agentMode", "agentModel", "terminalCount", "uiMode", "layoutPreset", "runCommand"] as const) {
      if (args[key] !== undefined) patch[key] = args[key];
    }

    const existing = await ctx.db
      .query("ideStates")
      .withIndex("by_workspace_and_clerk_id", (q) =>
        q
          .eq("workspaceId", owned.workspace._id)
          .eq("clerkId", owned.clerkId)
      )
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, patch);
      return existing._id;
    }

    return await ctx.db.insert("ideStates", {
      ...DEFAULT_STATE,
      ...patch,
      workspaceId: owned.workspace._id,
      clerkId: owned.clerkId,
      updatedAt: Date.now(),
    });
  },
});

// ---------------------------------------------------------------
// Agent chat history
// ---------------------------------------------------------------

export const listChat = query({
  args: {
    backendWorkspaceId: v.string(),
  },

  handler: async (ctx, args) => {
    const owned = await getOwnedWorkspace(ctx, args.backendWorkspaceId);

    if (!owned) {
      return [];
    }

    const rows = await ctx.db
      .query("ideChatMessages")
      .withIndex("by_workspace_and_clerk_id", (q) =>
        q
          .eq("workspaceId", owned.workspace._id)
          .eq("clerkId", owned.clerkId)
      )
      .order("desc")
      .take(MAX_CHAT_MESSAGES);

    return rows.reverse().map((row) => ({
      id: row._id,
      role: row.role,
      content: row.content,
      meta: row.meta,
      createdAt: row.createdAt,
    }));
  },
});

export const appendChat = mutation({
  args: {
    backendWorkspaceId: v.string(),
    role: v.union(
      v.literal("user"),
      v.literal("assistant"),
      v.literal("system")
    ),
    content: v.string(),
    meta: v.optional(v.any()),
  },

  handler: async (ctx, args) => {
    const owned = await getOwnedWorkspace(ctx, args.backendWorkspaceId);

    if (!owned) {
      throw new Error("Unauthorized");
    }

    return await ctx.db.insert("ideChatMessages", {
      workspaceId: owned.workspace._id,
      clerkId: owned.clerkId,
      role: args.role,
      content: args.content.slice(0, MAX_CHAT_CONTENT),
      meta: args.meta,
      createdAt: Date.now(),
    });
  },
});

export const clearChat = mutation({
  args: {
    backendWorkspaceId: v.string(),
  },

  handler: async (ctx, args) => {
    const owned = await getOwnedWorkspace(ctx, args.backendWorkspaceId);

    if (!owned) {
      throw new Error("Unauthorized");
    }

    const rows = await ctx.db
      .query("ideChatMessages")
      .withIndex("by_workspace_and_clerk_id", (q) =>
        q
          .eq("workspaceId", owned.workspace._id)
          .eq("clerkId", owned.clerkId)
      )
      .collect();

    for (const row of rows) {
      await ctx.db.delete(row._id);
    }

    return rows.length;
  },
});

export const listProjects = query({
  args: {},

  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) return [];

    const rows = await ctx.db.query("workspaces").withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject)).collect();

    return rows.filter((row) => row.backendWorkspaceId).map((row) => ({ name: row.name, id: row.backendWorkspaceId as string }));
  },
});

const MIN_ZOOM = 50;
const MAX_ZOOM = 300;

export const getSettings = query({
  args: {},

  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) return null;

    const row = await ctx.db
      .query("ideSettings")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();

    return { zoom: row?.zoom ?? 100 };
  },
});

export const saveSettings = mutation({
  args: {
    zoom: v.number(),
  },

  handler: async (ctx, args) => {
    const identity = await ctx.auth.getUserIdentity();

    if (!identity) {
      throw new Error("Unauthorized");
    }

    const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(args.zoom)));

    const existing = await ctx.db
      .query("ideSettings")
      .withIndex("by_clerk_id", (q) => q.eq("clerkId", identity.subject))
      .unique();

    if (existing) {
      await ctx.db.patch(existing._id, { zoom, updatedAt: Date.now() });
      return existing._id;
    }

    return await ctx.db.insert("ideSettings", {
      clerkId: identity.subject,
      zoom,
      updatedAt: Date.now(),
    });
  },
});