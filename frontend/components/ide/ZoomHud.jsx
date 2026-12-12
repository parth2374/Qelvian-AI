"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ZoomIn } from "lucide-react";

import { useIdeStore, ZOOM_STEPS } from "@/lib/ide-store";

const HIDE_AFTER = 1400;

export default function ZoomHud() {

    const zoom = useIdeStore(state => state.zoom);
    const nonce = useIdeStore(state => state.zoomNonce);
    const [visible, setVisible] = useState(false);

    useEffect(() => {

        if (!nonce) return;

        setVisible(true);

        const timer = setTimeout(() => setVisible(false), HIDE_AFTER);

        return () => clearTimeout(timer);

    }, [nonce]);

    const progress = ZOOM_STEPS.indexOf(zoom) / (ZOOM_STEPS.length - 1);

    return (

        <AnimatePresence>

            {visible && (

                <motion.div
                    key="zoom-hud"
                    initial={{ opacity: 0, y: -12, scale: 0.92 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -8, scale: 0.96 }}
                    transition={{ type: "spring", stiffness: 420, damping: 30 }}
                    className="qv-float pointer-events-none absolute right-4 top-14 z-50 flex min-w-36 flex-col gap-2 px-3 py-2.5 text-xs"
                >

                    <div className="flex items-center gap-2">

                        <ZoomIn size={14} className="text-(--qv-muted)" />

                        <span className="flex-1 text-(--qv-muted)">Zoom</span>

                        <motion.span
                            key={zoom}
                            initial={{ y: 8, opacity: 0 }}
                            animate={{ y: 0, opacity: 1 }}
                            transition={{ duration: 0.16 }}
                            className="font-medium tabular-nums"
                        >
                            {zoom}%
                        </motion.span>

                    </div>

                    <div className="h-0.5 overflow-hidden rounded-full bg-white/10">
                        <motion.div
                            className="h-full rounded-full bg-(--qv-accent)"
                            initial={false}
                            animate={{ width: `${Math.max(4, progress * 100)}%` }}
                            transition={{ type: "spring", stiffness: 420, damping: 34 }}
                        />
                    </div>

                </motion.div>
            )}

        </AnimatePresence>
    );
}