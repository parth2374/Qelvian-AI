"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import {
    ExternalLink,
    Globe,
    Monitor,
    RefreshCw,
    Smartphone,
    Tablet,
    Terminal,
} from "lucide-react";

import { getWorkspacePreview } from "@/lib/workspace";
import { useIdeStore } from "@/lib/ide-store";

const DEVICES = [
    { id: "desktop", label: "Desktop", icon: Monitor, width: "100%" },
    { id: "tablet", label: "Tablet", icon: Tablet, width: "768px" },
    { id: "mobile", label: "Mobile", icon: Smartphone, width: "390px" },
];

const PORTS = ["3000", "3001", "4200", "5000", "5173", "8000", "8080", "8888"];

export default function Preview({ workspaceId }) {
    const setBottomTab = useIdeStore(state => state.setBottomTab);
    const [port, setPort] = useState("3000");
    const [ports, setPorts] = useState({});
    const [listening, setListening] = useState([]);
    const picked = useRef(false);
    const previewPort = useIdeStore(state => state.previewPort);

    useEffect(() => {
        if (!previewPort) return;

        picked.current = true;
        setPort(String(previewPort));
        setDraft("");
        setCustomUrl("");
    }, [previewPort]);
    const [checking, setChecking] = useState(true);
    const [draft, setDraft] = useState("");
    const [customUrl, setCustomUrl] = useState("");
    const [device, setDevice] = useState("desktop");
    const [refreshKey, setRefreshKey] = useState(0);
    const [loaded, setLoaded] = useState(false);

    const hostPort = ports[port];

    const loadPorts = useCallback(async () => {
        try {
            const data = await getWorkspacePreview(workspaceId);
            const reachable = Object.keys(data.ports || {});

            setPorts(data.ports || {});
            setListening(data.listening || []);
            setPort(current => !picked.current && reachable.length && !reachable.includes(current) ? reachable[0] : current);
        } catch {
            setListening([]);
        } finally {
            setChecking(false);
        }
    }, [workspaceId]);

    useEffect(() => {
        if (!workspaceId) return;

        loadPorts();

        const timer = setInterval(loadPorts, hostPort || customUrl ? 10000 : 4000);

        return () => clearInterval(timer);
    }, [workspaceId, loadPorts, hostPort, customUrl]);

    const selected = listening.find(item => String(item.port) === port);
    const unpublished = listening.filter(item => !item.published && !item.loopback);

    const previewUrl = useMemo(() => {
        if (customUrl) {
            return /^https?:\/\//i.test(customUrl) ? customUrl : `http://${customUrl}`;
        }

        if (hostPort) {
            const host = typeof window === "undefined" ? "localhost" : window.location.hostname;

            return `http://${host}:${hostPort}`;
        }

        return "";
    }, [customUrl, hostPort]);

    useEffect(() => {
        setLoaded(false);
    }, [previewUrl, refreshKey]);

    useEffect(() => {
        function handleAgentCompleted() {
            setRefreshKey(value => value + 1);
        }

        window.addEventListener("ide:agent-completed", handleAgentCompleted);

        return () => window.removeEventListener("ide:agent-completed", handleAgentCompleted);
    }, []);

    const activeDevice = DEVICES.find(item => item.id === device) || DEVICES[0];
    const insecure = typeof window !== "undefined" && window.location.protocol === "https:" && previewUrl.startsWith("http:");

    function commitUrl() {
        setCustomUrl(draft.trim());
    }

    return (
        <div className="flex h-full min-h-0 flex-col bg-[#090909]">

            <div className="flex shrink-0 flex-col gap-1.5 border-b border-white/6 p-2">

                <div className="flex items-center gap-1.5">

                    <div className="flex min-w-0 flex-1 items-center gap-1.5 rounded-md border border-white/8 bg-black/30 px-2 transition-colors focus-within:border-sky-500/60">
                        <Globe size={12} className="shrink-0 text-zinc-600" />
                        <input
                            value={draft}
                            onChange={event => setDraft(event.target.value)}
                            onKeyDown={event => event.key === "Enter" && commitUrl()}
                            placeholder={previewUrl || "Enter a URL or pick a port"}
                            spellCheck={false}
                            className="h-7 min-w-0 flex-1 bg-transparent text-xs text-zinc-100 outline-none placeholder:text-zinc-600"
                        />
                    </div>

                    <ToolButton label="Reload preview" onClick={() => setRefreshKey(value => value + 1)} disabled={!previewUrl}>
                        <RefreshCw size={13} />
                    </ToolButton>

                    <ToolButton label="Open in new tab" onClick={() => window.open(previewUrl, "_blank", "noopener,noreferrer")} disabled={!previewUrl}>
                        <ExternalLink size={13} />
                    </ToolButton>

                </div>

                <div className="flex items-center justify-between gap-2">

                    <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
                        {PORTS.map(item => (
                            <button
                                key={item}
                                type="button"
                                onClick={() => {
                                    picked.current = true;
                                    setPort(item);
                                    setDraft("");
                                    setCustomUrl("");
                                }}
                                className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] transition-colors ${!customUrl && port === item ? "bg-sky-500/20 text-sky-300" : "text-zinc-500 hover:bg-white/5 hover:text-zinc-300"} ${ports[item] ? "" : "opacity-60"}`}
                            >
                                {ports[item] && <span className="qv-ping relative h-1.5 w-1.5 rounded-full bg-emerald-400" />}
                                {item}
                            </button>
                        ))}
                    </div>

                    <div className="flex shrink-0 items-center gap-0.5">
                        {DEVICES.map(item => {
                            const Icon = item.icon;

                            return (
                                <ToolButton key={item.id} label={item.label} active={device === item.id} onClick={() => setDevice(item.id)}>
                                    <Icon size={13} />
                                </ToolButton>
                            );
                        })}
                    </div>

                </div>

            </div>

            <div className="relative min-h-0 flex-1 overflow-auto bg-[#0b0b0d] p-2">

                {previewUrl && !loaded && (
                    <div className="absolute inset-x-0 top-0 z-10 h-0.5 overflow-hidden">
                        <div className="ide-indeterminate h-full w-1/3 bg-sky-500" />
                    </div>
                )}

                {insecure && (
                    <p className="mb-2 rounded-md bg-amber-400/10 px-2 py-1 text-[11px] text-amber-200">
                        This page is served over https, so the browser may block the http preview. Use Open in new tab.
                    </p>
                )}

                {previewUrl ? (
                    <motion.div
                        key={activeDevice.id}
                        initial={false}
                        animate={{ width: activeDevice.width }}
                        transition={{ type: "spring", stiffness: 260, damping: 30 }}
                        className="mx-auto h-full max-w-full overflow-hidden rounded-lg border border-white/10 bg-white"
                    >
                        <iframe
                            key={`${previewUrl}-${refreshKey}`}
                            src={previewUrl}
                            title="Workspace preview"
                            onLoad={() => setLoaded(true)}
                            sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-modals"
                            className="h-full w-full border-0 bg-white"
                        />
                    </motion.div>
                ) : (
                    <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center"
                    >
                        <div className={`flex h-10 w-10 items-center justify-center rounded-full bg-white/5 text-zinc-500 ${checking ? "ide-ring" : ""}`}>
                            <Globe size={18} />
                        </div>

                        <p className="text-xs font-medium text-zinc-300">
                            {checking ? "Looking for a running server..." : selected?.loopback ? `Port ${port} is only listening on localhost` : `Nothing is running on port ${port}`}
                        </p>

                        <p className="max-w-sm text-[11px] leading-4 text-zinc-600">
                            {selected?.loopback ? "Restart the server bound to 0.0.0.0, for example --host 0.0.0.0, runserver 0.0.0.0:8000 or rails s -b 0.0.0.0." : `Start your dev server in the terminal on port ${port}. The preview appears here automatically.`}
                        </p>

                        {unpublished.length > 0 && (
                            <p className="max-w-sm rounded-md bg-amber-400/10 px-2 py-1 text-[11px] leading-4 text-amber-200">
                                Running on {unpublished.map(item => item.port).join(", ")}, which is not a preview port. Use one of: {PORTS.join(", ")}.
                            </p>
                        )}

                        <button
                            type="button"
                            onClick={() => setBottomTab("terminal")}
                            className="mt-1 flex items-center gap-1.5 rounded-md border border-white/10 px-2.5 py-1 text-[11px] text-zinc-300 transition-colors hover:bg-white/5"
                        >
                            <Terminal size={12} /> Open terminal
                        </button>
                    </motion.div>
                )}

            </div>
        </div>
    );
}

function ToolButton({ label, onClick, disabled, active, children }) {
    return (
        <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onClick={onClick}
            disabled={disabled}
            title={label}
            aria-label={label}
            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md transition-colors disabled:pointer-events-none disabled:opacity-30 ${active ? "bg-white/10 text-zinc-100" : "text-zinc-500 hover:bg-white/8 hover:text-zinc-200"}`}
        >
            {children}
        </motion.button>
    );
}