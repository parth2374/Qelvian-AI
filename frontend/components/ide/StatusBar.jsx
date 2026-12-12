"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery } from "convex/react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, CircleAlert, GitBranch, Info, PanelLeft, SquareTerminal } from "lucide-react";

import FileIcon from "./FileIcon";
import { api } from "@/convex/_generated/api";
import { useIdeStore } from "@/lib/ide-store";

const LANGUAGES = {
    js: "JavaScript", jsx: "JavaScript React", mjs: "JavaScript", ts: "TypeScript", tsx: "TypeScript React",
    json: "JSON", py: "Python", md: "Markdown", css: "CSS", scss: "SCSS", html: "HTML", yml: "YAML", yaml: "YAML",
    sh: "Shell", go: "Go", rs: "Rust", java: "Java", c: "C", cpp: "C++", sql: "SQL", toml: "TOML", txt: "Plain Text",
};

const HELP = [
    ["Go to file", "Ctrl P", state => state.openPalette("files")],
    ["Go to line", "Ctrl G", state => state.openPalette("goto")],
    ["All commands", "Ctrl Shift P", state => state.openPalette("commands")],
    ["Search in files", "Ctrl Shift F", state => { useIdeStore.setState({ sidebarView: "search", sidebarOpen: true, mobilePane: "files" }); state.requestSearchFocus(); }],
    ["Toggle sidebar", "Ctrl B", state => state.toggleSidebar()],
    ["Toggle panel", "Ctrl J", state => state.toggleBottom()],
    ["Show terminal", "Ctrl `", state => state.setBottomTab("terminal")],
    ["Toggle agent", "Ctrl Alt B", state => state.toggleAgent()],
    ["Save file", "Ctrl S", state => state.activePath && state.saveFile(state.activePath)],
    ["Save all", "Ctrl Shift S", state => state.saveAll()],
    ["Zoom in", "Ctrl +", state => state.zoomIn()],
    ["Zoom out", "Ctrl -", state => state.zoomOut()],
    ["Reset zoom", "Ctrl 0", state => state.zoomReset()],
];

function languageOf(path) {
    if (!path) return null;

    const name = path.split("/").pop() || "";
    const ext = name.includes(".") ? name.split(".").pop().toLowerCase() : "";

    return LANGUAGES[ext] || (ext ? ext.toUpperCase() : "Plain Text");
}

