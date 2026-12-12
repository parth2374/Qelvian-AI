"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
    Panel,
    PanelGroup,
    PanelResizeHandle,
} from "react-resizable-panels";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import {
    ArrowLeft,
    Bot,
    Code,
    Files,
    GitBranch,
    Globe,
    PanelBottom,
    PanelLeft,
    PanelRight,
    RotateCw,
    Search,
    SquareTerminal,
} from "lucide-react";
import FileExplorer from "./FileExplorer";
import CodeEditor from "./CodeEditor";
import BottomPanel from "./BottomPanel";
import AgentWindow from "./AgentWindow";
import TopBar from "./TopBar";
import ActivityBar, { showSidebarView } from "./ActivityBar";
import StatusBar from "./StatusBar";
import ToastHost from "./ToastHost";
import SearchPanel from "./SearchPanel";
import SourceControlPanel from "./SourceControlPanel";
import CommandPalette from "./CommandPalette";
import ZoomHud from "./ZoomHud";

import { useMediaQuery } from "@/hooks/use-media-query";
import { useIdePersistence } from "@/hooks/use-ide-persistence";
import { useIdeZoom } from "@/hooks/use-ide-zoom";
import {
    useGitStatusSync,
    useWorkspaceEvents,
    useWorkspaceReady,
} from "@/hooks/use-workspace-sync";
import { LAYOUT_PRESETS, useIdeStore } from "@/lib/ide-store";
import { disposeTerminalSession } from "@/lib/terminal-session";
import Preview from './Preview';

// Set to true to keep the loading screen on screen while you work on it
const PREVIEW_LOADING_SCREEN = false;

export default function IDELayout({ workspaceId }) {

    const { status, message, retry } = useWorkspaceReady(workspaceId);
    const ready = status === "ready" && !PREVIEW_LOADING_SCREEN;

    useIdePersistence(workspaceId, ready);

    const connected = useWorkspaceEvents(workspaceId, ready);

    useGitStatusSync(workspaceId, ready);
    useIdeShortcuts();
    useIdeZoom();
    useDocumentTitle();

    const hydrated = useIdeStore(state => state.hydrated);
    const zoom = useIdeStore(state => state.zoom);
    const isDesktop = useMediaQuery("(min-width: 1024px)");
    const isTablet = useMediaQuery("(min-width: 768px) and (min-height: 560px)");
    const mode = isDesktop === null || isTablet === null ? null : isDesktop ? "desktop" : isTablet ? "tablet" : "phone";
    const pane = useIdeStore(state => state.mobilePane);
    const previewing = useIdeStore(state => state.rightTab === "preview");
    const boundsRef = useRef(null);

    useEffect(() => {
        return () => disposeTerminalSession();
    }, []);

    // AgentPanel (not migrated yet) announces finished runs on window.
    useEffect(() => {

        const handler = () => {
            useIdeStore.getState().handleAgentCompleted();
        };

        window.addEventListener("ide:agent-completed", handler);

        return () => {
            window.removeEventListener("ide:agent-completed", handler);
        };

    }, []);

    return (

        <div className="qv-ide qv-frame flex h-dvh w-full flex-col antialiased" style={{ "--ide-zoom": zoom / 100 }}>

            <AnimatePresence mode="wait">

                {!ready ? (

                    <WorkspaceLoadingScreen
                        key="loading"
                        status={status}
                        message={message}
                        onRetry={retry}
                        preview={PREVIEW_LOADING_SCREEN}
                    />

                ) : (

                    <motion.div
                        key="ide"
                        initial={{ opacity: 0, scale: 0.99 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ duration: 0.35, ease: "easeOut" }}
                        className="qv-shell relative flex min-h-0 flex-1 flex-col"
                    >

                        {/* Indeterminate bar while tabs are restored */}

                        {!hydrated && (
                            <div className="absolute inset-x-0 top-0 z-30 h-0.5 overflow-hidden">
                                <div className="ide-indeterminate h-full w-1/3 bg-sky-500" />
                            </div>
                        )}

                        <TopBar workspaceId={workspaceId} />

                        <div ref={boundsRef} className="relative flex min-h-0 flex-1 flex-col">
                            {mode === null && <div className="flex-1" />}
                            {mode === "desktop" && <DesktopShell workspaceId={workspaceId} />}
                            {mode === "tablet" && <TabletShell workspaceId={workspaceId} />}
                            {mode === "phone" && <MobileShell workspaceId={workspaceId} />}

                            {mode !== null && (
                                <div className={mode !== "phone" ? "contents" : pane === "agent" && !previewing ? "absolute inset-x-0 top-0 bottom-[calc(53px+env(safe-area-inset-bottom))] z-30 animate-in fade-in-0 slide-in-from-right-8 duration-300" : "hidden"}>
                                    <AgentWindow workspaceId={workspaceId} boundsRef={boundsRef} docked={mode === "phone"} />
                                </div>
                            )}
                        </div>

                        {mode !== null && mode !== "phone" && <StatusBar connected={connected} workspaceId={workspaceId} />}

                    </motion.div>
                )}

            </AnimatePresence>

            <ToastHost />

            <ZoomHud />

            <CommandPalette workspaceId={workspaceId} />

        </div>
    );
}

