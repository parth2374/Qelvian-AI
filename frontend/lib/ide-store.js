"use client";

import { create } from "zustand";

import {
    readWorkspaceFile,
    saveWorkspaceFile,
    createWorkspaceEntry,
    renameWorkspaceEntry,
    deleteWorkspaceEntry,
} from "@/lib/workspace";

const MAX_RECENT = 20;

export const ZOOM_STEPS = [50, 67, 75, 80, 90, 100, 110, 125, 150, 175, 200, 250, 300];
export const DEFAULT_ZOOM = 100;

export const LAYOUT_PRESETS = {
    default: { label: "Default", hint: "Explorer, editor and terminal", sizes: { sidebar: 18, bottom: 30 }, state: { sidebarOpen: true, sidebarView: "explorer", bottomOpen: true } },
    focus: { label: "Focus", hint: "Only the editor", sizes: { sidebar: 18, bottom: 30 }, state: { sidebarOpen: false, bottomOpen: false, agentExpanded: false } },
    terminal: { label: "Terminal", hint: "Large terminal under the editor", sizes: { sidebar: 18, bottom: 55 }, state: { sidebarOpen: true, bottomOpen: true, bottomTab: "terminal" } },
    review: { label: "Review", hint: "Source control and problems", sizes: { sidebar: 26, bottom: 30 }, state: { sidebarOpen: true, sidebarView: "git", bottomOpen: true, bottomTab: "problems" } },
    agent: { label: "Agent", hint: "Agent window expanded", sizes: { sidebar: 15, bottom: 25 }, state: { sidebarOpen: true, bottomOpen: false, agentExpanded: true, rightTab: "agent" } },
};

// ---------------------------------------------------------
// Helpers
// ---------------------------------------------------------

function baseName(path) {
    return path.split("/").pop() || path;
}

export function isInside(path, parent) {
    return path === parent || path.startsWith(parent + "/");
}

function swapPrefix(path, from, to) {
    return path === from ? to : to + path.slice(from.length);
}

function nearestZoom(value) {
    const number = Number(value);

    if (!Number.isFinite(number)) return DEFAULT_ZOOM;

    return ZOOM_STEPS.reduce((best, step) => (Math.abs(step - number) < Math.abs(best - number) ? step : best), DEFAULT_ZOOM);
}

function stepZoom(current, direction) {
    const index = ZOOM_STEPS.indexOf(nearestZoom(current));

    return ZOOM_STEPS[Math.min(ZOOM_STEPS.length - 1, Math.max(0, index + direction))];
}

function pushRecent(list, path) {
    return [path, ...list.filter(item => item !== path)]
        .slice(0, MAX_RECENT);
}

function makeTab(path) {
    return {
        path,
        name: baseName(path),
        content: "",
        originalContent: "",
        dirty: false,
        saving: false,
        status: "loading", // loading | ready | error
        error: null,
        externalChange: false,
        deleted: false,
    };
}

let noticeCounter = 0;
let outputCounter = 0;

const MAX_OUTPUT = 500;

function initialState() {
    return {
        workspaceId: null,
        hydrated: false,

        // zoom is a user setting, saved once for every workspace
        zoom: DEFAULT_ZOOM,
        zoomLoaded: false,
        zoomNonce: 0,

        // layout (persisted)
        sidebarView: "explorer", // explorer | search | git
        sidebarOpen: true,
        bottomOpen: true,
        bottomTab: "terminal", // terminal | problems | output
        agentOpen: true,

        // layout (not persisted) - which pane is visible on phones
        mobilePane: "editor", // files | editor | agent | terminal

        // files
        tabs: [],
        activePath: null,
        recentFiles: [],
        expanded: {},

        // editor
        reveal: null, // { path, line, column, nonce }
        cursor: { line: 1, column: 1 },
        problems: [],
        gitStatus: null, // { branch, files: [{ path, status }] }

        // sync counters (components refetch when these change)
        fsVersion: 0,
        gitVersion: 0,
        lastFsEvent: null,

        // toasts
        notices: [],

        // command palette and search focus
        paletteOpen: false,
        paletteQuery: "",
        searchFocus: 0,

        // output log shown in the bottom panel
        output: [],

        // right pane
        rightTab: "agent",
        agentRunning: false,

        // floating agent window and toolbar choices (persisted)
        agentWindow: null,
        agentExpanded: false,
        agentMode: "research",
        agentModel: "",
        uiMode: "ide",
        layoutPreset: "default",
        layoutNonce: 0,
        previewPort: null,
        runCommand: "",
        terminalCount: 1
    };
}