export default function StatusBar({ connected, compact = false, workspaceId }) {
    const branch = useIdeStore(state => state.gitStatus?.branch);
    const changes = useIdeStore(state => state.gitStatus?.files?.length ?? 0);
    const cursor = useIdeStore(state => state.cursor);
    const activePath = useIdeStore(state => state.activePath);
    const problems = useIdeStore(state => state.problems);
    const sidebarOpen = useIdeStore(state => state.sidebarOpen);
    const terminalOpen = useIdeStore(state => state.bottomOpen && state.bottomTab === "terminal");
    const unsaved = useIdeStore(state => state.tabs.filter(tab => tab.dirty).length);
    const projects = useQuery(api.ide.listProjects) || [];

    const project = projects.find(item => item.id === workspaceId)?.name || "Project";
    const initials = project.split(/[\s_-]+/).map(word => word[0]).join("").slice(0, 2).toUpperCase();
    const language = languageOf(activePath);

    const { errors, warnings } = useMemo(() => {
        let errors = 0;
        let warnings = 0;

        for (const problem of problems || []) {
            if (problem.severity === 8 || problem.severity === "error") errors += 1;
            else if (problem.severity === 4 || problem.severity === "warning") warnings += 1;
        }

        return { errors, warnings };
    }, [problems]);

    function toggleSidebar() {
        const state = useIdeStore.getState();

        if (compact) state.setMobilePane("files");
        else state.toggleSidebar();
    }

    function toggleTerminal() {
        const state = useIdeStore.getState();

        if (compact) { state.setBottomTab("terminal"); state.setMobilePane("terminal"); return; }

        if (state.bottomOpen && state.bottomTab === "terminal") state.toggleBottom();
        else state.setBottomTab("terminal");
    }

    function showProblems() {
        const state = useIdeStore.getState();

        state.setBottomTab("problems");

        if (compact) state.setMobilePane("terminal");
    }

    function revealFolder(folder) {
        if (folder) useIdeStore.getState().revealInTree(`${folder}/x`);

        useIdeStore.setState({ sidebarView: "explorer", sidebarOpen: true, mobilePane: "files" });
    }

    return (
        <footer className="qv-status">
            <div className="flex min-w-0 items-center gap-0.5">
                <IconButton label="Toggle sidebar" active={!compact && sidebarOpen} onClick={toggleSidebar}><PanelLeft size={14} /></IconButton>
                <IconButton label="Toggle terminal" active={terminalOpen} onClick={toggleTerminal}><SquareTerminal size={14} /></IconButton>
                <IconButton label={branch ? `Source control: ${branch}` : "Source control"} onClick={() => useIdeStore.setState({ sidebarView: "git", sidebarOpen: true, mobilePane: "files" })}>
                    <GitBranch size={14} />
                    {changes > 0 && <Count value={changes} className="text-amber-300" />}
                </IconButton>
                <IconButton label={`${errors} errors, ${warnings} warnings`} onClick={showProblems}>
                    {errors + warnings > 0 ? <CircleAlert size={14} className={errors ? "text-red-400" : "text-amber-300"} /> : <Info size={14} />}
                    {errors + warnings > 0 && <Count value={errors + warnings} />}
                </IconButton>

                <span className="mx-1 h-4 w-px shrink-0 bg-(--qv-line)" />

                <Breadcrumbs project={project} initials={initials} path={activePath} compact={compact} onFolder={revealFolder} />
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
                {activePath && <Text title="Go to line" onClick={() => useIdeStore.getState().openPalette("goto")}>Ln {cursor.line}, Col {cursor.column}</Text>}
                {!compact && language && <Text title="Language" className="qv-status-extra">{language}</Text>}
                {!compact && unsaved > 0 && <Text title="Save all" onClick={() => useIdeStore.getState().saveAll()}><span className="text-sky-300">● {unsaved} unsaved</span></Text>}
                <Text title="Encoding" className="qv-status-extra">UTF-8</Text>
                <Text title={connected ? "Live file sync connected" : "Reconnecting to live file sync..."}>
                    <span className={`qv-ping relative h-1.5 w-1.5 rounded-full ${connected ? "bg-emerald-400" : "bg-amber-400"}`} />
                    <span className="hidden md:inline">{connected ? "Synced" : "Reconnecting"}</span>
                </Text>
                <HelpMenu compact={compact} />
            </div>
        </footer>
    );
}

function Breadcrumbs({ project, initials, path, compact, onFolder }) {
    const parts = path ? path.split("/") : [];
    const shown = compact ? parts.slice(-1) : parts;
    const offset = parts.length - shown.length;

    return (
        <nav aria-label="File path" className="flex min-w-0 items-center gap-0.5 overflow-x-auto whitespace-nowrap scrollbar-none [&::-webkit-scrollbar]:hidden">
            <button type="button" onClick={() => onFolder("")} title="Show in Explorer" className="qv-btn h-6 shrink-0 gap-1.5 px-1.5 text-(--qv-text)!">
                <span className="rounded bg-violet-500 px-1 text-[9px] font-semibold text-white">{initials}</span>
                <span className={compact ? "hidden" : "max-w-32 truncate"}>{project}</span>
            </button>

            <AnimatePresence mode="popLayout" initial={false}>
                {shown.map((part, index) => {
                    const real = index + offset;
                    const folder = parts.slice(0, real + 1).join("/");
                    const last = real === parts.length - 1;

                    return (
                        <motion.span key={folder} layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0, transition: { delay: index * 0.04 } }} exit={{ opacity: 0, x: 8 }} className="flex shrink-0 items-center gap-0.5">
                            <ChevronRight size={12} className="shrink-0 opacity-50" />
                            {last ? <span className="flex items-center gap-1 px-1 text-(--qv-text)"><FileIcon path={path} size={12} />{part}</span> : <button type="button" onClick={() => onFolder(folder)} className="qv-btn h-6 px-1">{part}</button>}
                        </motion.span>
                    );
                })}
            </AnimatePresence>
        </nav>
    );
}

