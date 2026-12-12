"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { AnimatePresence, motion } from "framer-motion";
import { Bug, Check, ChevronDown, Download, FlaskConical, Hammer, Maximize2, Menu as MenuIcon, Minus, MoreVertical, Play, Rocket, Terminal, X } from "lucide-react";

import NotificationsMenu from "@/components/dashboard/header/NotificationsMenu";
import { api } from "@/convex/_generated/api";
import { useIdeStore } from "@/lib/ide-store";
import { runInTerminal } from "@/lib/run-command";
import { getTerminalSession } from "@/lib/terminal-session";
import { getWorkspaceRunConfigs } from "@/lib/workspace";

const store = () => useIdeStore.getState();
const editor = action => () => window.dispatchEvent(new CustomEvent("ide:editor-action", { detail: action }));
const sidebar = view => () => useIdeStore.setState({ sidebarView: view, sidebarOpen: true, mobilePane: "files" });
const bottom = tab => () => { store().setBottomTab(tab); store().setMobilePane("terminal"); };
const runKind = kind => () => window.dispatchEvent(new CustomEvent("ide:run-kind", { detail: kind }));

const KIND_ICONS = { install: Download, dev: Rocket, run: Play, build: Hammer, test: FlaskConical, script: Terminal };
const KIND_COLORS = { install: "text-sky-300", dev: "text-emerald-300", run: "text-emerald-300", build: "text-amber-300", test: "text-violet-300", script: "text-(--qv-muted)" };
const EMPTY_CONFIGS = { projects: [], commands: [] };

function newFile() {
    const path = window.prompt("New file path");

    if (path?.trim()) store().createEntry(path.trim(), "file");
}

function closeTab() {
    const { activePath, tabs, closeTabs } = store();
    const tab = tabs.find(item => item.path === activePath);

    if (tab && (!tab.dirty || window.confirm(`Discard unsaved changes in ${tab.name}?`))) closeTabs([tab.path]);
}

function menus(workspaceId) {
    return {
        File: [["New file", newFile], ["Open file", () => store().openPalette("files")], ["Save", () => store().saveFile(store().activePath)], ["Save all", () => store().saveAll()], ["Close tab", closeTab]],
        Edit: [["Undo", editor("undo")], ["Redo", editor("redo")], ["Find", editor("actions.find")], ["Replace", editor("editor.action.startFindReplaceAction")], ["Toggle comment", editor("editor.action.commentLine")], ["Format document", editor("editor.action.formatDocument")]],
        Selection: [["Select all", editor("editor.action.selectAll")], ["Expand selection", editor("editor.action.smartSelect.expand")], ["Add cursor above", editor("editor.action.insertCursorAbove")], ["Add cursor below", editor("editor.action.insertCursorBelow")]],
        View: [["Command palette", () => store().openPalette("commands")], ["Toggle sidebar", () => store().toggleSidebar()], ["Toggle bottom panel", () => store().toggleBottom()], ["Toggle agent", () => store().toggleAgent()], ["Preview", () => store().setRightTab("preview")]],
        Go: [["Go to file", () => store().openPalette("files")], ["Go to line", () => store().openPalette("goto")], ["Search in files", () => { sidebar("search")(); store().requestSearchFocus(); }]],
        Terminal: [["Show terminal", bottom("terminal")], ["New shell", () => { bottom("terminal")(); getTerminalSession(workspaceId).reconnect(); }], ["Clear terminal", () => getTerminalSession(workspaceId).clear()]],
        Run: [["Run selected config", () => window.dispatchEvent(new CustomEvent("ide:run"))], ["Install dependencies", runKind("install")], ["Run tests", runKind("test")], ["Build", runKind("build")], ["Show output", bottom("output")]],
        Git: [["Source control", sidebar("git")], ["Refresh status", () => store().refreshGit()]],
        Developer: [["Problems", bottom("problems")], ["Output log", bottom("output")], ["Clear output", () => store().clearOutput()], ["Reload window", () => window.location.reload()]],
        Help: [["All commands", () => store().openPalette("commands")], ["Open README", () => store().openFile("README.md")]],
    };
}

