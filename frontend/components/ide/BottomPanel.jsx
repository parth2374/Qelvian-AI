"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
    AlertCircle,
    AlertTriangle,
    Check,
    FileOutput,
    Info,
    RotateCw,
    Terminal,
    Trash2,
    X,
    ExternalLink, Maximize2, Minimize2, Plus, SquareTerminal
} from "lucide-react";

import "@xterm/xterm/css/xterm.css";

import { useIdeStore } from "@/lib/ide-store";
import { closeTerminal, createTerminal, getTerminalSession, getTerminalSnapshot, setActiveTerminal, subscribeTerminals } from "@/lib/terminal-session";
import { getWorkspacePreview } from "@/lib/workspace";
import { fileIcon } from "./FileExplorer";

const PANEL_TABS = [["problems", "Problems"], ["output", "Output"], ["terminal", "Terminal"], ["ports", "Ports"]];

function useTerminals(workspaceId, bottomOpen) {
    const snapshot = useSyncExternalStore(subscribeTerminals, getTerminalSnapshot, getTerminalSnapshot);
    const hydrated = useIdeStore(state => state.hydrated);
    const restored = useRef(false);
    const [session, setSession] = useState(null);

    useEffect(() => {
        if (!workspaceId) return;

        setSession(snapshot.activeId || bottomOpen ? getTerminalSession(workspaceId) : null);
    }, [workspaceId, snapshot.activeId, bottomOpen]);

    useEffect(() => {
        if (!hydrated || !workspaceId) return;

        if (!restored.current) {
            restored.current = true;
            while (getTerminalSnapshot().list.length < useIdeStore.getState().terminalCount && createTerminal(workspaceId));
            return;
        }

        if (snapshot.list.length) useIdeStore.setState({ terminalCount: snapshot.list.length });
    }, [hydrated, workspaceId, snapshot.list.length]);

    return { session, ...snapshot };
}

function severityOf(problem) {
    if (problem.severity >= 8) return "error";
    if (problem.severity >= 4) return "warning";

    return "info";
}

export default function BottomPanel({ workspaceId }) {
    const activeTab = useIdeStore(state => state.bottomTab);
    const bottomOpen = useIdeStore(state => state.bottomOpen);
    const problems = useIdeStore(state => state.problems);
    const output = useIdeStore(state => state.output);
    const { setBottomTab, toggleBottom, clearOutput } = useIdeStore.getState();
    const phoneVisible = useIdeStore(state => state.mobilePane === "terminal");
    const { session, list, activeId } = useTerminals(workspaceId, bottomOpen || phoneVisible);
    const hostRef = useRef(null);
    const [maximized, setMaximized] = useState(false);

    const counts = useMemo(() => {
        const result = { error: 0, warning: 0, info: 0 };

        for (const problem of problems || []) result[severityOf(problem)] += 1;

        return result;
    }, [problems]);

    useEffect(() => {
        const host = hostRef.current;

        if (!session || session.disposed || !host) return;

        session.attach(host);

        return () => session.detach(host);
    }, [session]);

    useEffect(() => {
        const frame = requestAnimationFrame(() => {
            session?.refit();
            if (bottomOpen && activeTab === "terminal") session?.focus();
        });

        return () => cancelAnimationFrame(frame);
    }, [session, activeTab, bottomOpen, maximized]);

    function kill(id) {
        if (list.length === 1) toggleBottom();
        closeTerminal(id);
    }

    function add() {
        setBottomTab("terminal");
        if (!createTerminal(workspaceId)) useIdeStore.getState().notify("info", "Terminal limit reached.");
    }

    const total = counts.error + counts.warning + counts.info;

    return (
        <div className={`qv-term ${maximized && bottomOpen ? "qv-term-max" : ""}`}>
            <div className="qv-term-head">
                <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto scrollbar-none">
                    {PANEL_TABS.map(([id, label]) => (
                        <button key={id} type="button" onClick={() => setBottomTab(id)} className={`qv-term-tab ${activeTab === id ? "text-(--qv-text)" : "text-(--qv-muted)"}`}>
                            {activeTab === id && <motion.span layoutId="bottom-tab" className="absolute inset-0 rounded-lg bg-(--qv-sidebar)" />}
                            <span className="relative">{label}</span>
                            {id === "problems" && total > 0 && <motion.span key={total} initial={{ scale: 0 }} animate={{ scale: 1 }} className="relative rounded-full bg-(--qv-accent) px-1.5 text-white">{total}</motion.span>}
                        </button>
                    ))}
                </div>
                <HeaderButton label="New terminal" onClick={add}><Plus size={15} /></HeaderButton>
                {activeTab === "terminal" && session?.status === "disconnected" && <HeaderButton label="Reconnect" onClick={() => session.reconnect()}><RotateCw size={14} /></HeaderButton>}
                {(activeTab === "terminal" || activeTab === "output") && <HeaderButton label="Clear" onClick={() => activeTab === "output" ? clearOutput() : session?.clear()}><Trash2 size={14} /></HeaderButton>}
                <HeaderButton label={maximized ? "Restore panel" : "Maximize panel"} onClick={() => setMaximized(value => !value)}>{maximized ? <Minimize2 size={14} /> : <Maximize2 size={14} />}</HeaderButton>
                <HeaderButton label="Close panel (Ctrl+J)" onClick={() => { setMaximized(false); if (phoneVisible) useIdeStore.getState().setMobilePane("editor"); else toggleBottom(); }}><X size={15} /></HeaderButton>
            </div>

            <div className="relative min-h-0 flex-1">
                <div className={activeTab === "terminal" ? "absolute inset-0 flex" : "hidden"}>
                    <div key={session?.id} ref={hostRef} onClick={() => session?.focus()} className="min-w-0 flex-1 overflow-hidden py-1 pl-4 animate-in fade-in-0 slide-in-from-bottom-2 duration-300" />
                    <ul className="qv-term-list">
                        <AnimatePresence initial={false}>
                            {list.map(item => (
                                <motion.li key={item.id} layout initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }} className={`group qv-term-item ${item.id === activeId ? "bg-(--qv-row-active)" : "hover:bg-(--qv-row-hover)"}`}>
                                    <button type="button" title={item.title} onClick={() => setActiveTerminal(item.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                                        <SquareTerminal className={`h-(--ide-icon) w-(--ide-icon) shrink-0 ${item.status === "connected" ? "" : "text-(--qv-yellow)"} ${item.title !== "bash" ? "animate-pulse text-(--qv-green)" : ""}`} />
                                        <span className="qv-term-name">{item.title}</span>
                                        {item.status !== "connected" && <AlertTriangle size={12} className="qv-term-name shrink-0 text-(--qv-yellow)" />}
                                    </button>
                                    <button type="button" aria-label={`Close ${item.title}`} onClick={() => kill(item.id)} className="opacity-0 transition group-hover:opacity-100 focus-visible:opacity-100 max-lg:opacity-100"><X size={12} /></button>
                                </motion.li>
                            ))}
                        </AnimatePresence>
                    </ul>
                </div>
                {activeTab === "output" && <div className="absolute inset-0 animate-in fade-in-0 slide-in-from-bottom-2"><OutputView lines={output} /></div>}
                {activeTab === "problems" && <div className="absolute inset-0 animate-in fade-in-0 slide-in-from-bottom-2"><ProblemsView problems={problems || []} counts={counts} /></div>}
                {activeTab === "ports" && <PortsView workspaceId={workspaceId} />}
            </div>
        </div>
    );
}