function useIdeShortcuts() {

    useEffect(() => {

        function handleKeyDown(event) {

            if (!(event.ctrlKey || event.metaKey)) return;

            const state = useIdeStore.getState();

            // Ctrl+B / Ctrl+J / Ctrl+`
            if (!event.shiftKey && !event.altKey) {

                if (event.code === "KeyB") {
                    event.preventDefault();
                    state.toggleSidebar();
                } else if (event.code === "KeyJ") {
                    event.preventDefault();
                    state.toggleBottom();
                } else if (event.code === "Backquote") {
                    event.preventDefault();
                    if (state.bottomOpen && state.bottomTab === "terminal") {
                        state.toggleBottom();
                    } else {
                        state.setBottomTab("terminal");
                    }
                } else if (event.code === "KeyP") {
                    event.preventDefault();
                    state.openPalette("files");
                } else if (event.code === "KeyG") {
                    event.preventDefault();
                    state.openPalette("goto");
                }

                return;
            }

            // Ctrl+Alt+B toggles the agent panel
            if (event.altKey && !event.shiftKey && event.code === "KeyB") {
                event.preventDefault();
                state.toggleAgent();
                return;
            }

            // Ctrl+Shift+P opens commands, Ctrl+Shift+E / F / G switch views
            if (event.shiftKey && !event.altKey) {

                if (event.code === "KeyP") {
                    event.preventDefault();
                    state.openPalette("commands");
                    return;
                }

                const views = {
                    KeyE: "explorer",
                    KeyF: "search",
                    KeyG: "git",
                };

                const view = views[event.code];

                if (view) {
                    event.preventDefault();
                    showSidebarView(view);

                    if (view === "search") state.requestSearchFocus();
                }
            }
        }

        window.addEventListener("keydown", handleKeyDown, true);

        return () => {
            window.removeEventListener("keydown", handleKeyDown, true);
        };

    }, []);
}

function useDocumentTitle() {

    const title = useIdeStore(state => {

        const active = state.tabs.find(tab => tab.path === state.activePath);
        const dirty = state.tabs.some(tab => tab.dirty);

        return `${dirty ? "● " : ""}${active ? active.name + " - " : ""}Qelvian`;
    });

    useEffect(() => {
        document.title = title;
    }, [title]);
}

function SidebarContent({ workspaceId }) {

    const view = useIdeStore(state => state.sidebarView);

    const visible = "h-full animate-in fade-in-0 slide-in-from-left-2 duration-200";

    return (

        <div className="qv-sidebar-card min-w-36 max-lg:min-w-0">

            <div className={view === "explorer" ? visible : "hidden"}>
                <FileExplorer workspaceId={workspaceId} />
            </div>

            <div className={view === "search" ? visible : "hidden"}>
                <SearchPanel workspaceId={workspaceId} />
            </div>

            <div className={view === "git" ? visible : "hidden"}>
                <SourceControlPanel />
            </div>

        </div>
    );
}

function usePanelSync(ref, open) {

    useEffect(() => {

        const frame = requestAnimationFrame(() => {

            const panel = ref.current;

            if (!panel) return;

            try {

                if (open && panel.isCollapsed()) {
                    panel.expand();
                } else if (!open && !panel.isCollapsed()) {
                    panel.collapse();
                }

            } catch {
                // Group not measured yet; the next change retries.
            }
        });

        return () => cancelAnimationFrame(frame);

    }, [ref, open]);
}

