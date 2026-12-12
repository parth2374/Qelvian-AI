"use client";

import { useEffect } from "react";
import { useConvex, useConvexAuth, useMutation } from "convex/react";

import { api } from "@/convex/_generated/api";
import { useIdeStore } from "@/lib/ide-store";

const WHEEL_GAP = 80;
const SAVE_DELAY = 500;

function zoomAction(event) {
    if (event.key === "+" || event.key === "=" || event.code === "NumpadAdd") return "zoomIn";
    if (event.key === "-" || event.key === "_" || event.code === "NumpadSubtract") return "zoomOut";
    if (event.key === "0" || event.code === "Numpad0") return "zoomReset";

    return null;
}

export function useIdeZoom() {

    const convex = useConvex();
    const { isAuthenticated } = useConvexAuth();
    const saveSettings = useMutation(api.ide.saveSettings);

    useEffect(() => {

        function handleKeyDown(event) {

            if (!(event.ctrlKey || event.metaKey) || event.altKey) return;

            const action = zoomAction(event);

            if (!action) return;

            event.preventDefault();
            event.stopPropagation();

            useIdeStore.getState()[action]();
        }

        window.addEventListener("keydown", handleKeyDown, true);

        return () => window.removeEventListener("keydown", handleKeyDown, true);

    }, []);

    useEffect(() => {

        let last = 0;

        function handleWheel(event) {

            if (!(event.ctrlKey || event.metaKey)) return;
            if (!event.target.closest?.(".qv-ide")) return;

            event.preventDefault();

            const now = Date.now();

            if (now - last < WHEEL_GAP) return;

            last = now;

            const state = useIdeStore.getState();

            if (event.deltaY < 0) state.zoomIn();
            else if (event.deltaY > 0) state.zoomOut();
        }

        window.addEventListener("wheel", handleWheel, { passive: false, capture: true });

        return () => window.removeEventListener("wheel", handleWheel, { capture: true });

    }, []);

    useEffect(() => {

        if (!isAuthenticated) return;

        let cancelled = false;

        convex.query(api.ide.getSettings, {})
            .then(settings => {
                if (cancelled || !settings) return;

                useIdeStore.getState().applySavedZoom(settings.zoom);
            })
            .catch(error => console.error("Failed to load IDE settings:", error));

        return () => {
            cancelled = true;
        };

    }, [isAuthenticated, convex]);

    useEffect(() => {

        if (!isAuthenticated) return;

        let timer = null;
        let pending = false;

        function flush() {

            clearTimeout(timer);

            if (!pending) return;

            pending = false;

            saveSettings({ zoom: useIdeStore.getState().zoom })
                .catch(error => console.error("Failed to save IDE settings:", error));
        }

        const unsubscribe = useIdeStore.subscribe((state, previous) => {

            if (!previous.zoomLoaded || state.zoom === previous.zoom) return;

            pending = true;

            clearTimeout(timer);
            timer = setTimeout(flush, SAVE_DELAY);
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

    }, [isAuthenticated, saveSettings]);
}