function PortsView({ workspaceId }) {
    const [data, setData] = useState(null);

    useEffect(() => {
        const load = () => getWorkspacePreview(workspaceId).then(setData).catch(() => setData({ listening: [] }));

        load();

        const timer = setInterval(load, 5000);

        return () => clearInterval(timer);
    }, [workspaceId]);

    return (
        <div className="qv-scroll absolute inset-0 overflow-y-auto p-2">
            {!data?.listening?.length && <p className="py-6 text-center text-(--qv-muted)">{data ? "No ports are listening." : "Checking ports..."}</p>}
            {data?.listening?.map((item, index) => (
                <div key={item.port} className="qv-tree-row qv-row pl-3" style={{ "--i": index }}>
                    <span className="h-1.5 w-1.5 rounded-full bg-(--qv-green)" />
                    <span className="flex-1">{item.port}{item.loopback ? " (localhost only)" : ""}</span>
                    {data.ports?.[item.port] && <a href={`http://localhost:${data.ports[item.port]}`} target="_blank" rel="noreferrer" className="qv-btn qv-head-btn" aria-label={`Open port ${item.port}`}><ExternalLink size={13} /></a>}
                </div>
            ))}
        </div>
    );
}

function ProblemsView({ problems, counts }) {
    const [filter, setFilter] = useState("all");

    const openFile = useIdeStore(state => state.openFile);

    const groups = useMemo(() => {
        const map = new Map();

        for (const problem of problems) {
            if (filter !== "all" && severityOf(problem) !== filter) continue;

            if (!map.has(problem.path)) map.set(problem.path, []);

            map.get(problem.path).push(problem);
        }

        return Array.from(map.entries());
    }, [problems, filter]);

    if (!problems.length) {
        return (
            <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
                <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ type: "spring", stiffness: 260, damping: 16 }}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-400"
                >
                    <Check size={18} />
                </motion.div>
                <p className="text-xs font-medium text-zinc-300">No problems detected</p>
                <p className="text-[11px] text-zinc-600">Problems are reported for the files you have open.</p>
            </div>
        );
    }

    return (
        <div className="flex h-full flex-col">

            <div className="flex shrink-0 items-center gap-1 border-b border-white/6 px-2 py-1">
                <Chip active={filter === "all"} onClick={() => setFilter("all")}>All {problems.length}</Chip>
                <Chip active={filter === "error"} onClick={() => setFilter("error")} tone="text-red-400">Errors {counts.error}</Chip>
                <Chip active={filter === "warning"} onClick={() => setFilter("warning")} tone="text-amber-300">Warnings {counts.warning}</Chip>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto pb-2">

                {!groups.length && (
                    <p className="px-3 py-6 text-center text-xs text-zinc-600">Nothing matches this filter.</p>
                )}

                {groups.map(([path, items]) => {
                    const name = path.split("/").pop();
                    const dir = path.includes("/") ? path.slice(0, path.lastIndexOf("/")) : "";
                    const [Icon, color] = fileIcon(name);

                    return (
                        <div key={path}>

                            <div className="flex h-6 items-center gap-1.5 px-3">
                                <Icon size={13} className={`shrink-0 ${color}`} />
                                <span className="truncate text-xs text-zinc-200">{name}</span>
                                <span className="truncate text-[11px] text-zinc-600">{dir}</span>
                                <span className="ml-auto rounded-full bg-white/8 px-1.5 text-[10px] text-zinc-400">{items.length}</span>
                            </div>

                            {items.map(problem => (
                                <ProblemRow key={problem.id} problem={problem} onOpen={() => openFile(problem.path, { line: problem.line, column: problem.column })} />
                            ))}

                        </div>
                    );
                })}

            </div>
        </div>
    );
}