// What is saved to Convex.
export function persistedSnapshot(state) {
    return {
        openTabs: state.tabs.map(tab => tab.path),
        activeTab: state.activePath ?? null,
        recentFiles: state.recentFiles,
        expandedFolders: Object.keys(state.expanded)
            .filter(key => state.expanded[key]),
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
        terminalCount: state.terminalCount,
    };
}

// ---------------------------------------------------------
// Store
// ---------------------------------------------------------

export const useIdeStore = create((set, get) => {

    function patchTab(path, patch) {
        set(state => ({
            tabs: state.tabs.map(tab =>
                tab.path === path
                    ? { ...tab, ...patch }
                    : tab
            ),
        }));
    }

    function removeTabs(paths) {
        set(state => {

            const remove = new Set(paths);
            const remaining = state.tabs.filter(
                tab => !remove.has(tab.path)
            );

            let activePath = state.activePath;

            if (activePath && remove.has(activePath)) {

                const oldIndex = state.tabs.findIndex(
                    tab => tab.path === activePath
                );

                const next =
                    remaining[Math.max(0, oldIndex - 1)] ||
                    remaining[0];

                activePath = next?.path || null;
            }

            return { tabs: remaining, activePath };
        });
    }

    async function loadTab(path, { dropOnError = false } = {}) {

        const workspaceId = get().workspaceId;

        try {

            const data = await readWorkspaceFile(
                workspaceId,
                path
            );

            if (get().workspaceId !== workspaceId) return;

            patchTab(path, {
                content: data.content,
                originalContent: data.content,
                status: "ready",
                error: null,
            });

        } catch (error) {

            if (get().workspaceId !== workspaceId) return;

            if (dropOnError) {
                removeTabs([path]);
                return;
            }

            patchTab(path, {
                status: "error",
                error: error?.message || "Failed to open file.",
            });
        }
    }

    async function syncFromDisk(path) {

        const workspaceId = get().workspaceId;

        try {

            const data = await readWorkspaceFile(
                workspaceId,
                path
            );

            if (get().workspaceId !== workspaceId) return;

            const tab = get().tabs.find(item => item.path === path);

            if (!tab || tab.status === "loading") return;

            // Nothing changed (this is usually our own save).
            if (data.content === tab.originalContent && !tab.deleted) {
                return;
            }

            // The user has unsaved edits that differ from disk.
            if (tab.dirty && data.content !== tab.content) {
                patchTab(path, { externalChange: true });
                return;
            }

            patchTab(path, {
                content: data.content,
                originalContent: data.content,
                dirty: false,
                externalChange: false,
                deleted: false,
                status: "ready",
                error: null,
            });

        } catch {
            // The file may have been removed again; the delete
            // event will clean the tab up.
        }
    }

    return {

        ...initialState(),

        // -------------------------------------------------
        // Lifecycle
        // -------------------------------------------------

        reset(workspaceId) {
            const { zoom, zoomLoaded } = get();

            set({ ...initialState(), workspaceId, zoom, zoomLoaded });
        },

        async hydrate(saved) {

            if (saved) {

                const paths = (saved.openTabs || []).filter(Boolean);

                set({
                    sidebarView: saved.sidebarView || "explorer",
                    sidebarOpen: saved.sidebarOpen ?? true,
                    bottomOpen: saved.bottomOpen ?? true,
                    bottomTab: saved.bottomTab || "terminal",
                    agentOpen: saved.agentOpen ?? true,
                    agentWindow: saved.agentWindow ?? null,
                    agentExpanded: saved.agentExpanded ?? false,
                    terminalCount: saved.terminalCount || 1,
                    agentMode: saved.agentMode || "research",
                    agentModel: saved.agentModel || "",
                    uiMode: saved.uiMode || "ide",
                    layoutPreset: saved.layoutPreset || "default",
                    runCommand: saved.runCommand || "",
                    recentFiles: saved.recentFiles || [],
                    expanded: Object.fromEntries(
                        (saved.expandedFolders || []).map(key => [key, true])
                    ),
                    tabs: paths.map(makeTab),
                    activePath: paths.includes(saved.activeTab)
                        ? saved.activeTab
                        : paths[0] || null,
                });

                await Promise.all(
                    paths.map(path =>
                        loadTab(path, { dropOnError: true })
                    )
                );
            }

            set({ hydrated: true });
        },

        // -------------------------------------------------
        // Layout
        // -------------------------------------------------

        // Clicking the active view collapses the sidebar (VS Code).
        setSidebarView(view) {
            set(state =>
                state.sidebarView === view && state.sidebarOpen
                    ? { sidebarOpen: false }
                    : {
                        sidebarView: view,
                        sidebarOpen: true,
                        mobilePane: "files",
                    }
            );
        },

        toggleSidebar() {
            set(state => ({ sidebarOpen: !state.sidebarOpen }));
        },

        toggleBottom() {
            set(state => ({ bottomOpen: !state.bottomOpen }));
        },

        toggleAgent() {
            set(state => ({ agentExpanded: !state.agentExpanded }));
        },

        setBottomTab(tab) {
            set({ bottomTab: tab, bottomOpen: true });
        },

        setMobilePane(pane) {
            set({ mobilePane: pane });
        },

        zoomIn() {
            set(state => ({ zoom: stepZoom(state.zoom, 1), zoomNonce: state.zoomNonce + 1 }));
        },

        zoomOut() {
            set(state => ({ zoom: stepZoom(state.zoom, -1), zoomNonce: state.zoomNonce + 1 }));
        },

        zoomReset() {
            set(state => ({ zoom: DEFAULT_ZOOM, zoomNonce: state.zoomNonce + 1 }));
        },

        applySavedZoom(value) {
            set({ zoom: nearestZoom(value), zoomLoaded: true });
        },

        // -------------------------------------------------
        // Explorer folders
        // -------------------------------------------------

        toggleFolder(path) {
            set(state => ({
                expanded: {
                    ...state.expanded,
                    [path]: !state.expanded[path],
                },
            }));
        },

        // Expands every parent folder of a path.
        revealInTree(path) {
            set(state => {

                const expanded = { ...state.expanded };
                const parts = path.split("/").slice(0, -1);

                let current = "";

                for (const part of parts) {
                    current = current ? `${current}/${part}` : part;
                    expanded[current] = true;
                }

                return { expanded };
            });
        },

        // -------------------------------------------------
        // Tabs
        // -------------------------------------------------

        async openFile(path, options = {}) {

            if (!get().workspaceId || !path) return;

            const { line, column } = options;
            const existing = get().tabs.find(tab => tab.path === path);

            set(state => ({
                tabs: existing
                    ? state.tabs
                    : [...state.tabs, makeTab(path)],
                activePath: path,
                mobilePane: "editor",
                recentFiles: pushRecent(state.recentFiles, path),
                reveal: line
                    ? {
                        path,
                        line,
                        column: column || 1,
                        nonce: Date.now(),
                    }
                    : state.reveal,
            }));

            get().revealInTree(path);

            if (!existing) {
                await loadTab(path);
            }
        },

        setActive(path) {
            set(state => ({
                activePath: path,
                recentFiles: pushRecent(state.recentFiles, path),
            }));
        },

        // Callers should confirm with the user first when tab.dirty.
        closeTabs(paths) {
            removeTabs(paths);
        },

        setContent(path, value) {
            set(state => ({
                tabs: state.tabs.map(tab =>
                    tab.path === path
                        ? {
                            ...tab,
                            content: value,
                            dirty: value !== tab.originalContent,
                        }
                        : tab
                ),
            }));
        },

        async saveFile(path) {

            const workspaceId = get().workspaceId;
            const tab = get().tabs.find(item => item.path === path);

            if (!tab || tab.status !== "ready" || tab.saving) {
                return false;
            }

            const content = tab.content;

            patchTab(path, { saving: true });

            try {

                await saveWorkspaceFile(workspaceId, path, content);

                set(state => ({
                    tabs: state.tabs.map(item =>
                        item.path === path
                            ? {
                                ...item,
                                originalContent: content,
                                dirty: item.content !== content,
                                saving: false,
                                externalChange: false,
                                deleted: false,
                            }
                            : item
                    ),
                    gitVersion: state.gitVersion + 1,
                }));

                get().appendOutput("files", `saved: ${path}`, "success");

                return true;

            } catch (error) {

                patchTab(path, { saving: false });

                get().notify(
                    "error",
                    `Could not save ${tab.name}: ${error?.message || "unknown error"}`
                );

                return false;
            }
        },

        async saveAll() {

            const dirty = get().tabs.filter(
                tab => tab.dirty && tab.status === "ready"
            );

            const results = await Promise.all(
                dirty.map(tab => get().saveFile(tab.path))
            );

            return results.every(Boolean);
        },

        async reloadFromDisk(path) {
            patchTab(path, { dirty: false, externalChange: false });
            await syncFromDisk(path);
        },

        keepMine(path) {
            // Dismiss the "changed on disk" banner and keep the
            // user's version; the next save overwrites the disk copy.
            patchTab(path, { externalChange: false });
        },

        // -------------------------------------------------
        // Editor info
        // -------------------------------------------------

        setCursor(cursor) {
            set({ cursor });
        },

        setProblems(problems) {
            set({ problems });
        },

        setGitStatus(gitStatus) {
            set({ gitStatus });
        },

        // -------------------------------------------------
        // File operations (backend + keep tabs consistent)
        // -------------------------------------------------

        async createEntry(path, type = "file") {

            const workspaceId = get().workspaceId;

            try {

                await createWorkspaceEntry(workspaceId, path, type);

                set(state => ({
                    fsVersion: state.fsVersion + 1,
                    gitVersion: state.gitVersion + 1,
                }));

                if (type === "file") {
                    get().openFile(path);
                } else {
                    get().revealInTree(`${path}/x`);
                    set(state => ({
                        expanded: { ...state.expanded, [path]: true },
                    }));
                }

                return { ok: true };

            } catch (error) {

                get().notify("error", error?.message || "Create failed.");
                return { ok: false, error: error?.message };
            }
        },

        async renameEntry(oldPath, newPath) {

            const workspaceId = get().workspaceId;

            try {

                await renameWorkspaceEntry(workspaceId, oldPath, newPath);

                set(state => ({
                    tabs: state.tabs.map(tab =>
                        isInside(tab.path, oldPath)
                            ? {
                                ...tab,
                                path: swapPrefix(tab.path, oldPath, newPath),
                                name: baseName(
                                    swapPrefix(tab.path, oldPath, newPath)
                                ),
                            }
                            : tab
                    ),
                    activePath:
                        state.activePath && isInside(state.activePath, oldPath)
                            ? swapPrefix(state.activePath, oldPath, newPath)
                            : state.activePath,
                    recentFiles: state.recentFiles.map(path =>
                        isInside(path, oldPath)
                            ? swapPrefix(path, oldPath, newPath)
                            : path
                    ),
                    expanded: Object.fromEntries(
                        Object.entries(state.expanded).map(([key, value]) => [
                            isInside(key, oldPath)
                                ? swapPrefix(key, oldPath, newPath)
                                : key,
                            value,
                        ])
                    ),
                    fsVersion: state.fsVersion + 1,
                    gitVersion: state.gitVersion + 1,
                }));

                return { ok: true };

            } catch (error) {

                get().notify("error", error?.message || "Rename failed.");
                return { ok: false, error: error?.message };
            }
        },

        async deleteEntry(path) {

            const workspaceId = get().workspaceId;

            try {

                await deleteWorkspaceEntry(workspaceId, path);

                removeTabs(
                    get().tabs
                        .filter(tab => isInside(tab.path, path))
                        .map(tab => tab.path)
                );

                set(state => ({
                    recentFiles: state.recentFiles.filter(
                        item => !isInside(item, path)
                    ),
                    fsVersion: state.fsVersion + 1,
                    gitVersion: state.gitVersion + 1,
                }));

                return { ok: true };

            } catch (error) {

                get().notify("error", error?.message || "Delete failed.");
                return { ok: false, error: error?.message };
            }
        },

        // -------------------------------------------------
        // Events from the backend websocket / agent
        // -------------------------------------------------

        handleFsEvent(event) {

            const { type, path } = event || {};

            if (!type || !path) return;

            get().appendOutput("files", `${type.replace("file_", "")}: ${path}`, "files");

            set(state => ({
                lastFsEvent: event,
                gitVersion: state.gitVersion + 1,
                fsVersion:
                    type === "file_modified"
                        ? state.fsVersion
                        : state.fsVersion + 1,
            }));

            const tab = get().tabs.find(item => item.path === path);

            if (!tab) return;

            if (type === "file_deleted") {

                if (tab.dirty) {
                    patchTab(path, { deleted: true });
                } else {
                    removeTabs([path]);
                }

                return;
            }

            syncFromDisk(path);
        },

        handleAgentCompleted() {
            set(state => ({
                fsVersion: state.fsVersion + 1,
                gitVersion: state.gitVersion + 1,
            }));
        },

        // -------------------------------------------------
        // Toasts
        // -------------------------------------------------

        notify(kind, text) {

            const id = ++noticeCounter;

            set(state => ({
                notices: [...state.notices.slice(-3), { id, kind, text }],
            }));

            return id;
        },

        dismissNotice(id) {
            set(state => ({
                notices: state.notices.filter(item => item.id !== id),
            }));
        },

        // -------------------------------------------------
        // Command palette
        // -------------------------------------------------

        openPalette(mode = "files") {
            const prefixes = { files: "", commands: ">", goto: ":" };
            set({ paletteOpen: true, paletteQuery: prefixes[mode] ?? "" });
        },

        closePalette() {
            set({ paletteOpen: false });
        },

        setPaletteQuery(value) {
            set({ paletteQuery: value });
        },

        // -------------------------------------------------
        // Small helpers used by panels and commands
        // -------------------------------------------------

        requestSearchFocus() {
            set(state => ({ searchFocus: state.searchFocus + 1 }));
        },

        collapseAllFolders() {
            set({ expanded: {} });
        },

        refreshFiles() {
            set(state => ({ fsVersion: state.fsVersion + 1 }));
        },

        refreshGit() {
            set(state => ({ gitVersion: state.gitVersion + 1 }));
        },

        // -------------------------------------------------
        // Output log
        // -------------------------------------------------

        appendOutput(channel, text, kind = "info") {

            if (!text) return;

            const line = {
                id: ++outputCounter,
                time: new Date().toLocaleTimeString([], { hour12: false }),
                channel,
                kind,
                text: String(text),
            };

            set(state => ({
                output: [...state.output.slice(-(MAX_OUTPUT - 1)), line],
            }));
        },

        clearOutput() {
            set({ output: [] });
        },

        // -------------------------------------------------
        // Right pane (Agent / Preview)
        // -------------------------------------------------

        setRightTab(tab) {
            set(tab === "preview" ? { rightTab: tab, agentOpen: true, mobilePane: "agent" } : { rightTab: "agent", agentExpanded: true, mobilePane: "agent" });
        },

        setAgentRunning(value) {
            set(state => ({ agentRunning: Boolean(value), agentExpanded: value ? true : state.agentExpanded }));
        },

        setAgentExpanded(value) {
            set({ agentExpanded: Boolean(value) });
        },

        setAgentWindow(agentWindow) {
            set({ agentWindow });
        },

        setPreference(key, value) {
            if (["agentMode", "agentModel", "uiMode", "layoutPreset", "runCommand"].includes(key)) set({ [key]: value });
        },

        applyLayout(preset) {
            const id = LAYOUT_PRESETS[preset] ? preset : "default";

            set({ ...LAYOUT_PRESETS[id].state, layoutPreset: id, layoutNonce: Date.now() });
        },

        reorderTabs(paths) {
            set(state => {
                const byPath = new Map(state.tabs.map(tab => [tab.path, tab]));
                const ordered = paths.map(path => byPath.get(path)).filter(Boolean);
                const rest = state.tabs.filter(tab => !paths.includes(tab.path));

                return { tabs: [...ordered, ...rest] };
            });
        },
    };
});