function HelpMenu({ compact }) {
    const [open, setOpen] = useState(false);
    const rootRef = useRef(null);
    const mod = useMemo(() => /Mac|iPhone|iPad/.test(navigator.platform || "") ? "⌘" : "Ctrl", []);

    useEffect(() => {
        if (!open) return;

        const close = event => !rootRef.current?.contains(event.target) && setOpen(false);
        const escape = event => event.key === "Escape" && setOpen(false);

        window.addEventListener("pointerdown", close);
        window.addEventListener("keydown", escape);

        return () => { window.removeEventListener("pointerdown", close); window.removeEventListener("keydown", escape); };
    }, [open]);

    return (
        <div ref={rootRef} className="relative">
            <button type="button" onClick={() => setOpen(value => !value)} aria-haspopup="menu" aria-expanded={open} title="Code navigation help" className="qv-btn h-6 px-1.5">
                <motion.span animate={{ rotate: open ? -90 : 0 }} className="flex"><ChevronLeft size={13} /></motion.span>
                <span className={compact ? "hidden" : "qv-status-extra"}>Code Navigation Help</span>
            </button>

            <AnimatePresence>
                {open && (
                    <motion.div role="menu" initial={{ opacity: 0, y: 10, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.97 }} transition={{ type: "spring", stiffness: 420, damping: 30 }} className="qv-float qv-scroll absolute bottom-full right-0 z-50 mb-2 max-h-[60dvh] w-[min(18rem,calc(100vw-1rem))] origin-bottom-right overflow-y-auto p-1">
                        <div className="px-2.5 pb-1 pt-1.5 text-[10px] uppercase tracking-[0.14em]">Code navigation</div>
                        {HELP.map(([label, keys, run], index) => (
                            <button key={label} type="button" role="menuitem" onClick={() => { setOpen(false); run(useIdeStore.getState()); }} style={{ "--i": index }} className="qv-btn qv-row w-full justify-between! px-2.5 py-1.5 text-xs">
                                <span className="text-(--qv-text)">{label}</span>
                                <kbd className="rounded border border-(--qv-line) px-1.5 py-0.5 font-mono text-[10px]">{keys.replace("Ctrl", mod)}</kbd>
                            </button>
                        ))}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

function IconButton({ label, active, onClick, children }) {
    return <button type="button" onClick={onClick} title={label} aria-label={label} aria-pressed={active} className={`qv-btn h-6 min-w-6 shrink-0 px-1 ${active ? "bg-(--qv-hover) text-(--qv-text)!" : ""}`}>{children}</button>;
}

function Text({ title, onClick, className = "", children }) {
    const Tag = onClick ? "button" : "span";

    return <Tag type={onClick ? "button" : undefined} title={title} onClick={onClick} className={`flex h-6 shrink-0 items-center gap-1.5 rounded-md px-1.5 ${onClick ? "qv-btn" : ""} ${className}`}>{children}</Tag>;
}

function Count({ value, className = "" }) {
    return (
        <AnimatePresence mode="popLayout" initial={false}>
            <motion.span key={value} initial={{ y: 8, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -8, opacity: 0 }} className={`tabular-nums ${className}`}>{value}</motion.span>
        </AnimatePresence>
    );
}