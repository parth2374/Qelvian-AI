"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
    Check,
    ChevronRight,
    Copy,
    ExternalLink,
    FolderSearch,
    GitBranch,
    GitPullRequest,
    RefreshCw,
    X,
} from "lucide-react";

import { useIdeStore } from "@/lib/ide-store";
import { GIT_STYLE, fileIcon, normalizeGit } from "./FileExplorer";
import { showSidebarView } from "./ActivityBar";
import MergeAllDialog from "./MergeAllDialog";

const GROUPS = [
    { id: "conflicts", label: "Merge Conflicts", match: status => status === "C" },
    { id: "changes", label: "Changes", match: status => status !== "C" && status !== "U" },
    { id: "untracked", label: "Untracked", match: status => status === "U" },
];

function parseEntries(files) {
    const entries = [];

    for (const file of files || []) {
        let path = String(file.path || "");
        let from = null;

        if (path.includes(" -> ")) {
            const parts = path.split(" -> ");
            from = parts[0];
            path = parts[parts.length - 1];
        }

        path = path.replace(/^"|"$/g, "");

        const isDir = path.endsWith("/");

        path = path.replace(/\/+$/, "");

        if (!path) continue;

        const slash = path.lastIndexOf("/");

        entries.push({
            path,
            from,
            isDir,
            name: slash === -1 ? path : path.slice(slash + 1),
            dir: slash === -1 ? "" : path.slice(0, slash),
            status: normalizeGit(String(file.status || "M")),
        });
    }

    return entries.sort((a, b) => a.path.localeCompare(b.path));
}

export default function SourceControlPanel() {
    const gitStatus = useIdeStore(state => state.gitStatus);
    const activePath = useIdeStore(state => state.activePath);

    const [filter, setFilter] = useState("");
    const [collapsed, setCollapsed] = useState({});
    const [refreshing, setRefreshing] = useState(false);
    const [mergeOpen, setMergeOpen] = useState(false);

    const entries = useMemo(() => parseEntries(gitStatus?.files), [gitStatus]);

    const visible = useMemo(() => {
        const needle = filter.trim().toLowerCase();

        if (!needle) return entries;

        return entries.filter(item => item.path.toLowerCase().includes(needle));
    }, [entries, filter]);

    const counts = useMemo(() => {
        const result = {};

        for (const item of entries) {
            result[item.status] = (result[item.status] || 0) + 1;
        }

        return result;
    }, [entries]);

    function refresh() {
        setRefreshing(true);
        useIdeStore.getState().refreshGit();
        setTimeout(() => setRefreshing(false), 700);
    }

    function openItem(item) {
        const state = useIdeStore.getState();

        if (item.isDir) {
            showSidebarView("explorer");
            state.revealInTree(`${item.path}/x`);
            useIdeStore.setState(current => ({
                expanded: { ...current.expanded, [item.path]: true },
            }));
            return;
        }

        if (item.status === "D") {
            state.notify("info", `${item.name} was deleted, so there is nothing to open.`);
            return;
        }

        state.openFile(item.path);
    }

    function revealItem(item) {
        const state = useIdeStore.getState();

        showSidebarView("explorer");
        state.revealInTree(item.isDir ? `${item.path}/x` : item.path);
    }

    async function copyPath(item) {
        try {
            await navigator.clipboard.writeText(item.path);
            useIdeStore.getState().notify("success", "Path copied.");
        } catch {
            useIdeStore.getState().notify("error", "Could not copy the path.");
        }
    }

    return (
        <div className="qv-panel flex h-full flex-col">

            <div className="qv-explorer-head justify-between">
                <span className="truncate px-1.5 font-semibold">
                    Source Control
                </span>

                <div className="flex items-center gap-1">
                    <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        onClick={() => setMergeOpen(true)}
                        title="Merge all pull requests"
                        aria-label="Merge all pull requests"
                        className="qv-btn qv-head-btn text-emerald-300"
                    >
                        <GitPullRequest size={13} />
                    </motion.button>

                    <motion.button
                        type="button"
                        whileTap={{ scale: 0.88 }}
                        onClick={refresh}
                        title="Refresh"
                        aria-label="Refresh source control"
                        className="qv-btn qv-head-btn"
                    >
                        <RefreshCw size={13} className={refreshing ? "animate-spin" : ""} />
                    </motion.button>
                </div>
            </div>

            <div className="qv-field gap-2">

                <div className="flex items-center gap-2 rounded-md border border-white/8 bg-white/3 px-2 py-1.5">
                    <GitBranch size={13} className="shrink-0 text-sky-400" />
                    <span className="truncate">
                        {gitStatus?.branch || (gitStatus ? "No branch" : "Loading...")}
                    </span>
                    <span className="qv-narrow-hide ml-auto shrink-0 text-(length:--ide-ui-sm) text-(--qv-muted)">
                        {entries.length} {entries.length === 1 ? "change" : "changes"}
                    </span>
                </div>

                {entries.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                        {Object.entries(counts).map(([status, count]) => (
                            <span
                                key={status}
                                title={GIT_STYLE[status]?.title}
                                className={`rounded-full bg-white/5 px-2 py-0.5 text-[10px] ${GIT_STYLE[status]?.text}`}
                            >
                                {GIT_STYLE[status]?.title} {count}
                            </span>
                        ))}
                    </div>
                )}

                {entries.length > 4 && (
                    <div className="qv-field focus-within:border-sky-500/60">
                        <input
                            value={filter}
                            onChange={event => setFilter(event.target.value)}
                            placeholder="Filter changed files"
                            spellCheck={false}
                            className="qv-field-input"
                        />
                        {filter && (
                            <button type="button" onClick={() => setFilter("")} aria-label="Clear filter" className="text-zinc-500 hover:text-zinc-200">
                                <X size={12} />
                            </button>
                        )}
                    </div>
                )}

            </div>

            <div className="min-h-0 flex-1 overflow-y-auto pb-3">

                {!gitStatus && (
                    <div className="space-y-1.5 px-3 pt-2">
                        {[0, 1, 2, 3].map(item => (
                            <div key={item} className="h-5 animate-pulse rounded bg-white/5" style={{ width: `${90 - item * 12}%` }} />
                        ))}
                    </div>
                )}

                {gitStatus && entries.length === 0 && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        className="flex flex-col items-center gap-2 px-6 pt-10 text-center"
                    >
                        <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.1 }}
                            className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400"
                        >
                            <Check size={20} />
                        </motion.div>
                        <p className="text-xs font-medium text-zinc-300">Working tree clean</p>
                        <p className="text-[11px] text-zinc-600">Edits made by you or the agent will show up here.</p>
                    </motion.div>
                )}

                {GROUPS.map(group => {
                    const items = visible.filter(item => group.match(item.status));

                    if (!items.length) return null;

                    const closed = Boolean(collapsed[group.id]);

                    return (
                        <div key={group.id}>

                            <button
                                type="button"
                                onClick={() => setCollapsed(value => ({ ...value, [group.id]: !value[group.id] }))}
                                className="qv-tree-row pl-1 text-left font-semibold text-(--qv-muted) hover:bg-(--qv-row-hover)"
                            >
                                <ChevronRight size={12} className={`transition-transform duration-150 ${closed ? "" : "rotate-90"}`} />
                                {group.label}
                                <span className="ml-auto rounded-full bg-white/8 px-1.5 text-[10px] text-zinc-400">{items.length}</span>
                            </button>

                            <AnimatePresence initial={false}>
                                {!closed && (
                                    <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: "auto", opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{ duration: 0.18, ease: "easeOut" }}
                                        className="overflow-hidden"
                                    >
                                        {items.map(item => (
                                            <ChangeRow
                                                key={item.path}
                                                item={item}
                                                active={item.path === activePath}
                                                onOpen={() => openItem(item)}
                                                onReveal={() => revealItem(item)}
                                                onCopy={() => copyPath(item)}
                                            />
                                        ))}
                                    </motion.div>
                                )}
                            </AnimatePresence>

                        </div>
                    );
                })}

            </div>

            <MergeAllDialog open={mergeOpen} onClose={() => setMergeOpen(false)} />
        </div>
    );
}

