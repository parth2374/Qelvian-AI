"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, CornerDownLeft, Hash, Search } from "lucide-react";

import { getWorkspaceTree } from "@/lib/workspace";
import { useIdeStore } from "@/lib/ide-store";
import { fileIcon } from "./FileExplorer";
import { showSidebarView } from "./ActivityBar";

const MAX_ITEMS = 50;

function collectFiles(nodes, out = []) {
    for (const node of nodes || []) {
        if (node.type === "directory") {
            collectFiles(node.children, out);
        } else {
            out.push(node.path);
        }
    }

    return out;
}

function fuzzy(query, text) {
    const q = query.toLowerCase();
    const t = text.toLowerCase();
    const indexes = [];

    let score = 0;
    let from = 0;
    let streak = 0;

    for (const char of q) {
        const at = t.indexOf(char, from);

        if (at === -1) return null;

        const boundary = at === 0 || "/-_. ".includes(t[at - 1]);

        streak = indexes.length && at === from ? streak + 1 : 0;
        score += 1 + streak * 2 + (boundary ? 3 : 0);
        indexes.push(at);
        from = at + 1;
    }

    const base = t.slice(t.lastIndexOf("/") + 1);

    if (base.includes(q)) score += 8;

    return { score: score - text.length * 0.01, indexes };
}

function Marked({ text, indexes, offset = 0 }) {
    if (!indexes?.length) return text;

    const set = new Set(indexes.map(index => index - offset));

    return Array.from(text).map((char, index) => (
        set.has(index)
            ? <span key={index} className="text-sky-300">{char}</span>
            : char
    ));
}