// When the user drags a panel shut/open, mirror it into the store.
function mirrorToStore(flag, toggle) {

    return {
        onCollapse: () => {
            const state = useIdeStore.getState();
            if (state[flag]) state[toggle]();
        },
        onExpand: () => {
            const state = useIdeStore.getState();
            if (!state[flag]) state[toggle]();
        },
    };
}

function DesktopShell({ workspaceId }) {

    const sidebarRef = useRef(null);
    const bottomRef = useRef(null);
    const agentRef = useRef(null);

    const sidebarOpen = useIdeStore(state => state.sidebarOpen);
    const bottomOpen = useIdeStore(state => state.bottomOpen);
    const agentOpen = useIdeStore(state => state.agentOpen);
    const hydrated = useIdeStore(state => state.hydrated);

    usePanelSync(sidebarRef, sidebarOpen);
    usePanelSync(bottomRef, bottomOpen);
    const previewing = useIdeStore(state => state.rightTab === "preview");
    usePanelSync(agentRef, agentOpen && previewing);

    const layoutNonce = useIdeStore(state => state.layoutNonce);
    const [animating, setAnimating] = useState(false);

    useEffect(() => {
        setAnimating(true);

        const timer = setTimeout(() => setAnimating(false), 300);

        return () => clearTimeout(timer);
    }, [sidebarOpen, bottomOpen, agentOpen, previewing, hydrated, layoutNonce]);

    useEffect(() => {
        if (!layoutNonce) return;

        const sizes = LAYOUT_PRESETS[useIdeStore.getState().layoutPreset]?.sizes;
        const timer = setTimeout(() => {
            try {
                if (sizes && sidebarRef.current && !sidebarRef.current.isCollapsed()) sidebarRef.current.resize(sizes.sidebar);
                if (sizes && bottomRef.current && !bottomRef.current.isCollapsed()) bottomRef.current.resize(sizes.bottom);
            } catch {
                return;
            }
        }, 60);

        return () => clearTimeout(timer);
    }, [layoutNonce]);

    return (

        <div className={`flex min-h-0 flex-1 ${animating ? "ide-animating" : ""}`}>

            <ActivityBar />

            <div className="min-w-0 flex-1">

                <PanelGroup
                    direction="horizontal"
                    autoSaveId={`ide-layout-v2:${workspaceId}`}
                >

                    <Panel
                        id="sidebar"
                        order={1}
                        ref={sidebarRef}
                        collapsible
                        collapsedSize={0}
                        defaultSize={18}
                        minSize={13}
                        maxSize={35}
                        className="overflow-hidden"
                        {...mirrorToStore("sidebarOpen", "toggleSidebar")}
                    >
                        <SidebarContent workspaceId={workspaceId} />
                    </Panel>

                    <ResizeHandle orientation="col" />

                    <Panel id="center" order={2} defaultSize={50} minSize={30}>

                        <PanelGroup
                            direction="vertical"
                            autoSaveId={`ide-center:${workspaceId}`}
                        >

                            <Panel id="editor" order={1} defaultSize={70} minSize={25}>
                                <CodeEditor workspaceId={workspaceId} />
                            </Panel>

                            <ResizeHandle orientation="row" />

                            <Panel
                                id="bottom"
                                order={2}
                                ref={bottomRef}
                                collapsible
                                collapsedSize={0}
                                defaultSize={30}
                                minSize={12}
                                className="overflow-hidden"
                                {...mirrorToStore("bottomOpen", "toggleBottom")}
                            >
                                <BottomPanel workspaceId={workspaceId} />
                            </Panel>

                        </PanelGroup>

                    </Panel>

                    <ResizeHandle orientation="col" />

                    <Panel
                        id="agent"
                        order={3}
                        ref={agentRef}
                        collapsible
                        collapsedSize={0}
                        defaultSize={0}
                        minSize={22}
                        maxSize={50}
                        className="overflow-hidden"
                        onCollapse={() => useIdeStore.setState({ rightTab: "agent" })}
                        onExpand={() => useIdeStore.setState({ rightTab: "preview", agentOpen: true })}
                    >
                        <RightPane workspaceId={workspaceId} />
                    </Panel>

                </PanelGroup>

            </div>

        </div>
    );
}

