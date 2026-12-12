"use client";

import { useEffect } from "react";
import { useConvex, useConvexAuth, useMutation } from "convex/react";

import { api } from "@/convex/_generated/api";
import {
    persistedSnapshot,
    useIdeStore,
} from "@/lib/ide-store";

// Loads the saved IDE state from Convex once, then saves changes
// back (debounced). Everything is per user and per workspace.
export function useIdePersistence(workspaceId, enabled = true) {

    const convex = useConvex();
    const { isAuthenticated } = useConvexAuth();
    const saveState = useMutation(api.ide.saveState);

    // Always start from a clean store for this workspace.
    useEffect(() => {

        if (!workspaceId) return;

        useIdeStore.getState().reset(workspaceId);

    }, [workspaceId]);

    // Restore tabs, folders and layout.
    useEffect(() => {

        // Wait until the workspace is cloned, otherwise the saved
        // tabs cannot be read and would be dropped.
        if (!workspaceId || !isAuthenticated || !enabled) return;

        let cancelled = false;

        (async () => {

            let saved = null;

            try {
                saved = await convex.query(
                    api.ide.getState,
                    { backendWorkspaceId: workspaceId }
                );
            } catch (error) {
                console.error("Failed to load IDE state:", error);
            }

            if (cancelled) return;

            await useIdeStore.getState().hydrate(saved);

        })();

        return () => {
            cancelled = true;
        };

    }, [workspaceId, isAuthenticated, enabled, convex]);

    // Save changes.
    useEffect(() => {

        if (!workspaceId || !isAuthenticated) return;

        let timer = null;
        let lastSaved = "";
        let pending = null;

        function flush() {

            clearTimeout(timer);

            if (!pending) return;

            const snapshot = pending;
            pending = null;

            saveState({
                backendWorkspaceId: workspaceId,
                ...snapshot,
            }).catch(error => {
                console.error("Failed to save IDE state:", error);
            });
        }

        const unsubscribe = useIdeStore.subscribe((state, previous) => {

            if (!state.hydrated) return;

            const snapshot = persistedSnapshot(state);
            const serialized = JSON.stringify(snapshot);

            // First state after loading: remember it, do not save it.
            if (!previous.hydrated) {
                lastSaved = serialized;
                return;
            }

            if (serialized === lastSaved) return;

            lastSaved = serialized;
            pending = snapshot;

            clearTimeout(timer);
            timer = setTimeout(flush, 700);
        });

        function handleVisibility() {
            if (document.visibilityState === "hidden") flush();
        }

        document.addEventListener("visibilitychange", handleVisibility);

        return () => {
            unsubscribe();
            document.removeEventListener("visibilitychange", handleVisibility);
            flush();
        };

    }, [workspaceId, isAuthenticated, saveState]);
}