export default function CommandPalette({ workspaceId }) {
    const open = useIdeStore(state => state.paletteOpen);
    const value = useIdeStore(state => state.paletteQuery);
    const fsVersion = useIdeStore(state => state.fsVersion);
    const recentFiles = useIdeStore(state => state.recentFiles);
    const activePath = useIdeStore(state => state.activePath);

    const setValue = useIdeStore(state => state.setPaletteQuery);
    const close = useIdeStore(state => state.closePalette);

    const [files, setFiles] = useState([]);
    const [selected, setSelected] = useState(0);

    const inputRef = useRef(null);
    const listRef = useRef(null);
    const loadedVersion = useRef(-1);

    const mode = value.startsWith(">") ? "commands" : value.startsWith(":") ? "goto" : "files";
    const text = mode === "files" ? value.trim() : value.slice(1).trim();

    useEffect(() => {
        if (!open || !workspaceId) return;
        if (loadedVersion.current === fsVersion) return;

        let cancelled = false;

        getWorkspaceTree(workspaceId)
            .then(data => {
                if (cancelled) return;

                loadedVersion.current = fsVersion;
                setFiles(collectFiles(data.tree?.children));
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [open, workspaceId, fsVersion]);

    useEffect(() => {
        if (open) setTimeout(() => inputRef.current?.focus(), 30);
    }, [open]);

    useEffect(() => {
        setSelected(0);
    }, [value, open]);

    const commands = useMemo(() => buildCommands(), []);

    const items = useMemo(() => {
        if (mode === "commands") {
            if (!text) return commands.map(command => ({ ...command, key: command.id }));

            return commands
                .map(command => ({ command, match: fuzzy(text, command.label) }))
                .filter(entry => entry.match)
                .sort((a, b) => b.match.score - a.match.score)
                .map(entry => ({ ...entry.command, key: entry.command.id, indexes: entry.match.indexes }));
        }

        if (mode === "goto") {
            const [lineText, columnText] = text.split(":");
            const line = parseInt(lineText, 10);
            const column = parseInt(columnText, 10) || 1;

            if (!activePath) {
                return [{ key: "goto", label: "Open a file first to go to a line", disabled: true }];
            }

            if (!line || line < 1) {
                return [{ key: "goto", label: "Type a line number, for example 42 or 42:8", disabled: true }];
            }

            return [{
                key: "goto",
                label: `Go to line ${line}${columnText ? `, column ${column}` : ""}`,
                run: () => useIdeStore.getState().openFile(activePath, { line, column }),
            }];
        }

        const toItem = (path, indexes) => ({
            key: path,
            path,
            indexes,
            run: () => useIdeStore.getState().openFile(path),
        });

        if (!text) {
            const known = new Set(files);

            return recentFiles.filter(path => known.has(path)).slice(0, 12).map(path => toItem(path));
        }

        return files
            .map(path => ({ path, match: fuzzy(text, path) }))
            .filter(entry => entry.match)
            .sort((a, b) => b.match.score - a.match.score)
            .slice(0, MAX_ITEMS)
            .map(entry => toItem(entry.path, entry.match.indexes));
    }, [mode, text, commands, files, recentFiles, activePath]);

    useEffect(() => {
        listRef.current?.querySelector("[data-active='true']")?.scrollIntoView({ block: "nearest" });
    }, [selected, items]);

    function run(item) {
        if (!item || item.disabled) return;

        if (item.keepOpen) {
            item.run();
            setTimeout(() => inputRef.current?.focus(), 0);
            return;
        }

        close();
        setTimeout(() => item.run?.(), 0);
    }

    function handleKeyDown(event) {
        if (event.key === "Escape") {
            event.preventDefault();
            close();
        } else if (event.key === "ArrowDown") {
            event.preventDefault();
            setSelected(index => (items.length ? (index + 1) % items.length : 0));
        } else if (event.key === "ArrowUp") {
            event.preventDefault();
            setSelected(index => (items.length ? (index - 1 + items.length) % items.length : 0));
        } else if (event.key === "Enter") {
            event.preventDefault();
            run(items[selected]);
        } else if (event.key === "Tab") {
            event.preventDefault();
        }
    }

    const placeholder = mode === "commands"
        ? "Type a command"
        : mode === "goto"
            ? "Line number, for example 42 or 42:8"
            : "Search files by name (type > for commands, : for line)";

    const listLabel = mode === "files" && !text && items.length ? "Recently opened" : "";

    return (
        <AnimatePresence>
            {open && (
                <motion.div
                    key="palette"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.12 }}
                    onMouseDown={event => event.target === event.currentTarget && close()}
                    className="fixed inset-0 z-60 flex items-start justify-center bg-black/50 px-3 pt-[12vh] backdrop-blur-[2px]"
                >
                    <motion.div
                        initial={{ opacity: 0, y: -14, scale: 0.98 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -10, scale: 0.98 }}
                        transition={{ type: "spring", stiffness: 420, damping: 32 }}
                        role="dialog"
                        aria-label="Command palette"
                        className="w-full max-w-140 overflow-hidden rounded-xl border border-white/10 bg-[#121215] shadow-2xl shadow-black/60"
                    >
                        <div className="flex items-center gap-2 border-b border-white/8 px-3">
                            {mode === "goto" ? <Hash size={14} className="text-zinc-500" /> : <Search size={14} className="text-zinc-500" />}

                            <input
                                ref={inputRef}
                                value={value}
                                onChange={event => setValue(event.target.value)}
                                onKeyDown={handleKeyDown}
                                placeholder={placeholder}
                                spellCheck={false}
                                autoComplete="off"
                                className="h-11 min-w-0 flex-1 bg-transparent text-sm text-zinc-100 outline-none placeholder:text-zinc-600"
                            />
                        </div>

                        <div ref={listRef} className="max-h-[50vh] overflow-y-auto py-1">

                            {listLabel && (
                                <p className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-600">{listLabel}</p>
                            )}

                            {!items.length && (
                                <p className="px-3 py-6 text-center text-xs text-zinc-600">
                                    {mode === "files" && !text ? "No recent files. Start typing to search." : "No matching results."}
                                </p>
                            )}

                            {items.map((item, index) => (
                                <PaletteRow
                                    key={item.key}
                                    item={item}
                                    active={index === selected}
                                    onHover={() => setSelected(index)}
                                    onRun={() => run(item)}
                                />
                            ))}

                        </div>

                        <div className="flex items-center gap-3 border-t border-white/8 px-3 py-1.5 text-[10px] text-zinc-600 max-sm:hidden">
                            <span>Up and Down to move</span>
                            <span className="flex items-center gap-1"><CornerDownLeft size={10} /> to select</span>
                            <span>Esc to close</span>
                        </div>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>
    );
}

function PaletteRow({ item, active, onHover, onRun }) {
    const base = {
        role: "option",
        "aria-selected": active,
        "data-active": active,
        onMouseMove: onHover,
        onClick: onRun,
    };

    const rowClass = `flex h-8 cursor-pointer items-center gap-2 px-3 text-xs transition-colors ${active ? "bg-sky-500/15 text-zinc-50" : "text-zinc-300"} ${item.disabled ? "cursor-default opacity-60" : ""}`;

    if (item.path) {
        const slash = item.path.lastIndexOf("/");
        const name = item.path.slice(slash + 1);
        const dir = slash === -1 ? "" : item.path.slice(0, slash);
        const [Icon, color] = fileIcon(name);

        return (
            <div {...base} className={rowClass}>
                <Icon size={14} className={`shrink-0 ${color}`} />
                <span className="truncate"><Marked text={name} indexes={item.indexes} offset={slash + 1} /></span>
                <span className="truncate text-[11px] text-zinc-600">{dir}</span>
            </div>
        );
    }

    return (
        <div {...base} className={rowClass}>
            <ChevronRight size={12} className={`shrink-0 transition-transform ${active ? "translate-x-0.5 text-sky-400" : "text-zinc-700"}`} />
            <span className="truncate"><Marked text={item.label} indexes={item.indexes} /></span>
            {item.shortcut && (
                <kbd className="ml-auto shrink-0 rounded border border-white/10 px-1.5 py-0.5 text-[10px] text-zinc-500">{item.shortcut}</kbd>
            )}
        </div>
    );
}

function buildCommands() {
    const store = () => useIdeStore.getState();

    function closeActive() {
        const state = store();
        const tab = state.tabs.find(item => item.path === state.activePath);

        if (!tab) return;

        if (tab.dirty) {
            state.notify("info", `${tab.name} has unsaved changes. Save it first or close it from its tab.`);
            return;
        }

        state.closeTabs([tab.path]);
    }

    return [
        { id: "save", label: "File: Save", shortcut: "Ctrl+S", run: () => store().activePath && store().saveFile(store().activePath) },
        { id: "save-all", label: "File: Save All", run: () => store().saveAll() },
        { id: "close-active", label: "File: Close Active Tab", run: closeActive },
        { id: "close-saved", label: "File: Close Saved Tabs", run: () => store().closeTabs(store().tabs.filter(tab => !tab.dirty).map(tab => tab.path)) },
        { id: "go-file", label: "Go to File...", shortcut: "Ctrl+P", keepOpen: true, run: () => store().setPaletteQuery("") },
        { id: "go-line", label: "Go to Line...", shortcut: "Ctrl+G", keepOpen: true, run: () => store().setPaletteQuery(":") },
        { id: "find", label: "Search: Find in Files", shortcut: "Ctrl+Shift+F", run: () => { showSidebarView("search"); store().requestSearchFocus(); } },
        { id: "view-explorer", label: "View: Show Explorer", shortcut: "Ctrl+Shift+E", run: () => showSidebarView("explorer") },
        { id: "view-git", label: "View: Show Source Control", shortcut: "Ctrl+Shift+G", run: () => showSidebarView("git") },
        { id: "toggle-sidebar", label: "View: Toggle Sidebar", shortcut: "Ctrl+B", run: () => store().toggleSidebar() },
        { id: "toggle-bottom", label: "View: Toggle Bottom Panel", shortcut: "Ctrl+J", run: () => store().toggleBottom() },
        { id: "toggle-agent", label: "View: Toggle Agent Panel", shortcut: "Ctrl+Alt+B", run: () => store().toggleAgent() },
        { id: "terminal", label: "View: Show Terminal", shortcut: "Ctrl+`", run: () => store().setBottomTab("terminal") },
        { id: "problems", label: "View: Show Problems", run: () => store().setBottomTab("problems") },
        { id: "output", label: "View: Show Output", run: () => store().setBottomTab("output") },
        { id: "refresh-files", label: "Explorer: Refresh", run: () => store().refreshFiles() },
        { id: "collapse-folders", label: "Explorer: Collapse All Folders", run: () => store().collapseAllFolders() },
        { id: "refresh-git", label: "Source Control: Refresh", run: () => store().refreshGit() },
        { id: "show-agent", label: "View: Show Agent", shortcut: "Ctrl+Alt+B", run: () => store().setRightTab("agent") },
        { id: "show-preview", label: "View: Show Preview", run: () => store().setRightTab("preview") },
        { id: "clear-chat", label: "Agent: Clear Chat", run: () => window.dispatchEvent(new CustomEvent("ide:clear-chat")) },
    ];
}