function RightPane({ workspaceId }) {

    const previewing = useIdeStore(state => state.rightTab === "preview");
    const [seen, setSeen] = useState(previewing);

    useEffect(() => {
        if (previewing) setSeen(true);
    }, [previewing]);

    return (
        <div className="flex h-full min-h-0 flex-col bg-(--qv-bg)">
            <div className="flex h-9 shrink-0 items-center gap-2 border-b border-(--qv-line) px-3 text-xs">
                <Globe size={13} className="qv-spark" />
                <span className="flex-1">Preview</span>
                <button type="button" onClick={() => useIdeStore.setState({ rightTab: "agent" })} className="qv-btn px-2 py-1">Close</button>
            </div>

            <div className="min-h-0 flex-1">{seen && <Preview workspaceId={workspaceId} />}</div>
        </div>
    );
}

function ResizeHandle({ orientation }) {

    const col = orientation === "col";

    return (
        <PanelResizeHandle
            className={`relative shrink-0 bg-white/6 transition-colors duration-150 hover:bg-sky-500/70 data-[resize-handle-state=drag]:bg-sky-500 before:absolute before:z-10
                ${
                    col
                        ? "w-px before:inset-y-0 before:-left-1 before:-right-1"
                        : "h-px before:inset-x-0 before:-top-1 before:-bottom-1"
                }
            `}
        />
    );
}

const RAIL = [
    { id: "explorer", label: "Explorer", icon: Files },
    { id: "search", label: "Search", icon: Search },
    { id: "git", label: "Source Control", icon: GitBranch },
];

const DRAWER_SPRING = { type: "spring", stiffness: 380, damping: 36 };

