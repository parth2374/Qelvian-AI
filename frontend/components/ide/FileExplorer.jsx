"use client";

import {
    ChevronRight,
    ChevronsDownUp,
    Copy,
    Database,
    Ellipsis,
    File,
    FileCode,
    FileImage,
    FileJson,
    FilePlus,
    FileText,
    Folder,
    FolderOpen,
    FolderPlus,
    Lock,
    Package,
    Pencil,
    RefreshCw,
    Settings,
    Trash2,
    TriangleAlert,
    ChevronDown, ChevronsUp, Plus, Search
} from "lucide-react";

import {
    useCallback,
    useEffect,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from "react";

import { createPortal } from "react-dom";

import { getWorkspaceTree } from "@/lib/workspace";
import { isInside, useIdeStore } from "@/lib/ide-store";
import { fileIcon } from "./FileIcon";

export { fileIcon };

const INDENT = 12;
const BASE_PAD = 8;
const rowPad = depth => `calc(${BASE_PAD}px + ${depth} * var(--ide-indent))`;

function parentOf(path) {
    const index = path.lastIndexOf("/");
    return index === -1 ? "" : path.slice(0, index);
}

function joinPath(parent, name) {
    return parent ? `${parent}/${name}` : name;
}

function validateName(name, siblings, ignorePath) {
    if (!name) return "A name is required.";
    if (name === "." || name === "..") return "That name is not allowed.";
    if (/[\\/]/.test(name)) return "Names cannot contain / or \\.";
    if (name.length > 255) return "That name is too long.";

    const clash = siblings.some(
        item => item.name === name && item.path !== ignorePath
    );

    if (clash) return `"${name}" already exists in this folder.`;

    return null;
}

export const GIT_STYLE = {
    M: { label: "M", text: "text-amber-300", badge: "text-amber-400", title: "Modified" },
    A: { label: "A", text: "text-emerald-300", badge: "text-emerald-400", title: "Added" },
    U: { label: "U", text: "text-emerald-300", badge: "text-emerald-400", title: "Untracked" },
    D: { label: "D", text: "text-red-400", badge: "text-red-400", title: "Deleted" },
    R: { label: "R", text: "text-sky-300", badge: "text-sky-400", title: "Renamed" },
    C: { label: "!", text: "text-red-400", badge: "text-red-400", title: "Conflict" },
};

const GIT_PRIORITY = ["C", "D", "M", "A", "R", "U"];

export function normalizeGit(code) {
    if (code === "??") return "U";
    if (/U/.test(code) || code === "AA" || code === "DD") return "C";
    if (code.includes("D")) return "D";
    if (code.includes("R")) return "R";
    if (code.includes("A")) return "A";
    return "M";
}

function strongest(a, b) {
    if (!a) return b;
    return GIT_PRIORITY.indexOf(a) <= GIT_PRIORITY.indexOf(b) ? a : b;
}

function buildGitIndex(files) {
    const byPath = new Map();
    const folders = new Map();
    const untrackedDirs = new Set();

    for (const file of files || []) {
        let path = String(file.path || "");

        if (path.includes(" -> ")) path = path.split(" -> ").pop();

        path = path.replace(/^"|"$/g, "");

        const isDir = path.endsWith("/");
        path = path.replace(/\/+$/, "");

        if (!path) continue;

        const status = normalizeGit(String(file.status || "M"));

        byPath.set(path, status);

        if (isDir) untrackedDirs.add(path);

        let parent = parentOf(path);

        while (parent) {
            folders.set(parent, strongest(folders.get(parent), status));
            parent = parentOf(parent);
        }
    }

    return { byPath, folders, untrackedDirs };
}

function fileGitStatus(index, path) {
    const direct = index.byPath.get(path);

    if (direct) return direct;

    let parent = parentOf(path);

    while (parent) {
        if (index.untrackedDirs.has(parent)) return "U";
        parent = parentOf(parent);
    }

    return null;
}

function indexTree(tree) {
    const map = new Map();

    if (!tree) return map;

    map.set("", tree);

    const walk = nodes => {
        for (const node of nodes || []) {
            map.set(node.path, node);
            if (node.type === "directory") walk(node.children);
        }
    };

    walk(tree.children);

    return map;
}

function buildRows(tree, expanded, editing) {
    const rows = [];

    if (!tree) return rows;

    const pushCreate = (parentPath, depth) => {
        rows.push({
            kind: "create",
            key: `__create__${parentPath}`,
            depth,
            type: editing.type,
            parentPath,
        });
    };

    if (editing?.mode === "create" && editing.parentPath === "") {
        pushCreate("", 0);
    }

    const walk = (children, depth) => {
        for (const node of children || []) {
            rows.push({ kind: "node", key: node.path, node, depth });

            if (node.type === "directory" && expanded[node.path]) {
                if (
                    editing?.mode === "create" &&
                    editing.parentPath === node.path
                ) {
                    pushCreate(node.path, depth + 1);
                }

                walk(node.children, depth + 1);
            }
        }
    };

    walk(tree.children, 0);

    return rows;
}

export default function FileExplorer({ workspaceId }) {
    const expanded = useIdeStore(state => state.expanded);
    const activePath = useIdeStore(state => state.activePath);
    const fsVersion = useIdeStore(state => state.fsVersion);
    const gitFiles = useIdeStore(state => state.gitStatus?.files);

    const dirtyKey = useIdeStore(
        state => state.tabs
            .filter(tab => tab.dirty)
            .map(tab => tab.path)
            .join("\n")
    );

    const [tree, setTree] = useState(null);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState(null);

    const [selected, setSelected] = useState(null);
    const [editing, setEditing] = useState(null);
    const [menu, setMenu] = useState(null);
    const [confirm, setConfirm] = useState(null);
    const [dropTarget, setDropTarget] = useState(undefined);
    const [flash, setFlash] = useState(null);

    const containerRef = useRef(null);
    const loadedFor = useRef(null);
    const sequence = useRef(0);
    const dragSource = useRef(null);
    const flashTimer = useRef(null);

    const dirtySet = useMemo(
        () => new Set(dirtyKey ? dirtyKey.split("\n") : []),
        [dirtyKey]
    );

    const gitIndex = useMemo(
        () => buildGitIndex(gitFiles),
        [gitFiles]
    );

    const nodeMap = useMemo(() => indexTree(tree), [tree]);

    const rows = useMemo(
        () => buildRows(tree, expanded, editing),
        [tree, expanded, editing]
    );

    const navRows = useMemo(
        () => rows.filter(row => row.kind === "node"),
        [rows]
    );

    const load = useCallback(async (silent) => {
        if (!workspaceId) return;

        const current = ++sequence.current;

        if (silent) {
            setRefreshing(true);
        } else {
            setLoading(true);
        }

        try {
            const data = await getWorkspaceTree(workspaceId);

            if (current !== sequence.current) return;

            loadedFor.current = workspaceId;
            setTree(data.tree);
            setError(null);
        } catch (failure) {
            if (current !== sequence.current) return;

            setError(failure?.message || "Failed to load files.");
        } finally {
            if (current === sequence.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, [workspaceId]);

    useEffect(() => {
        if (!workspaceId) return;

        const first = loadedFor.current !== workspaceId;

        if (first) setTree(null);

        const timer = setTimeout(
            () => load(!first),
            first ? 0 : 120
        );

        return () => clearTimeout(timer);
    }, [workspaceId, fsVersion, load]);

    useEffect(() => {
        if (activePath) setSelected(activePath);
    }, [activePath]);

    useEffect(() => {
        if (!selected || !containerRef.current) return;
        if (typeof CSS === "undefined" || !CSS.escape) return;

        const element = containerRef.current.querySelector(
            `[data-path="${CSS.escape(selected)}"]`
        );

        element?.scrollIntoView({ block: "nearest" });
    }, [selected, rows.length]);

    useEffect(() => () => clearTimeout(flashTimer.current), []);

    function flashRow(path) {
        setFlash(path);
        clearTimeout(flashTimer.current);
        flashTimer.current = setTimeout(() => setFlash(null), 1300);
    }

    function ensureExpanded(path) {
        if (!path) return;

        useIdeStore.setState(state => ({
            expanded: { ...state.expanded, [path]: true },
        }));
    }

    function targetDirFor(node) {
        if (!node) return "";

        return node.type === "directory"
            ? node.path
            : parentOf(node.path);
    }

    function startCreate(type, node) {
        const parentPath = targetDirFor(node);

        ensureExpanded(parentPath);
        setMenu(null);
        setEditing({ mode: "create", type, parentPath });
    }

    function startRename(node) {
        if (!node) return;

        setMenu(null);
        setEditing({
            mode: "rename",
            path: node.path,
            name: node.name,
            type: node.type,
        });
    }

    function startDelete(node) {
        if (!node) return;

        setMenu(null);

        const unsaved = useIdeStore.getState().tabs.filter(
            tab => tab.dirty && isInside(tab.path, node.path)
        ).length;

        setConfirm({ node, unsaved });
    }

    async function runDelete() {
        const node = confirm?.node;

        setConfirm(null);

        if (!node) return;

        const result = await useIdeStore.getState().deleteEntry(node.path);

        if (result.ok) setSelected(null);
    }

    async function copyPath(node) {
        setMenu(null);

        try {
            await navigator.clipboard.writeText(node.path);

            useIdeStore.getState().notify("success", `Copied ${node.path}`);
        } catch {
            useIdeStore.getState().notify(
                "error",
                "Clipboard is not available in this browser."
            );
        }
    }

    function collapseAll() {
        useIdeStore.setState({ expanded: {} });
    }

    function siblingsOf(parentPath) {
        return nodeMap.get(parentPath)?.children || [];
    }

    async function submitEdit(rawName) {
        const current = editing;
        const name = rawName.trim();

        if (!current) return null;

        const store = useIdeStore.getState();

        if (current.mode === "create") {
            const problem = validateName(
                name,
                siblingsOf(current.parentPath),
                null
            );

            if (problem) return problem;

            const path = joinPath(current.parentPath, name);

            const result = await store.createEntry(
                path,
                current.type === "folder" ? "directory" : "file"
            );

            if (!result.ok) return result.error || "Could not create it.";

            setEditing(null);
            setSelected(path);
            flashRow(path);

            return null;
        }

        if (name === current.name) {
            setEditing(null);
            return null;
        }

        const parent = parentOf(current.path);

        const problem = validateName(
            name,
            siblingsOf(parent),
            current.path
        );

        if (problem) return problem;

        const newPath = joinPath(parent, name);
        const result = await store.renameEntry(current.path, newPath);

        if (!result.ok) return result.error || "Could not rename it.";

        setEditing(null);
        setSelected(newPath);
        flashRow(newPath);

        return null;
    }

    function openMenu(event, node, point) {
        event.preventDefault();
        event.stopPropagation();

        if (node) setSelected(node.path);

        setMenu({
            x: point?.x ?? event.clientX,
            y: point?.y ?? event.clientY,
            node,
        });
    }

    const menuItems = menu ? menu.items || buildMenuItems(menu.node) : [];

    function openList(event, items) {
        const rect = event.currentTarget.getBoundingClientRect();

        setMenu({ x: rect.left, y: rect.bottom + 4, items });
    }

    const headerActions = [
        { id: "search", label: "Search files", icon: Search, onClick: () => useIdeStore.getState().openPalette("files") },
        { id: "new", label: "New", icon: Plus, onClick: event => openList(event, [{ id: "file", label: "New File…", icon: FilePlus, onClick: () => startCreate("file", selectedNode) }, { id: "folder", label: "New Folder…", icon: FolderPlus, onClick: () => startCreate("folder", selectedNode) }]) },
        { id: "refresh", label: "Refresh", icon: RefreshCw, spin: loading || refreshing, onClick: () => load(true) },
        { id: "collapse", label: "Collapse All", icon: ChevronsUp, onClick: collapseAll },
    ];

    function buildMenuItems(node) {
        const items = [];

        if (node?.type === "file") {
            items.push({
                id: "open",
                label: "Open",
                icon: File,
                onClick: () => {
                    setMenu(null);
                    useIdeStore.getState().openFile(node.path);
                },
            });
            items.push("sep");
        }

        items.push(
            {
                id: "new-file",
                label: "New File…",
                icon: FilePlus,
                onClick: () => startCreate("file", node),
            },
            {
                id: "new-folder",
                label: "New Folder…",
                icon: FolderPlus,
                onClick: () => startCreate("folder", node),
            }
        );

        if (node) {
            items.push(
                "sep",
                {
                    id: "rename",
                    label: "Rename",
                    icon: Pencil,
                    shortcut: "F2",
                    onClick: () => startRename(node),
                },
                {
                    id: "delete",
                    label: "Delete",
                    icon: Trash2,
                    shortcut: "Del",
                    danger: true,
                    onClick: () => startDelete(node),
                },
                "sep",
                {
                    id: "copy",
                    label: "Copy Path",
                    icon: Copy,
                    onClick: () => copyPath(node),
                }
            );
        }

        items.push(
            "sep",
            {
                id: "refresh",
                label: "Refresh",
                icon: RefreshCw,
                onClick: () => {
                    setMenu(null);
                    load(true);
                },
            }
        );

        return items;
    }

    function handleKeyDown(event) {
        if (editing || menu || confirm) return;

        const tag = event.target?.tagName;

        if (tag === "INPUT" || tag === "BUTTON") return;

        const index = navRows.findIndex(row => row.node.path === selected);
        const row = index >= 0 ? navRows[index] : null;
        const node = row?.node;

        const select = target => {
            if (target) setSelected(target.node.path);
        };

        switch (event.key) {
            case "ArrowDown":
                event.preventDefault();
                select(navRows[Math.min(navRows.length - 1, index + 1)]);
                break;

            case "ArrowUp":
                event.preventDefault();
                select(navRows[Math.max(0, index - 1)]);
                break;

            case "Home":
                event.preventDefault();
                select(navRows[0]);
                break;

            case "End":
                event.preventDefault();
                select(navRows[navRows.length - 1]);
                break;

            case "ArrowRight":

                if (node?.type !== "directory") break;

                event.preventDefault();

                if (!expanded[node.path]) {
                    useIdeStore.getState().toggleFolder(node.path);
                } else {
                    const next = navRows[index + 1];
                    if (next && next.depth > row.depth) select(next);
                }

                break;

            case "ArrowLeft":

                if (!node) break;

                event.preventDefault();

                if (node.type === "directory" && expanded[node.path]) {
                    useIdeStore.getState().toggleFolder(node.path);
                } else {
                    const parent = parentOf(node.path);
                    if (parent) setSelected(parent);
                }

                break;

            case "Enter":

                if (!node) break;

                event.preventDefault();

                if (node.type === "directory") {
                    useIdeStore.getState().toggleFolder(node.path);
                } else {
                    useIdeStore.getState().openFile(node.path);
                }

                break;

            case "F2":

                if (!node) break;

                event.preventDefault();
                startRename(node);
                break;

            case "Delete":

                if (!node) break;

                event.preventDefault();
                startDelete(node);
                break;

            default:
                break;
        }
    }

    function canDrop(source, targetDir) {
        if (!source) return false;
        if (parentOf(source) === targetDir) return false;
        if (isInside(targetDir, source)) return false;

        return true;
    }

    function handleDragOver(event, targetDir) {
        if (!canDrop(dragSource.current, targetDir)) return;

        event.preventDefault();
        event.stopPropagation();
        event.dataTransfer.dropEffect = "move";

        setDropTarget(targetDir);
    }

    async function handleDrop(event, targetDir) {
        event.preventDefault();
        event.stopPropagation();

        const source = dragSource.current;

        dragSource.current = null;
        setDropTarget(undefined);

        if (!canDrop(source, targetDir)) return;

        const name = source.split("/").pop();
        const destination = joinPath(targetDir, name);

        if (siblingsOf(targetDir).some(item => item.name === name)) {
            useIdeStore.getState().notify(
                "error",
                `"${name}" already exists in that folder.`
            );
            return;
        }

        ensureExpanded(targetDir);

        const result = await useIdeStore
            .getState()
            .renameEntry(source, destination);

        if (result.ok) {
            setSelected(destination);
            flashRow(destination);
        }
    }

    function endDrag() {
        dragSource.current = null;
        setDropTarget(undefined);
    }

    const selectedNode = selected ? nodeMap.get(selected) : null;
    const isEmpty = tree && (tree.children || []).length === 0 && !editing;

    return (
        <aside className="flex h-full min-h-0 flex-col">
            <ExplorerHeader
                actions={headerActions}
                onTitle={event => openList(event, buildMenuItems(null).filter(item => item !== "sep"))}
                onMore={(event, hidden) => openList(event, hidden.map(action => ({ ...action, onClick: click => { setMenu(null); action.onClick(click); } })))}
            />
            {/* Tree */}

            <div
                ref={containerRef}
                role="tree"
                aria-label="Workspace files"
                tabIndex={0}
                onKeyDown={handleKeyDown}
                onContextMenu={event => openMenu(event, null)}
                onDragOver={event => handleDragOver(event, "")}
                onDrop={event => handleDrop(event, "")}
                onDragLeave={event => {
                    if (!event.currentTarget.contains(event.relatedTarget)) {
                        setDropTarget(undefined);
                    }
                }}
                className={`min-h-0 flex-1 overflow-y-auto overflow-x-hidden py-1.5 outline-none transition-shadow duration-150
                    ${dropTarget === ""
                        ? "shadow-[inset_0_0_0_1px_rgba(198,241,53,0.45)]"
                        : ""}
                `}
            >
                {loading && !tree && <TreeSkeleton />}

                {error && (
                    <div className="mx-3 my-3 animate-in fade-in-0 rounded-md border border-red-500/20 bg-red-500/6 p-3">
                        <p className="text-[11px] leading-5 text-red-300/80">
                            {error}
                        </p>
                        <button
                            type="button"
                            onClick={() => load(false)}
                            className="mt-2 rounded border border-white/10 px-2 py-1 text-[11px] text-zinc-300 transition hover:bg-white/6"
                        >
                            Retry
                        </button>
                    </div>
                )}

                {isEmpty && !error && (
                    <div className="flex animate-in fade-in-0 zoom-in-95 flex-col items-center gap-3 px-4 py-10 text-center duration-300">
                        <FolderOpen size={26} className="text-zinc-700" />
                        <p className="text-[12px] text-zinc-500">
                            This workspace has no files yet.
                        </p>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={() => startCreate("file", null)}
                                className="rounded border border-white/10 px-2.5 py-1 text-[11px] text-zinc-300 transition hover:bg-white/6"
                            >
                                New File
                            </button>
                            <button
                                type="button"
                                onClick={() => startCreate("folder", null)}
                                className="rounded border border-white/10 px-2.5 py-1 text-[11px] text-zinc-300 transition hover:bg-white/6"
                            >
                                New Folder
                            </button>
                        </div>
                    </div>
                )}

                {tree && (
                    <div className="flex min-h-full flex-col">
                        <div>
                            {rows.map(row => {
                                if (row.kind === "create") {
                                    return (
                                        <CreateRow
                                            key={row.key}
                                            row={row}
                                            onSubmit={submitEdit}
                                            onCancel={() => setEditing(null)}
                                        />
                                    );
                                }

                                const { node, depth } = row;
                                const isFolder = node.type === "directory";
                                const isRenaming = editing?.mode === "rename" &&
                                    editing.path === node.path;

                                const status = isFolder
                                    ? gitIndex.folders.get(node.path) ||
                                      fileGitStatus(gitIndex, node.path)
                                    : fileGitStatus(gitIndex, node.path);

                                return (
                                    <TreeRow
                                        key={row.key}
                                        node={node}
                                        depth={depth}
                                        isFolder={isFolder}
                                        isOpen={Boolean(expanded[node.path])}
                                        isSelected={selected === node.path}
                                        isActive={activePath === node.path}
                                        isDirty={dirtySet.has(node.path)}
                                        isDropTarget={
                                            isFolder && dropTarget === node.path
                                        }
                                        isFlashing={flash === node.path}
                                        isRenaming={isRenaming}
                                        status={status}
                                        onSelect={() => {
                                            setSelected(node.path);
                                            containerRef.current?.focus({
                                                preventScroll: true,
                                            });
                                        }}
                                        onActivate={() => {
                                            if (isFolder) {
                                                useIdeStore
                                                    .getState()
                                                    .toggleFolder(node.path);
                                            } else {
                                                useIdeStore
                                                    .getState()
                                                    .openFile(node.path);
                                            }
                                        }}
                                        onMenu={(event, point) =>
                                            openMenu(event, node, point)
                                        }
                                        onSubmitRename={submitEdit}
                                        onCancelRename={() => setEditing(null)}
                                        onDragStart={event => {
                                            dragSource.current = node.path;
                                            event.dataTransfer.effectAllowed = "move";
                                            event.dataTransfer.setData(
                                                "text/plain",
                                                node.path
                                            );
                                        }}
                                        onDragEnd={endDrag}
                                        onDragOver={event =>
                                            handleDragOver(
                                                event,
                                                isFolder
                                                    ? node.path
                                                    : parentOf(node.path)
                                            )
                                        }
                                        onDrop={event =>
                                            handleDrop(
                                                event,
                                                isFolder
                                                    ? node.path
                                                    : parentOf(node.path)
                                            )
                                        }
                                    />
                                );
                            })}
                        </div>
                        {/* Empty space: right-click and drop target for the root */}
                        <div className="min-h-10 flex-1" />
                    </div>
                )}
            </div>
            {menu && (
                <ContextMenu
                    x={menu.x}
                    y={menu.y}
                    items={menuItems}
                    onClose={() => setMenu(null)}
                />
            )}

            {confirm && (
                <ConfirmDialog
                    node={confirm.node}
                    unsaved={confirm.unsaved}
                    onCancel={() => setConfirm(null)}
                    onConfirm={runDelete}
                />
            )}
        </aside>
    );
}

function ExplorerHeader({ actions, onTitle, onMore }) {
    const hostRef = useRef(null);
    const titleRef = useRef(null);
    const zoom = useIdeStore(state => state.zoom);
    const [capacity, setCapacity] = useState(4);

    useEffect(() => {
        const host = hostRef.current;

        if (!host) return;

        const measure = () => host.clientWidth && setCapacity(Math.max(1, Math.floor((host.clientWidth - titleRef.current.offsetWidth - 20) / (26 * zoom / 100))));
        const observer = new ResizeObserver(measure);

        observer.observe(host);

        return () => observer.disconnect();
    }, [zoom]);

    const overflow = actions.length > capacity;
    const shown = overflow ? actions.slice(0, capacity - 1) : actions;

    return (
        <div ref={hostRef} className="qv-explorer-head">
            <button ref={titleRef} type="button" onClick={onTitle} className="qv-btn px-1.5 font-semibold text-(--qv-text)!">
                Project
                <ChevronDown className="h-3.5 w-3.5 text-(--qv-muted)" />
            </button>
            <div className="ml-auto flex items-center gap-0.5">
                {shown.map(action => (
                    <button key={action.id} type="button" title={action.label} aria-label={action.label} onClick={action.onClick} className="qv-btn qv-head-btn">
                        <action.icon className={`h-(--ide-icon) w-(--ide-icon) ${action.spin ? "animate-spin" : ""}`} strokeWidth={1.6} />
                    </button>
                ))}
                {overflow && (
                    <button type="button" title="More actions" aria-label="More actions" onClick={event => onMore(event, actions.slice(shown.length))} className="qv-btn qv-head-btn">
                        <Ellipsis className="h-(--ide-icon) w-(--ide-icon)" />
                    </button>
                )}
            </div>
        </div>
    );
}

function TreeSkeleton() {
    const widths = [62, 48, 74, 55, 68, 44, 58, 70];

    return (
        <div className="space-y-2 px-3 py-2" aria-hidden="true">
            {widths.map((width, index) => (
                <div
                    key={index}
                    className="flex animate-pulse items-center gap-2"
                    style={{
                        paddingLeft: (index % 3) * INDENT,
                        animationDelay: `${index * 80}ms`,
                    }}
                >
                    <div className="h-3 w-3 rounded-sm bg-white/6" />
                    <div
                        className="h-2.5 rounded bg-white/6"
                        style={{ width: `${width}%` }}
                    />
                </div>
            ))}
        </div>
    );
}

function TreeRow({
    node,
    depth,
    isFolder,
    isOpen,
    isSelected,
    isActive,
    isDirty,
    isDropTarget,
    isFlashing,
    isRenaming,
    status,
    onSelect,
    onActivate,
    onMenu,
    onSubmitRename,
    onCancelRename,
    onDragStart,
    onDragEnd,
    onDragOver,
    onDrop,
}) {
    const pressTimer = useRef(null);
    const suppressClick = useRef(false);

    const git = status ? GIT_STYLE[status] : null;

    const [Icon, iconColor] = isFolder ? [Folder, "text-(--qv-muted)"] : fileIcon(node.name);

    function cancelPress() {
        clearTimeout(pressTimer.current);
    }

    function handleTouchStart(event) {
        const touch = event.touches[0];

        if (!touch) return;

        const point = { x: touch.clientX, y: touch.clientY };

        cancelPress();

        pressTimer.current = setTimeout(() => {
            suppressClick.current = true;
            setTimeout(() => { suppressClick.current = false; }, 500);
            onMenu(
                { preventDefault() {}, stopPropagation() {} },
                point
            );
        }, 500);
    }

    useEffect(() => cancelPress, []);

    const nameColor = git
        ? git.text
        : isActive || isSelected
            ? "text-zinc-100"
            : "text-(--qv-text)";

    return (
        <div
            role="treeitem"
            aria-expanded={isFolder ? isOpen : undefined}
            aria-selected={isSelected}
            data-path={node.path}
            draggable={!isRenaming}
            onDragStart={onDragStart}
            onDragEnd={onDragEnd}
            onDragOver={onDragOver}
            onDrop={onDrop}
            onClick={() => {
                if (suppressClick.current) return;
                onSelect();
                onActivate();
            }}
            onContextMenu={event => onMenu(event)}
            onTouchStart={handleTouchStart}
            onTouchMove={cancelPress}
            onTouchEnd={cancelPress}
            onTouchCancel={cancelPress}
            style={{ paddingLeft: rowPad(depth) }}
            className={`group qv-tree-row cursor-pointer animate-in fade-in-0 slide-in-from-left-2 duration-200 ${isSelected ? "bg-(--qv-row-active)" : "hover:bg-(--qv-row-hover)"} ${isDropTarget ? "outline -outline-offset-1 outline-sky-400/60" : ""} ${isFlashing ? "ide-flash" : ""}`}
        >
            {Array.from({ length: depth }).map((_, index) => (
                <span key={index} aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-px bg-white/8" style={{ left: `calc(${rowPad(index)} + var(--ide-icon) / 2)` }} />
            ))}
            {isFolder ? <ChevronRight className={`h-(--ide-icon) w-(--ide-icon) shrink-0 text-(--qv-muted) transition-transform duration-200 ${isOpen ? "rotate-90" : ""}`} strokeWidth={1.5} /> : <span className="w-(--ide-icon) shrink-0" />}
            <Icon className={`h-(--ide-icon) w-(--ide-icon) shrink-0 transition-transform duration-200 group-hover:scale-115 ${iconColor}`} strokeWidth={1.5} />
            {isRenaming ? (
                <InlineInput
                    defaultValue={node.name}
                    selectBaseName={!isFolder}
                    onSubmit={onSubmitRename}
                    onCancel={onCancelRename}
                />
            ) : (
                <>
                    <span
                        className={`min-w-0 flex-1 truncate transition-colors
                            ${nameColor}
                            ${status === "D" ? "line-through" : ""}
                        `}
                        title={node.path}
                    >
                        {node.name}
                    </span>
                    {isDirty && (
                        <span
                            title="Unsaved changes"
                            className="h-1.5 w-1.5 shrink-0 animate-in zoom-in-50 rounded-full bg-sky-400"
                        />
                    )}

                    {git && !isFolder && (
                        <span
                            title={git.title}
                            className={`w-3 shrink-0 text-center text-[10px] font-semibold ${git.badge}`}
                        >
                            {git.label}
                        </span>
                    )}

                    {git && isFolder && (
                        <span
                            title="Contains changes"
                            className={`h-1.5 w-1.5 shrink-0 rounded-full bg-current ${git.badge}`}
                        />
                    )}

                    <button
                        type="button"
                        aria-label={`Actions for ${node.name}`}
                        onClick={event => {
                            event.stopPropagation();
                            const rect = event.currentTarget.getBoundingClientRect();
                            onMenu(event, { x: rect.left, y: rect.bottom + 2 });
                        }}
                        className="flex h-5 w-5 shrink-0 items-center justify-center rounded text-zinc-500 opacity-0 transition hover:bg-white/8 hover:text-zinc-200 focus-visible:opacity-100 group-hover:opacity-100 max-lg:h-7 max-lg:w-7 max-lg:opacity-100"
                    >
                        <Ellipsis size={13} />
                    </button>
                </>
            )}
        </div>
    );
}

function CreateRow({ row, onSubmit, onCancel }) {
    const Icon = row.type === "folder" ? Folder : File;

    return (
        <div
            style={{ paddingLeft: rowPad(row.depth) }}
            className="qv-tree-row animate-in fade-in-0 slide-in-from-top-1 duration-150"
        >
            <span className="w-3.25 shrink-0" />
            <Icon size={14} className="shrink-0 text-zinc-500" />
            <InlineInput
                defaultValue=""
                placeholder={
                    row.type === "folder" ? "folder name" : "file name"
                }
                onSubmit={onSubmit}
                onCancel={onCancel}
            />
        </div>
    );
}

function InlineInput({
    defaultValue,
    placeholder,
    selectBaseName = false,
    onSubmit,
    onCancel,
}) {
    const inputRef = useRef(null);
    const finished = useRef(false);
    const busyRef = useRef(false);

    const [value, setValue] = useState(defaultValue);
    const [error, setError] = useState(null);

    useEffect(() => {
        const timer = setTimeout(() => {
            const input = inputRef.current;

            if (!input) return;

            input.focus();

            const dot = defaultValue.lastIndexOf(".");

            input.setSelectionRange(
                0,
                selectBaseName && dot > 0 ? dot : defaultValue.length
            );
        }, 0);

        return () => clearTimeout(timer);
    }, [defaultValue, selectBaseName]);

    async function submit() {
        if (busyRef.current || finished.current) return;

        if (!value.trim()) {
            finished.current = true;
            onCancel();
            return;
        }

        busyRef.current = true;

        const problem = await onSubmit(value);

        busyRef.current = false;

        if (problem) {
            setError(problem);
            inputRef.current?.focus();
        } else {
            finished.current = true;
        }
    }

    function cancel() {
        if (finished.current || busyRef.current) return;

        finished.current = true;
        onCancel();
    }

    return (
        <div className="relative min-w-0 flex-1">
            <input
                ref={inputRef}
                value={value}
                placeholder={placeholder}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
                onClick={event => event.stopPropagation()}
                onChange={event => {
                    setValue(event.target.value);
                    setError(null);
                }}
                onKeyDown={event => {
                    event.stopPropagation();

                    if (event.key === "Enter") {
                        event.preventDefault();
                        submit();
                    }

                    if (event.key === "Escape") {
                        event.preventDefault();
                        cancel();
                    }
                }}
                onBlur={cancel}
                className={`h-4.5 w-full rounded-sm border bg-[#141416] px-1 text-[12px] text-zinc-100 outline-none placeholder:text-zinc-600 max-lg:h-6 max-lg:text-[13px]
                    ${error
                        ? "border-red-500/70"
                        : "border-[#c6f135]/50"}
                `}
            />
            {error && (
                <div className="absolute left-0 top-full z-30 mt-0.5 w-max max-w-55 animate-in fade-in-0 slide-in-from-top-1 rounded-sm border border-red-500/40 bg-[#1a0d0d] px-2 py-1 text-[11px] leading-4 text-red-300 shadow-lg duration-150">
                    {error}
                </div>
            )}
        </div>
    );
}

function ContextMenu({ x, y, items, onClose }) {
    const ref = useRef(null);
    const openedAt = useRef(Date.now());
    const [position, setPosition] = useState({ left: x, top: y });

    useLayoutEffect(() => {
        const element = ref.current;

        if (!element) return;

        const margin = 8;
        const { width, height } = element.getBoundingClientRect();

        setPosition({
            left: Math.max(
                margin,
                Math.min(x, window.innerWidth - width - margin)
            ),
            top: Math.max(
                margin,
                Math.min(y, window.innerHeight - height - margin)
            ),
        });

        element.querySelector("button")?.focus({ preventScroll: true });
    }, [x, y, items.length]);

    useEffect(() => {
        function handleKey(event) {
            if (event.key === "Escape") {
                event.preventDefault();
                onClose();
                return;
            }

            if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;

            event.preventDefault();

            const buttons = Array.from(
                ref.current?.querySelectorAll("button") || []
            );

            if (!buttons.length) return;

            const index = buttons.indexOf(document.activeElement);
            const step = event.key === "ArrowDown" ? 1 : -1;

            buttons[(index + step + buttons.length) % buttons.length].focus();
        }

        window.addEventListener("keydown", handleKey, true);
        window.addEventListener("resize", onClose);
        window.addEventListener("blur", onClose);

        return () => {
            window.removeEventListener("keydown", handleKey, true);
            window.removeEventListener("resize", onClose);
            window.removeEventListener("blur", onClose);
        };
    }, [onClose]);
    
    function closeFromBackdrop() {
        if (Date.now() - openedAt.current < 350) return;
        onClose();
    }

    return createPortal(
        <div
            className="fixed inset-0 z-90"
            onMouseDown={closeFromBackdrop}
            onContextMenu={event => {
                event.preventDefault();
                closeFromBackdrop();
            }}
            onTouchStart={closeFromBackdrop}
        >
            <div
                ref={ref}
                role="menu"
                onMouseDown={event => event.stopPropagation()}
                onTouchStart={event => event.stopPropagation()}
                onContextMenu={event => event.preventDefault()}
                style={{ left: position.left, top: position.top }}
                className="fixed min-w-47.5 max-w-[calc(100vw-16px)] origin-top-left animate-in fade-in-0 zoom-in-95 duration-100 rounded-md border border-white/10 bg-[#111113] p-1 shadow-2xl shadow-black/60"
            >
                {items.map((item, index) =>
                    item === "sep" ? (
                        <div
                            key={`sep-${index}`}
                            className="my-1 h-px bg-white/[0.07]"
                        />
                    ) : (
                        <button
                            key={item.id}
                            type="button"
                            role="menuitem"
                            onClick={item.onClick}
                            className={`flex w-full items-center gap-2.5 rounded px-2.5 py-1.5 text-left text-[12px] outline-none transition-colors max-lg:py-2.5 max-lg:text-[13px]
                                ${item.danger
                                    ? "text-red-300 hover:bg-red-500/15 focus:bg-red-500/15"
                                    : "text-zinc-300 hover:bg-white/[0.07] focus:bg-white/[0.07]"}
                            `}
                        >
                            <item.icon size={14} className="shrink-0 opacity-70" />
                            <span className="flex-1">{item.label}</span>
                            {item.shortcut && (
                                <span className="text-[10px] text-zinc-600 max-lg:hidden">
                                    {item.shortcut}
                                </span>
                            )}
                        </button>
                    )
                )}
            </div>
        </div>,
        document.querySelector(".qv-ide") || document.body
    );
}

function ConfirmDialog({ node, unsaved, onCancel, onConfirm }) {
    const cancelRef = useRef(null);
    const isFolder = node.type === "directory";

    useEffect(() => {
        cancelRef.current?.focus();

        function handleKey(event) {
            if (event.key === "Escape") onCancel();
        }

        window.addEventListener("keydown", handleKey);

        return () => window.removeEventListener("keydown", handleKey);
    }, [onCancel]);

    return createPortal(
        <div
            className="fixed inset-0 z-95 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm animate-in fade-in-0 duration-150"
            onMouseDown={onCancel}
        >
            <div
                role="alertdialog"
                aria-modal="true"
                onMouseDown={event => event.stopPropagation()}
                className="w-full max-w-sm animate-in zoom-in-95 slide-in-from-bottom-2 rounded-lg border border-white/10 bg-[#111113] p-4 shadow-2xl duration-200"
            >
                <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-red-500/10 text-red-400">
                        <TriangleAlert size={16} />
                    </div>
                    <div className="min-w-0">
                        <h3 className="text-[13px] font-medium text-zinc-100">
                            Delete {isFolder ? "folder" : "file"}?
                        </h3>
                        <p className="mt-1 wrap-break-word text-[12px] leading-5 text-zinc-400">
                            <span className="text-zinc-200">{node.path}</span>
                            {isFolder
                                ? " and everything inside it will be deleted."
                                : " will be deleted."}
                        </p>
                        {unsaved > 0 && (
                            <p className="mt-2 text-[12px] leading-5 text-amber-300">
                                {unsaved === 1
                                    ? "1 open file has unsaved changes that will be lost."
                                    : `${unsaved} open files have unsaved changes that will be lost.`}
                            </p>
                        )}
                    </div>
                </div>
                <div className="mt-4 flex justify-end gap-2">
                    <button
                        ref={cancelRef}
                        type="button"
                        onClick={onCancel}
                        className="rounded-md border border-white/10 px-3 py-1.5 text-[12px] text-zinc-300 outline-none transition hover:bg-white/6 focus-visible:ring-1 focus-visible:ring-white/30"
                    >
                        Cancel
                    </button>
                    <button
                        type="button"
                        onClick={onConfirm}
                        className="rounded-md bg-red-500/90 px-3 py-1.5 text-[12px] font-medium text-white outline-none transition hover:bg-red-500 focus-visible:ring-1 focus-visible:ring-red-300 active:scale-95"
                    >
                        Delete
                    </button>
                </div>
            </div>
        </div>,
        document.querySelector(".qv-ide") || document.body
    );
}