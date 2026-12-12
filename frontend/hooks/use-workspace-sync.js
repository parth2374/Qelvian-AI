"use client";

import { useEffect, useState } from "react";

import {
    getWorkspaceEventsWebSocketUrl,
    getWorkspaceGitStatus,
    getWorkspaceStatus,
} from "@/lib/workspace";
import { useIdeStore } from "@/lib/ide-store";

const FS_EVENTS = new Set([
    "file_created",
    "file_modified",
    "file_deleted",
]);

export function useWorkspaceReady(workspaceId) {

    const [state, setState] = useState({
        status: "loading",
        message: "Preparing workspace...",
    });

    const [attempt, setAttempt] = useState(0);

    useEffect(() => {

        if (!workspaceId) return;

        let cancelled = false;
        let timer = null;
        let failures = 0;

        setState({
            status: "loading",
            message: "Preparing workspace...",
        });

        async function poll() {

            try {

                const data = await getWorkspaceStatus(workspaceId);

                if (cancelled) return;

                failures = 0;

                if (data.status === "failed") {
                    setState({
                        status: "failed",
                        message:
                            data.error ||
                            data.message ||
                            "Failed to prepare workspace.",
                    });
                    return;
                }

                setState({
                    status: data.status,
                    message: data.message || "Preparing workspace...",
                });

                if (data.status === "ready") return;

            } catch (error) {

                if (cancelled) return;

                failures += 1;

                // Tolerate a few network blips before giving up.
                if (failures >= 5) {
                    setState({
                        status: "failed",
                        message:
                            error?.message ||
                            "Could not reach the backend.",
                    });
                    return;
                }
            }

            timer = setTimeout(poll, 800);
        }

        poll();

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };

    }, [workspaceId, attempt]);

    return {
        ...state,
        retry: () => setAttempt(value => value + 1),
    };
}

export function useWorkspaceEvents(workspaceId, enabled) {

    const [connected, setConnected] = useState(false);

    useEffect(() => {

        if (!workspaceId || !enabled) return;

        let socket = null;
        let timer = null;
        let disposed = false;
        let attempts = 0;
        let hadConnection = false;

        function connect() {

            if (disposed) return;

            socket = new WebSocket(
                getWorkspaceEventsWebSocketUrl(workspaceId)
            );

            socket.onopen = () => {

                attempts = 0;
                setConnected(true);

                // Events may have been missed while offline,
                // so refetch tree + git once after reconnecting.
                if (hadConnection) {
                    useIdeStore.getState().handleAgentCompleted();
                }

                hadConnection = true;
            };

            socket.onmessage = event => {

                try {

                    const message = JSON.parse(event.data);

                    if (!FS_EVENTS.has(message.type)) return;

                    useIdeStore.getState().handleFsEvent(message);

                } catch (error) {
                    console.error("Invalid workspace event:", error);
                }
            };

            socket.onclose = () => {

                setConnected(false);

                if (disposed) return;

                attempts += 1;

                timer = setTimeout(
                    connect,
                    Math.min(1000 * 2 ** (attempts - 1), 10000)
                );
            };

            socket.onerror = () => {
                socket?.close();
            };
        }

        connect();

        return () => {
            disposed = true;
            setConnected(false);
            clearTimeout(timer);
            socket?.close();
        };

    }, [workspaceId, enabled]);

    return connected;
}

export function useGitStatusSync(workspaceId, enabled) {

    const gitVersion = useIdeStore(state => state.gitVersion);

    useEffect(() => {

        if (!workspaceId || !enabled) return;

        let cancelled = false;

        async function load() {

            try {

                const data = await getWorkspaceGitStatus(workspaceId);

                if (cancelled) return;

                useIdeStore.getState().setGitStatus({
                    branch: data.branch || null,
                    files: data.files || [],
                });

            } catch {
                // Not a git repo yet / backend busy: keep old value.
            }
        }

        // Debounced so a burst of file events is one request.
        const timer = setTimeout(load, gitVersion === 0 ? 0 : 500);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };

    }, [workspaceId, enabled, gitVersion]);

    // Slow safety refresh while the tab is visible.
    useEffect(() => {

        if (!workspaceId || !enabled) return;

        const interval = setInterval(() => {
            if (document.visibilityState === "visible") {
                useIdeStore.setState(state => ({
                    gitVersion: state.gitVersion + 1,
                }));
            }
        }, 30000);

        return () => clearInterval(interval);

    }, [workspaceId, enabled]);
}