function ChangeRow({ item, active, onOpen, onReveal, onCopy }) {
    const style = GIT_STYLE[item.status] || GIT_STYLE.M;
    const [Icon, color] = fileIcon(item.name);
    const deleted = item.status === "D";

    return (
        <motion.div
            layout="position"
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            role="button"
            tabIndex={0}
            onClick={onOpen}
            onKeyDown={event => event.key === "Enter" && onOpen()}
            title={item.from ? `${item.from} -> ${item.path}` : item.path}
            className={`group qv-tree-row cursor-pointer pl-7 hover:bg-(--qv-row-hover) ${active ? "bg-(--qv-row-active)" : ""}`}
        >
            <Icon size={13} className={`shrink-0 ${color}`} />

            <span className={`truncate text-xs ${style.text} ${deleted ? "line-through" : ""}`}>
                {item.name}
            </span>

            <span className="qv-narrow-hide min-w-0 flex-1 truncate text-(length:--ide-ui-sm) text-(--qv-text-dim)">{item.dir}</span>

            <span className="hidden shrink-0 items-center gap-0.5 group-hover:flex max-lg:flex">
                <span className="qv-narrow-off"><RowAction label="Open file" onClick={onOpen}><ExternalLink size={12} /></RowAction></span>
                <RowAction label="Reveal in explorer" onClick={onReveal}><FolderSearch size={12} /></RowAction>
                <RowAction label="Copy path" onClick={onCopy}><Copy size={12} /></RowAction>
            </span>

            <span title={style.title} className={`w-3 shrink-0 text-center font-mono text-[11px] font-semibold ${style.badge}`}>
                {style.label}
            </span>
        </motion.div>
    );
}

function RowAction({ label, onClick, children }) {
    return (
        <button
            type="button"
            title={label}
            aria-label={label}
            onClick={event => {
                event.stopPropagation();
                onClick();
            }}
            className="flex h-5 w-5 items-center justify-center rounded text-zinc-500 transition-colors hover:bg-white/10 hover:text-zinc-100"
        >
            {children}
        </button>
    );
}