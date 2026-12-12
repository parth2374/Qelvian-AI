"use client";

import { useEffect, useRef, useState } from "react";

import { useIdeStore } from "@/lib/ide-store";

const GAP = 8;
const MIN_WIDTH = 320;
const MIN_HEIGHT = 300;

const clamp = (value, low, high) => Math.min(Math.max(value, low), Math.max(low, high));

function fit(rect, bounds) {
    const width = clamp(rect.width, Math.min(MIN_WIDTH, bounds.width - GAP * 2), bounds.width - GAP * 2);
    const height = clamp(rect.height, Math.min(MIN_HEIGHT, bounds.height - GAP * 2), bounds.height - GAP * 2);

    return { width, height, x: clamp(rect.x, GAP, bounds.width - width - GAP), y: clamp(rect.y, GAP, bounds.height - height - GAP) };
}

export function useFloatingWindow(boundsRef, { contentHeight = 0, wide = false } = {}) {
    const saved = useIdeStore(state => state.agentWindow);
    const setSaved = useIdeStore(state => state.setAgentWindow);

    const [bounds, setBounds] = useState({ width: 0, height: 0 });
    const [draft, setDraft] = useState(null);
    const stopRef = useRef(null);

    useEffect(() => {
        const element = boundsRef.current;

        if (!element) return;

        const observer = new ResizeObserver(([entry]) => setBounds({ width: entry.contentRect.width, height: entry.contentRect.height }));

        observer.observe(element);

        return () => observer.disconnect();
    }, [boundsRef]);

    useEffect(() => () => stopRef.current?.(), []);

    const autoWidth = wide ? 640 : 420;
    const autoHeight = clamp(contentHeight, 360, bounds.height - 32);
    const auto = { width: autoWidth, height: autoHeight, x: bounds.width - autoWidth - 16, y: bounds.height - autoHeight - 16 };
    const base = saved ? { ...saved, width: wide ? Math.max(saved.width, autoWidth) : saved.width } : auto;
    const rect = fit(draft || base, bounds);

    function start(event, edge) {
        if (event.button !== 0) return;
        if (!edge && event.target.closest("button, a, input, textarea, select")) return;

        event.preventDefault();

        const origin = { x: event.clientX, y: event.clientY };
        const first = { ...rect };
        let next = first;

        function move(moveEvent) {
            const dx = moveEvent.clientX - origin.x;
            const dy = moveEvent.clientY - origin.y;
            const value = { ...first };

            if (!edge) {
                value.x += dx;
                value.y += dy;
            } else {
                if (edge.includes("e")) value.width = clamp(first.width + dx, MIN_WIDTH, bounds.width - first.x - GAP);
                if (edge.includes("s")) value.height = clamp(first.height + dy, MIN_HEIGHT, bounds.height - first.y - GAP);

                if (edge.includes("w")) {
                    value.width = clamp(first.width - dx, MIN_WIDTH, first.x + first.width - GAP);
                    value.x = first.x + first.width - value.width;
                }

                if (edge.includes("n")) {
                    value.height = clamp(first.height - dy, MIN_HEIGHT, first.y + first.height - GAP);
                    value.y = first.y + first.height - value.height;
                }
            }

            next = fit(value, bounds);
            setDraft(next);
        }

        function stop() {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", stop);
            window.removeEventListener("pointercancel", stop);
            stopRef.current = null;
            setDraft(null);

            if (next !== first) setSaved(next);
        }

        stopRef.current = stop;
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", stop);
        window.addEventListener("pointercancel", stop);
    }

    return {
        rect,
        ready: bounds.width > 0,
        interacting: draft !== null,
        dragProps: { onPointerDown: event => start(event, null), onDoubleClick: () => setSaved(null) },
        resizeProps: edge => ({ "data-edge": edge, className: "qv-resize", onPointerDown: event => start(event, edge) }),
    };
}