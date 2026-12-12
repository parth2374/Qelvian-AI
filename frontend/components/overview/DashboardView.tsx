"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import { useUser } from "@clerk/nextjs";
import { MotionConfig, motion } from "framer-motion";

import { api } from "@/convex/_generated/api";
import OverviewStatCards, {
  OverviewStatCardsSkeleton,
} from "./OverviewStatCards";
import WelcomeHeader from "./WelcomeHeader";
import UpcomingTasks from "./UpcomingTasks";
import AiTeamCard from "./AiTeamCard";
import RecentActivity from "./RecentActivity";
import ThroughputChart from "./ThroughputChart";
import PipelineCard from "./PipelineCard";
import NeedsAttention from "./NeedsAttention";
import LiveRuns from "./LiveRuns";
import SpendingCard from "./SpendingCard";
import AgentPerformance from "./AgentPerformance";
import RecentPullRequests from "./RecentPullRequests";

export default function DashboardView() {
  const { user } = useUser();

  // Used only to cut the "last 7 days" charts at the user's local midnight.
  const tzOffsetMinutes = useMemo(() => new Date().getTimezoneOffset(), []);

  const data = useQuery(api.dashboard.getOverview, { tzOffsetMinutes });

  const name =
    user?.fullName || user?.firstName || user?.username || null;

  return (
    // reducedMotion="user": people who turned on "reduce motion" get no movement.
    <MotionConfig reducedMotion="user">
      <div className="relative isolate mx-auto w-full max-w-7xl overflow-x-clip">
        {/* Slow drifting background glow */}
        <motion.div
          aria-hidden
          className="pointer-events-none absolute -top-24 left-1/4 -z-10 size-112 rounded-full bg-blue-500/10 blur-[120px]"
          animate={{ x: [0, 50, 0], y: [0, 30, 0] }}
          transition={{ duration: 16, repeat: Infinity, ease: "easeInOut" }}
        />
        <motion.div
          aria-hidden
          className="pointer-events-none absolute top-40 right-0 -z-10 size-96 rounded-full bg-violet-500/10 blur-[120px]"
          animate={{ x: [0, -40, 0], y: [0, 40, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
        />

        <div className="space-y-5 sm:space-y-6">
          <WelcomeHeader
            name={name}
            workspaceName={data?.workspace.name}
            repositoryFullName={data?.workspace.repositoryFullName}
            repositoryUrl={data?.workspace.repositoryUrl}
          />

          {data === undefined ? (
            <OverviewStatCardsSkeleton />
          ) : data === null ? (
            <div className="rounded-2xl border bg-card/60 px-6 py-14 text-center">
              <p className="text-sm text-muted-foreground">
                Select a workspace to see your overview.
              </p>
              <Link
                href="/workspaces"
                className="mt-3 inline-block text-sm text-primary hover:underline"
              >
                Choose a workspace
              </Link>
            </div>
          ) : (
            <>
              <OverviewStatCards stats={data.stats} weekly={data.weekly} />

              <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
                <UpcomingTasks
                  tasks={data.upcoming}
                  totalOpen={data.stats.openTasks}
                />
                <AiTeamCard />
              </div>

              <RecentActivity />
              <div className="grid gap-4 sm:gap-5 lg:grid-cols-3">
                <div className="lg:col-span-2">
                  <ThroughputChart weekly={data.weekly} />
                </div>
                <PipelineCard
                  pipeline={data.pipeline}
                  doneTotal={data.stats.doneTotal}
                  totalTasks={data.stats.totalTasks}
                />
              </div>

              <div className="grid gap-4 sm:gap-5 lg:grid-cols-2">
                <NeedsAttention items={data.attention} />
                <LiveRuns runs={data.inFlight} />
              </div>
              <div className="grid gap-4 sm:gap-5 lg:grid-cols-5">
                <div className="lg:col-span-2">
                  <SpendingCard />
                </div>
                <div className="lg:col-span-3">
                  <AgentPerformance agents={data.agentPerformance} />
                </div>
              </div>

              <RecentPullRequests pullRequests={data.recentPullRequests} />
            </>
          )}
        </div>
      </div>
    </MotionConfig>
  );
}