function TabletShell({ workspaceId }) {
    const bottomRef = useRef(null);
    const seenSidebar = useRef(null);
    const controls = useDragControls();

    const bottomOpen = useIdeStore(state => state.bottomOpen);
    const sidebarOpen = useIdeStore(state => state.sidebarOpen);
    const hydrated = useIdeStore(state => state.hydrated);
    const drawer = useIdeStore(state => state.mobilePane === "files");
    const previewing = useIdeStore(state => state.rightTab === "preview");

    usePanelSync(bottomRef, bottomOpen);

    useEffect(() => {
        if (!hydrated || seenSidebar.current === null) { seenSidebar.current = sidebarOpen; return; }
        if (seenSidebar.current === sidebarOpen) return;

        seenSidebar.current = sidebarOpen;
        useIdeStore.getState().setMobilePane(sidebarOpen ? "files" : "editor");
    }, [sidebarOpen, hydrated]);

    const close = () => useIdeStore.getState().setMobilePane("editor");
    const closeAll = () => useIdeStore.setState({ mobilePane: "editor", rightTab: "agent" });

    return (
        <div className="relative flex min-h-0 flex-1">
            <TabletRail drawer={drawer} onClose={close} />

            <div className="min-w-0 flex-1">
                <PanelGroup direction="vertical" autoSaveId={`ide-tablet:${workspaceId}`}>
                    <Panel id="editor" order={1} defaultSize={65} minSize={25}><CodeEditor workspaceId={workspaceId} /></Panel>
                    <ResizeHandle orientation="row" />
                    <Panel id="bottom" order={2} ref={bottomRef} collapsible collapsedSize={0} defaultSize={35} minSize={15} className="overflow-hidden" {...mirrorToStore("bottomOpen", "toggleBottom")}>
                        <BottomPanel workspaceId={workspaceId} />
                    </Panel>
                </PanelGroup>
            </div>

            <AnimatePresence>
                {(drawer || previewing) && <motion.button key="shade" type="button" aria-label="Close panel" onClick={closeAll} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-y-0 left-(--ide-rail) right-0 z-30 bg-black/45 backdrop-blur-[2px]" />}

                {drawer && (
                    <motion.aside key="drawer" drag="x" dragListener={false} dragControls={controls} dragConstraints={{ left: 0, right: 0 }} dragElastic={{ left: 0.7, right: 0 }} onDragEnd={(event, info) => (info.offset.x < -80 || info.velocity.x < -400) && close()} initial={{ x: "-105%" }} animate={{ x: 0 }} exit={{ x: "-105%" }} transition={DRAWER_SPRING} className="qv-drawer absolute inset-y-0 left-(--ide-rail) z-40 flex w-[min(340px,calc(100%-var(--ide-rail)-1rem))] border-r border-(--qv-line) bg-(--qv-sidebar) shadow-2xl">
                        <div className="min-w-0 flex-1"><SidebarContent workspaceId={workspaceId} /></div>
                        <div onPointerDown={event => controls.start(event)} title="Drag to close" className="qv-drag flex w-3 shrink-0 items-center justify-center"><span className="h-10 w-1 rounded-full bg-white/15" /></div>
                    </motion.aside>
                )}

                {previewing && (
                    <motion.aside key="preview" initial={{ x: "105%" }} animate={{ x: 0 }} exit={{ x: "105%" }} transition={DRAWER_SPRING} className="absolute inset-y-0 right-0 z-40 w-[min(560px,calc(100%-4rem))] border-l border-(--qv-line) shadow-2xl">
                        <RightPane workspaceId={workspaceId} />
                    </motion.aside>
                )}
            </AnimatePresence>
        </div>
    );
}

function TabletRail({ drawer, onClose }) {
    const view = useIdeStore(state => state.sidebarView);
    const bottomOpen = useIdeStore(state => state.bottomOpen);
    const previewing = useIdeStore(state => state.rightTab === "preview");
    const expanded = useIdeStore(state => state.agentExpanded);
    const running = useIdeStore(state => state.agentRunning);
    const changes = useIdeStore(state => state.gitStatus?.files?.length ?? 0);

    function showView(id) {
        if (drawer && view === id) onClose();
        else useIdeStore.setState({ sidebarView: id, sidebarOpen: true, mobilePane: "files" });

        if (id === "search") useIdeStore.getState().requestSearchFocus();
    }

    const tools = [
        { id: "terminal", label: "Toggle terminal", icon: SquareTerminal, active: bottomOpen, run: () => useIdeStore.getState().toggleBottom() },
        { id: "preview", label: "Preview", icon: Globe, active: previewing, run: () => previewing ? useIdeStore.setState({ rightTab: "agent" }) : useIdeStore.getState().setRightTab("preview") },
        { id: "agent", label: "Agent", icon: Bot, active: expanded, dot: running, run: () => useIdeStore.getState().setAgentExpanded(!expanded) },
    ];

    return (
        <nav aria-label="Views" className="flex w-(--ide-rail) shrink-0 flex-col items-center overflow-y-auto py-1.5">
            <div className="qv-rail-pill">
                {RAIL.map(item => <RailButton key={item.id} item={item} view active={drawer && view === item.id} badge={item.id === "git" ? changes : 0} onClick={() => showView(item.id)} />)}
                <span className="my-0.5 h-px w-5 bg-white/10" />
                {tools.map(item => <RailButton key={item.id} item={item} active={item.active} dot={item.dot} onClick={item.run} />)}
            </div>
        </nav>
    );
}

function RailButton({ item, view = false, active, badge = 0, dot = false, onClick }) {
    const Icon = item.icon;

    return (
        <motion.button type="button" whileTap={{ scale: 0.85 }} onClick={onClick} title={item.label} aria-label={item.label} aria-pressed={active} className={`qv-btn relative h-(--rail-item) w-(--rail-item) ${active ? view ? "text-[#262326]!" : "text-(--qv-text)!" : ""}`}>
            {active && <motion.span layoutId={view ? "tablet-view" : undefined} className={`absolute inset-0 rounded-[10px] ${view ? "bg-[#f3f1f2]" : "bg-(--qv-row-active)"}`} />}
            <Icon className="relative h-(--rail-icon) w-(--rail-icon)" strokeWidth={1.6} />
            {badge > 0 && <motion.span key={badge} initial={{ scale: 0 }} animate={{ scale: 1 }} className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-(--qv-accent) px-1 text-[9px] leading-4 text-white">{badge > 99 ? "99+" : badge}</motion.span>}
            {dot && <span className="qv-ping absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-emerald-400" />}
        </motion.button>
    );
}

const MOBILE_TABS = [
    { id: "files", label: "Files", icon: Files },
    { id: "editor", label: "Editor", icon: Code },
    { id: "agent", label: "Agent", icon: Bot },
    { id: "terminal", label: "Terminal", icon: SquareTerminal },
];

const PANE_ORDER = MOBILE_TABS.map(tab => tab.id);

const MOBILE_VIEWS = [
    { id: "explorer", label: "Explorer" },
    { id: "search", label: "Search" },
    { id: "git", label: "Source Control" },
];

function MobileShell({ workspaceId }) {

    const pane = useIdeStore(state => state.mobilePane);
    const setPane = useIdeStore(state => state.setMobilePane);
    const view = useIdeStore(state => state.sidebarView);
    const unsaved = useIdeStore(state => state.tabs.some(tab => tab.dirty));
    const running = useIdeStore(state => state.agentRunning);
    const [last, setLast] = useState({ pane, from: "right" });

    if (last.pane !== pane) setLast({ pane, from: PANE_ORDER.indexOf(pane) >= PANE_ORDER.indexOf(last.pane) ? "right" : "left" });

    const visible = `animate-in fade-in-0 duration-300 ${last.from === "right" ? "slide-in-from-right-8" : "slide-in-from-left-8"}`;

    return (

        <>

            <div className="relative min-h-0 flex-1">

                {/* Files */}

                <section className={
                    pane === "files"
                        ? `absolute inset-0 flex flex-col bg-(--qv-sidebar) ${visible}`
                        : "hidden"
                }>

                    <div className="flex shrink-0 gap-1 border-b border-(--qv-line) bg-(--qv-sidebar) p-1.5">
                        {MOBILE_VIEWS.map(item => (
                            <button key={item.id} type="button" onClick={() => useIdeStore.setState({ sidebarView: item.id })} className={`relative min-w-0 flex-1 truncate rounded-lg px-2 py-2 transition-colors ${view === item.id ? "text-[#262326]" : "text-(--qv-muted)"}`}>
                                {view === item.id && <motion.span layoutId="mobile-view" className="absolute inset-0 rounded-lg bg-[#f3f1f2]" />}
                                <span className="relative">{item.label}</span>
                            </button>
                        ))}
                    </div>

                    <div className="min-h-0 flex-1">
                        <SidebarContent workspaceId={workspaceId} />
                    </div>

                </section>

                {/* Editor */}

                <section className={
                    pane === "editor"
                        ? `absolute inset-0 ${visible}`
                        : "hidden"
                }>
                    <CodeEditor workspaceId={workspaceId} />
                </section>

                {/* Agent */}

                <section className={
                    pane === "agent"
                        ? `absolute inset-0 ${visible}`
                        : "hidden"
                }>
                    <RightPane workspaceId={workspaceId} />
                </section>

                {/* Terminal / problems / output */}

                <section className={
                    pane === "terminal"
                        ? `absolute inset-0 ${visible}`
                        : "hidden"
                }>
                    <BottomPanel workspaceId={workspaceId} />
                </section>

            </div>

            <nav
                aria-label="Panels"
                className="flex shrink-0 border-t border-(--qv-line) bg-(--qv-rail) pb-[env(safe-area-inset-bottom)]"
            >
                {MOBILE_TABS.map(tab => {

                    const Icon = tab.icon;
                    const active = pane === tab.id;

                    return (

                        <motion.button
                            key={tab.id}
                            type="button"
                            whileTap={{ scale: 0.92 }}
                            onClick={() => tab.id === "agent" ? useIdeStore.getState().setRightTab("agent") : setPane(tab.id)}
                            aria-current={active ? "page" : undefined}
                            className={`relative flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] transition-colors ${active ? "text-zinc-100" : "text-zinc-500"}`}
                        >

                            {active && (
                                <motion.span
                                    layoutId="mobile-nav-indicator"
                                    transition={{
                                        type: "spring",
                                        stiffness: 500,
                                        damping: 36,
                                    }}
                                    className="absolute inset-x-4 top-0 h-0.5 rounded-b bg-sky-400"
                                />
                            )}

                            <span className="relative">
                                <Icon size={18} />
                                {tab.id === "editor" && unsaved && <span className="absolute -right-1 -top-0.5 h-1.5 w-1.5 rounded-full bg-amber-400" />}
                                {tab.id === "agent" && running && <span className="qv-ping absolute -right-1 -top-0.5 h-1.5 w-1.5 rounded-full bg-emerald-400" />}
                            </span>

                            {tab.label}

                        </motion.button>
                    );
                })}
            </nav>

        </>
    );
}

const PREVIEW_HOLD = 112;

function getPercentCap(status) {

    if (status === "creating" || status === "loading") return 38;

    return 88;
}

function getNextPercent(current, status, preview) {

    if (preview) return current >= PREVIEW_HOLD ? 0 : current + 1.1;

    if (status === "failed") return 0;

    if (status === "ready") return 100;

    const cap = getPercentCap(status);
    const gain = Math.max(0.04, (cap - current) * 0.02);

    return Math.min(99, current + gain);
}

function getStepLabel(percent) {

    if (percent < 40) return "Creating workspace...";

    if (percent < 90) return "Cloning repository...";

    return "Opening editor...";
}

function useLoadingProgress(status, preview) {

    const [percent, setPercent] = useState(0);

    useEffect(() => {

        const timer = setInterval(() => {
            setPercent(current => getNextPercent(current, status, preview));
        }, 100);

        return () => clearInterval(timer);

    }, [status, preview]);

    return Math.min(100, percent);
}

function WorkspaceLoadingScreen({ status, message, onRetry, preview }) {

    const failed = status === "failed";
    const percent = useLoadingProgress(status, preview);
    const shown = Math.round(percent);
    const text = preview ? getStepLabel(percent) : message;
    const rootClass = `qv-load${failed ? " qv-load-failed" : ""}${percent >= 90 ? " qv-load-hot" : ""}${shown >= 100 ? " qv-load-boom" : ""}`;

    return (

        <motion.div
            key="loading"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 1.02 }}
            transition={{ duration: 0.25 }}
            className={rootClass}
            style={{ "--qv-load": `${percent}%` }}
        >

            <svg className="qv-load-defs" width="0" height="0" aria-hidden="true" focusable="false">
                <filter id="qv-load-unwhite" x="0" y="0" width="1" height="1" colorInterpolationFilters="sRGB">
                    <feColorMatrix type="matrix" values="1 0 0 0 0 0 1 0 0 0 0 0 1 0 0 -1.43 -1.43 -1.43 0 3.29" result="clean" />
                    <feComposite in="clean" in2="SourceAlpha" operator="in" />
                </filter>
            </svg>

            <div className="qv-load-wall" />
            <div className="qv-load-shade" />

            <div className="qv-load-lamp" aria-hidden="true">
                <span className="qv-load-motes"><i /><i /><i /><i /><i /><i /><i /></span>
            </div>

            <div className="qv-load-poster" aria-hidden="true" />

            <div className="qv-load-bags" aria-hidden="true">
                <span className="qv-load-bagsimg" />
                <span className="qv-load-smoke"><i /><i /><i /><i /></span>
            </div>

            <div className="qv-load-bins" aria-hidden="true" />
            <div className="qv-load-floor" />

            <div className="qv-load-stage">

                <div className="qv-load-logo" aria-hidden="true">
                    <span className="qv-load-logoimg" />
                    <span className="qv-load-fire qv-load-fire-l"><i /><i /><i /></span>
                    <span className="qv-load-fire qv-load-fire-r"><i /><i /><i /></span>
                </div>

                {failed ? (

                    <div className="qv-load-fail" role="alert">

                        <p className="qv-load-fail-title">Workspace failed</p>
                        <p className="qv-load-fail-text">{message}</p>

                        <div className="qv-load-actions">

                            <button type="button" onClick={onRetry} className="qv-load-btn qv-load-btn-main">
                                <RotateCw size={14} />
                                Retry
                            </button>

                            <Link href="/dashboard" className="qv-load-btn">
                                Back to dashboard
                            </Link>

                        </div>

                    </div>

                ) : (

                    <div className="qv-load-wrap">

                        <div className="qv-load-meter" role="progressbar" aria-label="Preparing workspace" aria-valuemin={0} aria-valuemax={100} aria-valuenow={shown}>

                            <div className="qv-load-fuse">
                                <span className="qv-load-rope" />
                                <span className="qv-load-burn"><i /></span>
                                <span className="qv-load-spark"><b /><b /><b /><b /><b /><b /><b /></span>
                            </div>

                            <span className="qv-load-bomb"><i /></span>

                        </div>

                        <div className="qv-load-meta">
                            <span className="qv-load-label">LOADING<span className="qv-load-dots"><i /><i /><i /></span></span>
                            <strong className="qv-load-pct">{shown}%</strong>
                            <span />
                        </div>

                        <p key={text} className="qv-load-msg" role="status">{text}</p>

                    </div>
                )}

            </div>

        </motion.div>
    );
}