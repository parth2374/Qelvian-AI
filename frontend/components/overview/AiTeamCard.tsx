"use client";

import { useQuery } from "convex/react";
import { motion } from "framer-motion";
import { Bot } from "lucide-react";

import { api } from "@/convex/_generated/api";
import { AGENT_THEME } from "@/components/ai-team/agent-theme";
import LiveAgentOffice from "@/components/office/LiveAgentOffice";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import OverviewCard from "./OverviewCard";

// The same live office as the AI Team page, plus a strip with each agent's
// current state. Both update live from Convex.
export default function AiTeamCard() {
  const overview = useQuery(api.agents.getTeamOverview);

  return (
    <OverviewCard
      title="AI team"
      icon={Bot}
      iconClassName="bg-pink-500/15 text-pink-400"
      href="/dashboard/ai-team"
      linkLabel="View team"
      delay={0.12}
      bodyClassName="flex flex-col gap-3 p-4"
    >
      {overview === undefined ? (
        <>
          <Skeleton className="aspect-4/3 w-full rounded-xl" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </>
      ) : overview === null ? (
        <p className="py-10 text-center text-sm text-muted-foreground">
          Select a workspace to see your AI team.
        </p>
      ) : (
        <>
          <motion.div
            initial={{ opacity: 0, scale: 0.97 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6, ease: "easeOut", delay: 0.2 }}
          >
            <LiveAgentOffice agents={overview.agents} bare />
          </motion.div>

          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {overview.agents.map((agent, index) => {
              const theme = AGENT_THEME[agent.key];
              const Icon = theme.icon;
              const working = agent.isActive && agent.status === "working";

              return (
                <motion.li
                  key={agent._id}
                  initial={{ opacity: 0, y: 10 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: 0.35 + index * 0.07 }}
                  className={cn(
                    "flex min-w-0 items-center gap-2 rounded-xl border px-2.5 py-2 transition-colors",
                    working
                      ? "border-emerald-500/30 bg-emerald-500/8"
                      : "border-white/6 bg-white/3"
                  )}
                >
                  <span
                    className={cn(
                      "flex size-6 shrink-0 items-center justify-center rounded-md text-white",
                      theme.tile,
                      !agent.isActive && "opacity-50 grayscale"
                    )}
                  >
                    <Icon className="size-3.5" />
                  </span>

                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-medium">
                      {agent.name}
                    </span>
                    <span className="block truncate text-[10px] text-muted-foreground">
                      {!agent.isActive
                        ? "Off"
                        : working
                          ? "Working..."
                          : "Idle"}
                    </span>
                  </span>

                  <span
                    className={cn(
                      "size-1.5 shrink-0 rounded-full",
                      working
                        ? "animate-pulse bg-emerald-400"
                        : "bg-zinc-500"
                    )}
                  />
                </motion.li>
              );
            })}
          </ul>
        </>
      )}
    </OverviewCard>
  );
}