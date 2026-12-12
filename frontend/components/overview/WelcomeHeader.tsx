"use client";

import { motion } from "framer-motion";
import { ArrowUpRight, GitBranch } from "lucide-react";

import { Skeleton } from "@/components/ui/skeleton";

export default function WelcomeHeader({
  name,
  workspaceName,
  repositoryFullName,
  repositoryUrl,
}: {
  name: string | null;
  workspaceName?: string;
  repositoryFullName?: string | null;
  repositoryUrl?: string | null;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <motion.h1
          initial={{ opacity: 0, y: -14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
          className="text-2xl font-bold tracking-tight sm:text-3xl"
        >
          Welcome
          {name ? (
            <>
              ,{" "}
              <motion.span
                initial={{ opacity: 0, filter: "blur(8px)" }}
                animate={{ opacity: 1, filter: "blur(0px)" }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="bg-linear-to-r from-white via-white to-white/50 bg-clip-text text-transparent"
              >
                {name}
              </motion.span>
            </>
          ) : null}
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.1, ease: "easeOut" }}
          className="mt-1 text-sm text-muted-foreground"
        >
          {workspaceName ? (
            <>
              Here&apos;s what&apos;s happening in{" "}
              <span className="font-medium text-foreground/80">
                {workspaceName}
              </span>
              .
            </>
          ) : (
            <Skeleton className="mt-2 h-4 w-56" />
          )}
        </motion.p>
      </div>

      {repositoryFullName && (
        <motion.a
          href={repositoryUrl ?? undefined}
          target="_blank"
          rel="noreferrer"
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.45, delay: 0.2, ease: "easeOut" }}
          whileHover={{ y: -2 }}
          className="group inline-flex w-fit max-w-full items-center gap-2 rounded-full border border-white/10 bg-white/4 px-3.5 py-1.5 text-xs text-muted-foreground transition-colors hover:border-white/20 hover:text-foreground"
        >
          <GitBranch className="size-3.5 shrink-0" />
          <span className="truncate">{repositoryFullName}</span>
          <ArrowUpRight className="size-3.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
        </motion.a>
      )}
    </div>
  );
}