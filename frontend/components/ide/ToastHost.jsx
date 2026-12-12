"use client";

import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertCircle, Check, Info, X } from "lucide-react";

import { useIdeStore } from "@/lib/ide-store";

const STYLES = {
    error: { icon: AlertCircle, color: "text-red-400" },
    success: { icon: Check, color: "text-emerald-400" },
    info: { icon: Info, color: "text-sky-400" },
};

export default function ToastHost() {

    const notices = useIdeStore(state => state.notices);
    const dismiss = useIdeStore(state => state.dismissNotice);

    return (

        <div className="pointer-events-none fixed bottom-9 right-3 z-50 flex w-[min(92vw,360px)] flex-col gap-2 max-lg:bottom-28">

            <AnimatePresence initial={false}>

                {notices.map(notice => (
                    <Toast
                        key={notice.id}
                        notice={notice}
                        onDismiss={() => dismiss(notice.id)}
                    />
                ))}

            </AnimatePresence>

        </div>
    );
}

function Toast({ notice, onDismiss }) {

    const style = STYLES[notice.kind] || STYLES.info;
    const Icon = style.icon;

    useEffect(() => {

        const timer = setTimeout(
            onDismiss,
            notice.kind === "error" ? 8000 : 4500
        );

        return () => clearTimeout(timer);

        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [notice.id]);

    return (

        <motion.div
            layout
            initial={{ opacity: 0, x: 48, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 48, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            className="pointer-events-auto flex items-start gap-2.5 rounded-lg border border-white/9 bg-[#131316]/95 p-3 text-xs text-zinc-200 shadow-2xl backdrop-blur"
        >

            <Icon size={14} className={`mt-0.5 shrink-0 ${style.color}`} />

            <p className="min-w-0 flex-1 wrap-break-word leading-5">
                {notice.text}
            </p>

            <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss"
                className="shrink-0 text-zinc-500 transition-colors hover:text-zinc-200"
            >
                <X size={13} />
            </button>

        </motion.div>
    );
}