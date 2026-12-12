"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, Code2 } from "lucide-react";

import { cn } from "@/lib/utils";
import type { HeaderSummary } from "./types";

const BASE =
  "relative inline-flex h-9 items-center justify-center gap-2 overflow-hidden rounded-xl text-xs font-semibold";

// summary: undefined = still loading, null = no active workspace.
export default function IdeButton({
  summary,
}: {
  summary: HeaderSummary | null | undefined;
}) {
  const reduce = useReducedMotion();

  if (summary === undefined) {
    return (
      <div className="h-9 w-9 animate-pulse rounded-xl bg-white/[0.07] sm:w-28" />
    );
  }

  const workspace = summary?.workspace;
  const ready = !!workspace?.backendWorkspaceId && workspace.status === "ready";

  // Not ready yet (cloning the repository, failed, or no workspace).
  if (!workspace || !ready) {
    const label = !workspace
      ? "No workspace"
      : workspace.status === "failed"
        ? "Setup failed"
        : "Preparing IDE";

    return (
      <button
        type="button"
        disabled
        aria-label={label}
        title={
          !workspace
            ? "Create a workspace to use the IDE"
            : workspace.status === "failed"
              ? "Workspace setup failed"
              : "Your repository is still being cloned"
        }
        className={cn(
          BASE,
          "w-9 cursor-not-allowed border border-white/10 bg-white/4 text-white/40 sm:w-auto sm:px-4"
        )}
      >
        {workspace && workspace.status !== "failed" ? (
          <span className="size-3.5 animate-spin rounded-full border-2 border-white/20 border-t-white/70" />
        ) : (
          <Code2 className="size-4" />
        )}
        <span className="hidden sm:inline">{label}</span>
      </button>
    );
  }

  return (
    <motion.div
      initial={reduce ? false : { opacity: 0, scale: 0.85 }}
      animate={{ opacity: 1, scale: 1 }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.95 }}
      transition={{ type: "spring", stiffness: 400, damping: 20 }}
    >
      <Link
        href={`/workspace/${workspace.backendWorkspaceId}`}
        aria-label="Open IDE"
        className={cn(
          BASE,
          "group w-9 bg-linear-to-r from-orange-300 via-orange-400 to-amber-300 text-black shadow-lg shadow-orange-500/20 outline-none transition-shadow duration-300 hover:shadow-orange-500/40 focus-visible:ring-2 focus-visible:ring-orange-200 sm:w-auto sm:px-4"
        )}
      >
        {/* Moving shine sweep */}
        {!reduce && (
          <motion.span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/3 -skew-x-12 bg-white/50 blur-[2px]"
            initial={{ x: "-100%" }}
            animate={{ x: "450%" }}
            transition={{
              duration: 1.4,
              ease: "easeInOut",
              repeat: Infinity,
              repeatDelay: 3.2,
            }}
          />
        )}

        <Code2 className="relative size-4 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" />
        <span className="relative hidden sm:inline">Open IDE</span>
        <ArrowUpRight className="relative hidden size-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 sm:block" />

        {/* Ready dot, phones only (icon-only button) */}
        <span className="absolute right-1 top-1 flex size-1.5 sm:hidden">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-black/40" />
          <span className="relative inline-flex size-1.5 rounded-full bg-black/70" />
        </span>
      </Link>
    </motion.div>
  );
}