function Drop({ open, align = "left-0", children }) {
    return (
        <AnimatePresence>
            {open && <motion.div initial={{ opacity: 0, y: -10, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} className={`qv-float qv-scroll absolute top-full z-50 mt-2 max-h-[70dvh] w-56 overflow-y-auto p-1 ${align}`}>{children}</motion.div>}
        </AnimatePresence>
    );
}

function Item({ index, label, onClick }) {
    return <button type="button" onClick={onClick} className="qv-btn qv-row w-full justify-start! px-2.5 py-1.5 text-xs" style={{ "--i": index }}><span className="truncate">{label}</span></button>;
}

function KindIcon({ kind }) {
    const Icon = KIND_ICONS[kind] || Terminal;

    return <Icon size={12} className={`shrink-0 ${KIND_COLORS[kind] || ""}`} />;
}

function RunRow({ item, index, selected, onSelect, onRun }) {
    return (
        <div className="qv-row group flex items-center gap-1" style={{ "--i": index }}>
            <button type="button" onClick={onSelect} title={item.command} className={`qv-btn min-w-0 flex-1 justify-start! gap-2 px-2.5 py-1.5 text-left text-xs ${selected ? "bg-(--qv-hover) text-(--qv-text)!" : ""}`}>
                <KindIcon kind={item.kind} />
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {item.port && <span className="rounded bg-white/5 px-1 font-mono text-[10px]">:{item.port}</span>}
                {selected && <Check size={12} className="shrink-0 text-(--qv-green)" />}
            </button>
            <button type="button" onClick={onRun} title={`Run now: ${item.command}`} aria-label={`Run ${item.label}`} className="qv-btn qv-play h-7 w-7 shrink-0 opacity-60 group-hover:opacity-100 max-lg:opacity-100"><Play size={12} className="fill-current" /></button>
        </div>
    );
}

export default function TopBar({ workspaceId }) {
    const router = useRouter();
    const projects = useQuery(api.ide.listProjects) || [];
    const summary = useQuery(api.header.getSummary);
    const uiMode = useIdeStore(state => state.uiMode);
    const command = useIdeStore(state => state.runCommand);
    const branch = useIdeStore(state => state.gitStatus?.branch);
    const running = useIdeStore(state => state.agentRunning);
    const fsVersion = useIdeStore(state => state.fsVersion);

    const [open, setOpen] = useState(null);
    const [configs, setConfigs] = useState(EMPTY_CONFIGS);
    const [loadingConfigs, setLoadingConfigs] = useState(true);
    const rootRef = useRef(null);

    const groups = menus(workspaceId);
    const project = projects.find(item => item.id === workspaceId)?.name || "Project";
    const initials = project.split(/[\s_-]+/).map(word => word[0]).join("").slice(0, 2).toUpperCase();
    const saved = configs.commands.find(item => item.command === command) || (command ? configs.commands.find(item => item.command.startsWith(`${command} `)) : null);
    const fallback = configs.commands.find(item => item.kind === "dev") || configs.commands.find(item => item.kind === "run");
    const active = saved?.command || command || fallback?.command || "";
    const activeConfig = configs.commands.find(item => item.command === active);
    const activeLabel = activeConfig ? (activeConfig.root === "." ? activeConfig.label : `${activeConfig.root}: ${activeConfig.label}`) : active;
    const toggle = name => setOpen(open === name ? null : name);
    const pick = action => () => { setOpen(null); action(); };

    useEffect(() => {
        let cancelled = false;

        const timer = setTimeout(() => {
            getWorkspaceRunConfigs(workspaceId)
                .then(data => !cancelled && setConfigs({ projects: data.projects || [], commands: data.commands || [] }))
                .catch(() => !cancelled && setConfigs(EMPTY_CONFIGS))
                .finally(() => !cancelled && setLoadingConfigs(false));
        }, 400);

        return () => { cancelled = true; clearTimeout(timer); };
    }, [workspaceId, fsVersion]);

    function launch(config) {
        const text = typeof config === "string" ? config : config.command;
        const port = typeof config === "string" ? configs.commands.find(item => item.command === text)?.port : config.port;

        runInTerminal(workspaceId, text);

        if (!port) return;

        useIdeStore.setState({ previewPort: port });

        if (window.matchMedia("(min-width: 1024px)").matches) store().setRightTab("preview");
    }

    useEffect(() => {
        const close = event => !rootRef.current?.contains(event.target) && setOpen(null);
        const escape = event => event.key === "Escape" && setOpen(null);

        window.addEventListener("pointerdown", close);
        window.addEventListener("keydown", escape);

        return () => { window.removeEventListener("pointerdown", close); window.removeEventListener("keydown", escape); };
    }, []);

    useEffect(() => {
        const start = () => active ? launch(activeConfig || active) : setOpen("config");

        const startKind = event => {
            const match = configs.commands.find(item => item.kind === event.detail && item.root === activeConfig?.root) || configs.commands.find(item => item.kind === event.detail);

            if (match) launch(match);
            else store().notify("error", `No ${event.detail} command was found for this workspace.`);
        };

        window.addEventListener("ide:run", start);
        window.addEventListener("ide:run-kind", startKind);

        return () => { window.removeEventListener("ide:run", start); window.removeEventListener("ide:run-kind", startKind); };
    }, [workspaceId, active, activeConfig, configs]);

    function setMode(mode) {
        store().setPreference("uiMode", mode);

        if (mode === "vibe") store().setRightTab("agent");
    }

    function custom() {
        const value = window.prompt("Command to run", active);

        if (value?.trim()) store().setPreference("runCommand", value.trim());
    }

    function fullscreen() {
        if (document.fullscreenElement) document.exitFullscreen();
        else document.documentElement.requestFullscreen?.();
    }

    function leave() {
        if (!store().tabs.some(tab => tab.dirty) || window.confirm("You have unsaved files. Leave anyway?")) router.push("/dashboard");
    }

    return (
        <header ref={rootRef} className="relative z-50 flex h-11 shrink-0 items-center gap-1.5 pr-2">
            <motion.button type="button" onClick={leave} whileHover={{ scale: 1.12, rotate: 90 }} whileTap={{ scale: 0.9 }} transition={{ type: "spring", stiffness: 300, damping: 14 }} title="Back to dashboard" aria-label="Back to dashboard" className="flex h-9 w-(--ide-rail) shrink-0 items-center justify-center">
                <span className={`flex ${running ? "qv-logo-busy" : "qv-logo-idle"}`}><Image src="/Qelvian Logo.png" alt="Qelvian AI" width={28} height={28} priority className="h-7 w-7 object-contain" /></span>
            </motion.button>

            <div className="flex shrink-0 rounded-lg bg-white/5 p-0.5 text-xs">
                {["vibe", "ide"].map(mode => (
                    <button key={mode} type="button" onClick={() => setMode(mode)} aria-pressed={uiMode === mode} className="relative px-2.5 py-1">
                        {uiMode === mode && <motion.span layoutId="qv-mode" className="absolute inset-0 rounded-md bg-(--qv-accent)" />}
                        <span className="relative">{mode === "ide" ? "IDE" : "Vibe"}</span>
                    </button>
                ))}
            </div>

            <div className="relative min-w-0">
                <button type="button" onClick={() => toggle("project")} className="qv-btn h-8 max-w-full px-2 text-xs text-(--qv-text)!">
                    <span className="rounded bg-violet-500 px-1 text-[10px] font-semibold">{initials}</span>
                    <span className="hidden truncate sm:inline">{project}</span>
                    <ChevronDown size={12} />
                </button>
                <Drop open={open === "project"}>{projects.map((item, index) => <Item key={item.id} index={index} label={item.name} onClick={pick(() => router.push(`/workspace/${item.id}`))} />)}</Drop>
            </div>

            <nav className="hidden items-center xl:flex">
                {Object.entries(groups).map(([name, items]) => (
                    <div key={name} className="relative">
                        <button type="button" onClick={() => toggle(name)} onPointerEnter={() => open && groups[open] && setOpen(name)} aria-expanded={open === name} className="qv-btn h-8 px-2 text-xs text-(--qv-text)!">{name}</button>
                        <Drop open={open === name}>{items.map(([label, action], index) => <Item key={label} index={index} label={label} onClick={pick(action)} />)}</Drop>
                    </div>
                ))}
            </nav>

            <div className="relative xl:hidden">
                <button type="button" onClick={() => toggle("all")} aria-label="Menu" className="qv-btn h-8 w-8"><MenuIcon size={16} /></button>
                <Drop open={open === "all"} align="-left-24">{Object.entries(groups).flatMap(([name, items]) => items.map(([label, action], index) => <Item key={`${name}-${label}`} index={index} label={`${name}: ${label}`} onClick={pick(action)} />))}</Drop>
            </div>

            {branch && <span className="hidden truncate border-l border-(--qv-line) pl-3 text-xs 2xl:inline">{branch}</span>}

            <div className="ml-auto flex shrink-0 items-center gap-0.5">
                <div className="relative">
                    <button type="button" onClick={() => toggle("config")} title={active || "Choose a run configuration"} aria-expanded={open === "config"} className="qv-btn h-8 px-2 text-xs">
                        {activeConfig ? <KindIcon kind={activeConfig.kind} /> : <Rocket size={12} />}
                        <span className="hidden max-w-36 truncate md:inline">{activeLabel || "config"}</span>
                        <motion.span animate={{ rotate: open === "config" ? 180 : 0 }} className="flex"><ChevronDown size={12} /></motion.span>
                    </button>

                    <AnimatePresence>
                        {open === "config" && (
                            <motion.div initial={{ opacity: 0, y: -10, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} transition={{ type: "spring", stiffness: 420, damping: 30 }} className="qv-float qv-scroll absolute right-0 top-full z-50 mt-2 max-h-[70dvh] w-[min(22rem,calc(100vw-1rem))] origin-top-right overflow-y-auto p-1">
                                {loadingConfigs && <div className="flex items-center gap-2 px-2.5 py-2 text-xs"><span className="qv-spinner" />Detecting projects…</div>}

                                {!loadingConfigs && configs.projects.length === 0 && <p className="px-2.5 py-2 text-xs">No project detected. Add a custom command below.</p>}

                                {configs.projects.map((project, projectIndex) => (
                                    <div key={`${project.root}-${project.type}`} className="py-1">
                                        <div className="flex items-center gap-2 px-2.5 py-1 text-[10px] uppercase tracking-[0.12em]">
                                            <span className="truncate text-(--qv-text)">{project.framework}</span>
                                            {project.root !== "." && <span className="truncate font-mono normal-case tracking-normal">{project.root}</span>}
                                        </div>

                                        {project.note && <p className="px-2.5 pb-1 text-[11px] leading-4 text-amber-200">{project.note}</p>}

                                        {project.commands.map((item, index) => (
                                            <RunRow key={item.id} item={item} index={projectIndex * 3 + index} selected={item.command === active} onSelect={pick(() => store().setPreference("runCommand", item.command))} onRun={pick(() => launch(item))} />
                                        ))}
                                    </div>
                                ))}

                                <div className="mt-1 border-t border-(--qv-line) pt-1">
                                    <Item index={0} label="Custom command…" onClick={pick(custom)} />
                                    <Item index={1} label="Refresh detection" onClick={() => { setLoadingConfigs(true); store().refreshFiles(); }} />
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
                <div className="hidden sm:block"><NotificationsMenu summary={summary} /></div>
                <button type="button" onClick={bottom("problems")} title="Problems" aria-label="Problems" className="qv-btn h-8 w-8"><Bug size={15} /></button>
                <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("ide:run"))} title={active ? `Run ${active}` : "Choose a command"} aria-label="Run" className="qv-btn qv-play h-8 w-8"><Play size={15} className="fill-current" /></button>
                <div className="relative">
                    <button type="button" onClick={() => toggle("more")} aria-label="More" className="qv-btn h-8 w-8"><MoreVertical size={15} /></button>
                    <Drop open={open === "more"} align="right-0">
                        <Item index={0} label="Command palette" onClick={pick(() => store().openPalette("commands"))} />
                        <Item index={1} label="Set run command" onClick={pick(custom)} />
                        <Item index={2} label="Back to dashboard" onClick={pick(leave)} />
                    </Drop>
                </div>
                <button type="button" onClick={() => useIdeStore.setState({ sidebarOpen: false, bottomOpen: false, agentExpanded: false })} title="Minimize panels" aria-label="Minimize panels" className="qv-btn hidden h-8 w-8 lg:inline-flex"><Minus size={15} /></button>
                <button type="button" onClick={fullscreen} title="Full screen" aria-label="Full screen" className="qv-btn hidden h-8 w-8 lg:inline-flex"><Maximize2 size={13} /></button>
                <button type="button" onClick={leave} title="Close workspace" aria-label="Close workspace" className="qv-btn hidden h-8 w-8 lg:inline-flex"><X size={15} /></button>
            </div>
        </header>
    );
}