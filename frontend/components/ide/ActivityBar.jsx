"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bot, Ellipsis, Files, GitBranch, Globe, Play, Search, SquareTerminal } from "lucide-react";

import { useIdeStore } from "@/lib/ide-store";

const STEP = 40;
const CHROME = 36;
const SPRING = { type: "spring", stiffness: 520, damping: 36 };

// Opens a sidebar view without collapsing it when it is already open.
export function showSidebarView(view) {

    const state = useIdeStore.getState();

    if (state.sidebarView === view && state.sidebarOpen) {
        state.setMobilePane("files");
        return;
    }

    state.setSidebarView(view);
}

function openView(view) {

    useIdeStore.getState().setSidebarView(view);

    if (view === "search" && useIdeStore.getState().sidebarOpen) useIdeStore.getState().requestSearchFocus();
}

function toggleTerminal() {

    const state = useIdeStore.getState();

    if (state.bottomOpen && state.bottomTab === "terminal") state.toggleBottom();
    else state.setBottomTab("terminal");
}

function togglePreview() {

    const state = useIdeStore.getState();

    if (state.rightTab === "preview") useIdeStore.setState({ rightTab: "agent" });
    else state.setRightTab("preview");
}

export default function ActivityBar() {

    const sidebarView = useIdeStore(state => state.sidebarView);
    const sidebarOpen = useIdeStore(state => state.sidebarOpen);
    const bottomOpen = useIdeStore(state => state.bottomOpen);
    const bottomTab = useIdeStore(state => state.bottomTab);
    const agentExpanded = useIdeStore(state => state.agentExpanded);
    const agentRunning = useIdeStore(state => state.agentRunning);
    const previewing = useIdeStore(state => state.rightTab === "preview");
    const changes = useIdeStore(state => state.gitStatus?.files?.length ?? 0);
    const zoom = useIdeStore(state => state.zoom);

    const hostRef = useRef(null);
    const moreRef = useRef(null);
    const [capacity, setCapacity] = useState(99);
    const [moreOpen, setMoreOpen] = useState(false);

    const items = [
        { id: "explorer", group: "view", label: "Explorer", shortcut: "Ctrl+Shift+E", icon: Files, active: sidebarOpen && sidebarView === "explorer", run: () => openView("explorer") },
        { id: "search", group: "view", label: "Search", shortcut: "Ctrl+Shift+F", icon: Search, active: sidebarOpen && sidebarView === "search", run: () => openView("search") },
        { id: "git", group: "view", label: "Source Control", shortcut: "Ctrl+Shift+G", icon: GitBranch, active: sidebarOpen && sidebarView === "git", badge: changes, run: () => openView("git") },
        { id: "run", group: "tool", label: "Run", shortcut: "", icon: Play, active: false, accent: true, run: () => window.dispatchEvent(new CustomEvent("ide:run")) },
        { id: "preview", group: "tool", label: "Preview", shortcut: "", icon: Globe, active: previewing, run: togglePreview },
        { id: "terminal", group: "tool", label: "Terminal", shortcut: "Ctrl+`", icon: SquareTerminal, active: bottomOpen && bottomTab === "terminal", run: toggleTerminal },
        { id: "agent", group: "tool", label: "AI Agent", shortcut: "Ctrl+Alt+B", icon: Bot, active: agentExpanded, dot: agentRunning, run: () => useIdeStore.getState().setAgentExpanded(!agentExpanded) },
    ];

    const overflow = items.length > capacity;
    const shown = overflow ? items.slice(0, Math.max(1, capacity - 1)) : items;
    const hidden = overflow ? items.slice(shown.length) : [];
    const hasViews = shown.some(item => item.group === "view");
    const hasTools = shown.some(item => item.group === "tool");

    useEffect(() => {

        const host = hostRef.current;

        if (!host) return;

        const measure = () => setCapacity(Math.max(1, Math.floor((host.clientHeight - CHROME) / ((STEP * zoom) / 100))));

        measure();

        const observer = new ResizeObserver(measure);

        observer.observe(host);

        return () => observer.disconnect();

    }, [zoom]);

    useEffect(() => {

        if (!moreOpen) return;

        const close = event => !moreRef.current?.contains(event.target) && setMoreOpen(false);
        const escape = event => event.key === "Escape" && setMoreOpen(false);

        window.addEventListener("pointerdown", close);
        window.addEventListener("keydown", escape);

        return () => {
            window.removeEventListener("pointerdown", close);
            window.removeEventListener("keydown", escape);
        };

    }, [moreOpen]);

    return (

        <nav ref={hostRef} aria-label="Activity bar" className="relative z-30 flex w-(--ide-rail) shrink-0 flex-col items-center py-1.5">

            <div className="qv-rail-pill">

                {shown.map((item, index) => (
                    <div key={item.id} className="contents">
                        {hasViews && hasTools && item.group === "tool" && shown[index - 1]?.group === "view" && (
                            <motion.span initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} className="my-0.5 h-px w-5 bg-white/10" />
                        )}
                        <RailButton item={item} index={index} />
                    </div>
                ))}

                {hidden.length > 0 && (

                    <div ref={moreRef} className="relative">

                        <motion.button
                            type="button"
                            whileTap={{ scale: 0.88 }}
                            onClick={() => setMoreOpen(open => !open)}
                            aria-label="More views"
                            aria-expanded={moreOpen}
                            className="qv-btn group relative h-(--rail-item) w-(--rail-item)"
                        >
                            <motion.span animate={{ rotate: moreOpen ? 90 : 0 }} className="flex">
                                <Ellipsis className="h-(--rail-icon) w-(--rail-icon)" strokeWidth={1.6} />
                            </motion.span>
                        </motion.button>

                        <AnimatePresence>
                            {moreOpen && (
                                <motion.div
                                    initial={{ opacity: 0, x: -8, scale: 0.96 }}
                                    animate={{ opacity: 1, x: 0, scale: 1 }}
                                    exit={{ opacity: 0, x: -6, scale: 0.97 }}
                                    transition={{ type: "spring", stiffness: 420, damping: 30 }}
                                    className="qv-float absolute bottom-0 left-full z-50 ml-2 w-48 origin-bottom-left p-1"
                                >
                                    {hidden.map((item, index) => {

                                        const Icon = item.icon;

                                        return (
                                            <button
                                                key={item.id}
                                                type="button"
                                                onClick={() => { setMoreOpen(false); item.run(); }}
                                                className={`qv-btn qv-row w-full justify-start! gap-2.5 px-2.5 py-1.5 text-left ${item.active ? "bg-(--qv-hover) text-(--qv-text)!" : ""}`}
                                                style={{ "--i": index }}
                                            >
                                                <Icon size={15} strokeWidth={1.7} />
                                                <span className="flex-1 truncate">{item.label}</span>
                                            </button>
                                        );
                                    })}
                                </motion.div>
                            )}
                        </AnimatePresence>

                    </div>
                )}

            </div>

        </nav>
    );
}

