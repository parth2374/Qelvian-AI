"use client";

import { useQuery } from "convex/react";
import { motion } from "framer-motion";
import { GitMerge, Hand } from "lucide-react";

import { AGENT_THEME } from "@/components/ai-team/agent-theme";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { api } from "@/convex/_generated/api";
import { AGENTS, STAGE_TO_AGENT } from "@/convex/agentCatalog";
import { cn } from "@/lib/utils";

type Step = {
  id: string;
  title: string;
  detail: string;
  stage?: string;
  human?: "approve" | "merge";
};

const STEPS: Step[] = [
  { id: "baseline", stage: "baseline_testing", title: "Baseline check", detail: "Runs the existing tests first, so new failures can be told apart from old ones." },
  { id: "research", stage: "research", title: "Research", detail: "Reads the repository and writes an implementation plan." },
  { id: "plan", human: "approve", title: "Plan approval", detail: "You review the plan before any file is edited." },
  { id: "development", stage: "development", title: "Development", detail: "Edits files and runs commands in the sandbox to build the change." },
  { id: "testing", stage: "testing", title: "Testing", detail: "Runs the project checks against the new code." },
  { id: "review", stage: "review", title: "Review", detail: "Reads the final diff for correctness, quality and security." },
  { id: "changes", human: "approve", title: "Change approval", detail: "You choose which changes to keep." },
  { id: "final", stage: "final_verification", title: "Final check and pull request", detail: "Re-runs the checks, commits to a new branch, pushes it and opens a pull request." },
  { id: "merge", human: "merge", title: "Merge", detail: "You merge the pull request here or on GitHub." },
];

export default function AiWorkflowDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const overview = useQuery(api.agents.getTeamOverview, open ? {} : "skip");
  const agents = overview?.agents ?? [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader className="pr-8">
          <DialogTitle>AI workflow</DialogTitle>
          <DialogDescription>How a task moves from your request to a pull request you can merge.</DialogDescription>
        </DialogHeader>

        <ol className="relative grid gap-3">
          <motion.span
            aria-hidden
            initial={{ scaleY: 0 }}
            animate={{ scaleY: 1 }}
            transition={{ duration: 1.2, ease: "easeInOut" }}
            style={{ originY: 0 }}
            className="absolute top-4 bottom-4 left-4.5 w-px bg-linear-to-b from-blue-500/60 via-violet-500/60 to-emerald-500/60"
          />

          {STEPS.map((step, index) => {
            const key = step.stage ? STAGE_TO_AGENT[step.stage] : null;
            const theme = key ? AGENT_THEME[key] : null;
            const Icon = theme?.icon ?? (step.human === "merge" ? GitMerge : Hand);
            const live = key ? agents.find((agent) => agent.key === key) : null;
            const definition = key ? AGENTS.find((agent) => agent.key === key) : null;
            const working = Boolean(live && live.status === "working" && live.currentStage === step.stage);

            return (
              <motion.li
                key={step.id}
                initial={{ opacity: 0, x: -16 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: 0.08 * index, type: "spring", stiffness: 220, damping: 22 }}
                className="relative flex gap-3"
              >
                <span className={cn("relative z-10 flex size-9 shrink-0 items-center justify-center rounded-xl text-white", theme?.tile ?? "bg-zinc-700")}>
                  {working && (
                    <motion.span
                      aria-hidden
                      className="absolute inset-0 rounded-xl bg-white/30"
                      animate={{ scale: [1, 1.5], opacity: [0.5, 0] }}
                      transition={{ duration: 1.4, repeat: Infinity, ease: "easeOut" }}
                    />
                  )}
                  <Icon className="relative size-4" />
                </span>

                <div className="min-w-0 flex-1 rounded-xl border bg-card/40 p-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-muted-foreground tabular-nums">{index + 1}</span>
                    <p className="text-sm font-semibold">{step.title}</p>

                    {live && theme && <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-medium", theme.chip)}>{live.name}</span>}
                    {live && !live.isActive && <span className="rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] font-medium text-red-300">Off</span>}
                    {working && <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">Working now</span>}
                    {step.human && <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">You</span>}
                  </div>

                  <p className="mt-1 text-xs text-muted-foreground">{step.detail}</p>
                  {definition && <p className="mt-1 text-[11px] text-muted-foreground/70">{definition.role}</p>}
                </div>
              </motion.li>
            );
          })}
        </ol>
      </DialogContent>
    </Dialog>
  );
}