function ProblemRow({ problem, onOpen }) {
    const kind = severityOf(problem);
    const Icon = kind === "error" ? AlertCircle : kind === "warning" ? AlertTriangle : Info;
    const tone = kind === "error" ? "text-red-400" : kind === "warning" ? "text-amber-300" : "text-sky-400";

    return (
        <motion.button
            type="button"
            initial={{ opacity: 0, x: -6 }}
            animate={{ opacity: 1, x: 0 }}
            onClick={onOpen}
            className="flex min-h-6 w-full items-start gap-2 py-1 pl-7 pr-3 text-left transition-colors hover:bg-white/5"
        >
            <Icon size={13} className={`mt-0.5 shrink-0 ${tone}`} />
            <span className="min-w-0 flex-1 text-[11px] leading-4 text-zinc-300">
                {problem.message}
                {(problem.source || problem.code) && (
                    <span className="ml-1.5 text-zinc-600">{problem.source}{problem.code ? ` (${problem.code})` : ""}</span>
                )}
            </span>
            <span className="shrink-0 font-mono text-[10px] text-zinc-600">[{problem.line}, {problem.column}]</span>
        </motion.button>
    );
}

const CHANNELS = [
    { id: "all", label: "All" },
    { id: "agent", label: "Agent" },
    { id: "files", label: "Files" },
];

function lineTone(line) {
    if (/error|fail/i.test(line.kind)) return "text-red-400";
    if (/success|complete|done/i.test(line.kind)) return "text-emerald-400";
    if (line.kind === "files") return "text-zinc-500";

    return "text-zinc-300";
}

function OutputView({ lines }) {
    const [channel, setChannel] = useState("all");

    const listRef = useRef(null);
    const stick = useRef(true);

    const visible = useMemo(
        () => (channel === "all" ? lines : lines.filter(line => line.channel === channel)),
        [lines, channel]
    );

    useEffect(() => {
        const element = listRef.current;

        if (element && stick.current) element.scrollTop = element.scrollHeight;
    }, [visible]);

    function handleScroll(event) {
        const element = event.currentTarget;

        stick.current = element.scrollHeight - element.scrollTop - element.clientHeight < 24;
    }

    return (
        <div className="flex h-full flex-col">

            <div className="flex shrink-0 items-center gap-1 border-b border-white/6 px-2 py-1">
                {CHANNELS.map(item => (
                    <Chip key={item.id} active={channel === item.id} onClick={() => setChannel(item.id)}>{item.label}</Chip>
                ))}
            </div>

            <div ref={listRef} onScroll={handleScroll} className="min-h-0 flex-1 overflow-y-auto px-3 py-2 font-mono text-[11px] leading-5">

                {!visible.length && (
                    <p className="py-6 text-center text-xs text-zinc-600">Agent activity and file changes will appear here.</p>
                )}

                {visible.map(line => (
                    <motion.div key={line.id} initial={{ opacity: 0, x: -4 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.12 }} className="flex gap-2">
                        <span className="shrink-0 text-zinc-700">{line.time}</span>
                        <span className="w-10 shrink-0 text-zinc-600">{line.channel}</span>
                        <span className={`min-w-0 wrap-break-word ${lineTone(line)}`}>{line.text}</span>
                    </motion.div>
                ))}

            </div>
        </div>
    );
}

function HeaderButton({ label, onClick, disabled, children }) {
    return (
        <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onClick={onClick}
            disabled={disabled}
            title={label}
            aria-label={label}
            className="qv-btn qv-head-btn shrink-0"
        >
            {children}
        </motion.button>
    );
}

function Chip({ active, onClick, tone = "text-zinc-300", children }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={`rounded-full px-2 py-0.5 text-[10px] transition-colors ${active ? `bg-white/10 ${tone}` : "text-zinc-500 hover:bg-white/5 hover:text-zinc-300"}`}
        >
            {children}
        </button>
    );
}