function RailButton({ item, index }) {

    const Icon = item.icon;
    const isView = item.group === "view";
    const badge = item.badge || 0;

    return (

        <motion.button
            type="button"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: index * 0.035, type: "spring", stiffness: 420, damping: 30 }}
            whileTap={{ scale: 0.88 }}
            onClick={item.run}
            aria-label={item.label}
            aria-pressed={item.active}
            className={`qv-btn group relative h-(--rail-item) w-(--rail-item) ${item.accent ? "qv-play" : ""} ${item.active && isView ? "text-[#262326]!" : ""} ${item.active && !isView ? "text-(--qv-text)!" : ""}`}
        >

            {item.active && isView && (
                <motion.span layoutId="rail-view" transition={SPRING} className="absolute inset-0 rounded-[10px] bg-[#f3f1f2]" />
            )}

            {item.active && !isView && (
                <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="absolute inset-0 rounded-[10px] bg-(--qv-row-active)" />
            )}

            <Icon className="relative h-(--rail-icon) w-(--rail-icon)" strokeWidth={1.6} />

            <AnimatePresence>
                {badge > 0 && (
                    <motion.span
                        key="badge"
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        exit={{ scale: 0 }}
                        className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-(--qv-accent) px-1 text-[9px] font-semibold leading-none text-white"
                    >
                        {badge > 99 ? "99+" : badge}
                    </motion.span>
                )}
            </AnimatePresence>

            {item.dot && <span className="qv-ping absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-emerald-400" />}

            <span className="qv-rail-tip">
                {item.label}
                {item.shortcut && <kbd>{item.shortcut}</kbd>}
            </span>

        </motion.button>
    );
}