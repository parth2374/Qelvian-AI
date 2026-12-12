"use client";

import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown } from "lucide-react";

import { useSidebar } from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";

const MINIMIZED_WIDTH = 300;

// Floating bottom dock. Stays centred over the page and can be minimized to its header.
export default function DockShell({
  children,
  title,
  icon,
  badge,
  storageKey,
  running = false,
  accent = "via-sky-400",
  maxWidth = 640,
}: {
  children: ReactNode;
  title: string;
  icon: ReactNode;
  badge?: ReactNode;
  storageKey: string;
  running?: boolean;
  accent?: string;
  maxWidth?: number;
}) {
  const { state, isMobile } = useSidebar();
  const [minimized, setMinimized] = useState(false);
  const left = isMobile ? "0px" : state === "collapsed" ? "var(--sidebar-width-icon)" : "var(--sidebar-width)";

  useEffect(() => {
    try {
      setMinimized(window.localStorage.getItem(storageKey) === "1");
    } catch {}
  }, [storageKey]);

  function toggle() {
    const next = !minimized;
    setMinimized(next);
    try {
      window.localStorage.setItem(storageKey, next ? "1" : "0");
    } catch {}
  }

  return (
    <div style={{ left }} className="pointer-events-none fixed right-0 bottom-3 z-30 flex justify-center px-3 transition-[left] duration-300 ease-out sm:bottom-5">
      <motion.div
        initial={{ y: 100, opacity: 0, scale: 0.95, maxWidth }}
        animate={{ y: 0, opacity: 1, scale: 1, maxWidth: minimized ? MINIMIZED_WIDTH : maxWidth }}
        transition={{ type: "spring", stiffness: 180, damping: 22 }}
        className="pointer-events-auto relative w-full overflow-hidden rounded-2xl border border-white/10 bg-neutral-900/85 p-3 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.7)] backdrop-blur-xl sm:p-4"
      >
        {running && (
          <motion.span
            aria-hidden
            className={cn("absolute top-0 left-0 h-0.5 w-1/3 bg-linear-to-r from-transparent to-transparent", accent)}
            initial={{ x: "-100%" }}
            animate={{ x: "300%" }}
            transition={{ duration: 1.6, repeat: Infinity, ease: "linear" }}
          />
        )}

        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-2 text-sm">
            {icon}
            <span className="truncate font-medium text-neutral-200">{title}</span>
            {badge}
          </div>

          <motion.button
            type="button"
            onClick={toggle}
            aria-label={minimized ? `Expand ${title}` : `Minimize ${title}`}
            aria-expanded={!minimized}
            whileHover={{ scale: 1.1 }}
            whileTap={{ scale: 0.88 }}
            className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-white/10 text-neutral-300 hover:text-white"
          >
            <motion.span animate={{ rotate: minimized ? 180 : 0 }} transition={{ type: "spring", stiffness: 300, damping: 22 }}>
              <ChevronDown className="size-4" />
            </motion.span>
          </motion.button>
        </div>

        <AnimatePresence initial={false}>
          {!minimized && (
            <motion.div
              key="body"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.28, ease: "easeInOut" }}
              className="overflow-hidden"
            >
              <div className="pt-3">{children}</div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}