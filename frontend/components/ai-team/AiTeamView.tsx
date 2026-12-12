"use client";

import { useEffect, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import { useQuery } from "convex/react";
import {
  Activity,
  Bot,
  CircleCheck,
  CirclePause,
  Cpu,
  Gauge,
  GitBranch,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { Skeleton } from "@/components/ui/skeleton";

import AgentCard from "./AgentCard";
import ConfigureAgentDialog, {
  type AgentDefaults,
} from "./ConfigureAgentDialog";
import AgentOffNotice from "./AgentOffNotice";
import SpendNotice from "./SpendNotice";
import AgentActivityDrawer from "./AgentActivityDrawer";
import MonthlySpendingCard from "./MonthlySpendingCard";
import LiveAgentOffice from "@/components/office/LiveAgentOffice";

type DonutSegment = {
  label: string;
  value: number;
  color: string;
};

function DonutChart({
  segments,
  total,
  centerValue,
  centerLabel,
}: {
  segments: DonutSegment[];
  total: number;
  centerValue: string;
  centerLabel: string;
}) {
  let cursor = 0;
  const gradient = segments.filter((segment) => segment.value > 0)
    .map((segment) => {
      const start = cursor;
      const end = total > 0 ? cursor + (segment.value / total) * 100 : cursor;
      cursor = end;
      return `${segment.color} ${start}% ${end}%`;
    })
    .join(", ");

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div
        className="relative h-36 w-36 shrink-0 rounded-full"
        style={{
          background:
            total > 0 && gradient
              ? `conic-gradient(${gradient})`
              : "conic-gradient(rgba(255,255,255,0.10) 0% 100%)",
        }}
        role="img"
        aria-label={`${centerLabel}: ${centerValue}`}
      >
        <div className="absolute inset-3.25 flex flex-col items-center justify-center rounded-full border border-white/6 bg-[#111916]">
          <span className="text-2xl font-semibold tabular-nums text-white">
            {centerValue}
          </span>
          <span className="mt-1 text-[10px] uppercase tracking-[0.12em] text-white/40">
            {centerLabel}
          </span>
        </div>
      </div>

      <div className="w-full space-y-3">
        {segments.map((segment) => {
          const percentage = total > 0 ? Math.round((segment.value / total) * 100) : 0;

          return (
            <div key={segment.label}>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-sm"
                    style={{ backgroundColor: segment.color }}
                  />
                  <span className="truncate text-xs text-white/55">
                    {segment.label}
                  </span>
                </div>
                <span className="shrink-0 font-mono text-xs text-white/80">
                  {segment.value.toLocaleString()}
                  <span className="ml-1 text-white/30">({percentage}%)</span>
                </span>
              </div>
              <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                <div
                  className="h-full rounded-full transition-all duration-700"
                  style={{
                    width: `${percentage}%`,
                    backgroundColor: segment.color,
                  }}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function AnalyticsCard({
  eyebrow,
  title,
  description,
  children,
}: {
  eyebrow: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="bg-card h-fit relative min-w-0 overflow-hidden rounded-3xl p-5 sm:p-6">
      <div className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full blur-[75px]" />
      <div className="relative">
        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-emerald-300/65">
          {eyebrow}
        </p>
        <h3 className="mt-2 text-base font-semibold text-white">{title}</h3>
        <p className="mt-1 text-xs leading-5 text-white/40">{description}</p>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}

export default function AiTeamView() {
  const overview = useQuery(api.agents.getTeamOverview);
  const spending = useQuery(api.agents.getSpendingSummary);

  const [configuringId, setConfiguringId] = useState<Id<"agents"> | null>(null);

  const [activity, setActivity] = useState<{
    id: Id<"agents">;
    open: boolean;
  } | null>(null);

  const [defaults, setDefaults] = useState<Record<string, AgentDefaults> | null>(null);

  const [defaultsState, setDefaultsState] = useState<
    "loading" | "ready" | "error"
  >("loading");

  useEffect(() => {
    let cancelled = false;

    fetch("/api/agents/defaults")
      .then(async (response) => {
        if (!response.ok) {
          throw new Error("Request failed");
        }

        const data = await response.json();

        if (!cancelled) {
          setDefaults(data.agents);
          setDefaultsState("ready");
        }
      })
      .catch(() => {
        if (!cancelled) {
          setDefaultsState("error");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const isLoading = overview === undefined;

  const configuringAgent = overview?.agents.find(
      (agent) => agent._id === configuringId
    ) ?? null;

  const activityAgent = overview?.agents.find(
      (agent) => agent._id === activity?.id
    ) ?? null;

  const workingCount = overview?.totals.workingCount ?? 0;
  const activeCount = overview?.totals.activeCount ?? 0;
  const totalCount = overview?.totals.totalCount ?? 0;

  return (
    <div className="relative isolate mx-auto flex w-full min-w-0 max-w-[1700px] flex-col gap-8 overflow-hidden px-1 pb-14 sm:px-2 lg:gap-10">
      <style jsx global>{`
        @keyframes dashboard-enter {
          from {
            opacity: 0;
            transform: translateY(24px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes dashboard-float {
          0%, 100% {
            transform: translate3d(0, 0, 0);
          }
          50% {
            transform: translate3d(24px, -28px, 0);
          }
        }

        @keyframes dashboard-float-reverse {
          0%, 100% {
            transform: translate3d(0, 0, 0);
          }
          50% {
            transform: translate3d(-20px, 22px, 0);
          }
        }

        @keyframes dashboard-orbit {
          from {
            transform: rotate(0deg) translateX(9px) rotate(0deg);
          }
          to {
            transform: rotate(360deg) translateX(9px) rotate(-360deg);
          }
        }

        @keyframes dashboard-beam {
          0% {
            left: -30%;
          }
          100% {
            left: 110%;
          }
        }

        @keyframes dashboard-pulse {
          0%, 100% {
            transform: scale(1);
            opacity: 1;
          }
          50% {
            transform: scale(0.72);
            opacity: 0.45;
          }
        }

        @keyframes dashboard-particle {
          0% {
            transform: translateY(12px) scale(0.5);
            opacity: 0;
          }
          20% {
            opacity: 0.8;
          }
          80% {
            opacity: 0.6;
          }
          100% {
            transform: translateY(-45px) scale(1.2);
            opacity: 0;
          }
        }

        @keyframes dashboard-progress {
          0% {
            transform: scaleX(0.3);
          }
          50% {
            transform: scaleX(1);
          }
          100% {
            transform: scaleX(0.3);
          }
        }

        @keyframes dashboard-rotate {
          from {
            transform: rotate(0deg);
          }
          to {
            transform: rotate(360deg);
          }
        }

        .dashboard-enter {
          animation: dashboard-enter 700ms cubic-bezier(.2,.75,.25,1) both;
        }

        .dashboard-delay-1 {
          animation-delay: 100ms;
        }

        .dashboard-delay-2 {
          animation-delay: 180ms;
        }

        .dashboard-delay-3 {
          animation-delay: 260ms;
        }

        .dashboard-delay-4 {
          animation-delay: 340ms;
        }

        .dashboard-float {
          animation: dashboard-float 9s ease-in-out infinite;
        }

        .dashboard-float-reverse {
          animation: dashboard-float-reverse 11s ease-in-out infinite;
        }

        .dashboard-orbit {
          animation: dashboard-orbit 9s linear infinite;
        }

        .dashboard-pulse {
          animation: dashboard-pulse 1.8s ease-in-out infinite;
        }

        .dashboard-beam {
          animation: dashboard-beam 3.5s ease-in-out infinite;
        }

        .dashboard-particle {
          animation: dashboard-particle 3.5s ease-in-out infinite;
        }

        .dashboard-rotate {
          animation: dashboard-rotate 18s linear infinite;
        }

        .dashboard-progress {
          animation: dashboard-progress 3s ease-in-out infinite;
          transform-origin: left;
        }

        .dashboard-glass {
          background:
            linear-gradient(
              // 145deg,
              rgba(255,255,255,0.075),
              rgba(255,255,255,0.025) 55%,
              rgba(255,255,255,0.045)
            );
          border: 1px solid rgba(255,255,255,0.09);
          box-shadow:
            inset 0 1px 0 rgba(255,255,255,0.07),
            0 18px 55px rgba(0,0,0,0.14);
          backdrop-filter: blur(20px);
        }

        .dashboard-grid {
          background-image:
            linear-gradient(rgba(255,255,255,0.035) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.035) 1px, transparent 1px);
          background-size: 36px 36px;
          mask-image: linear-gradient(to bottom, black, transparent 90%);
        }

        .dashboard-status-line {
          position: relative;
          overflow: hidden;
        }

        .dashboard-status-line::after {
          content: "";
          position: absolute;
          top: 0;
          bottom: 0;
          width: 35%;
          background: linear-gradient(
            90deg,
            transparent,
            rgba(255,255,255,0.5),
            transparent
          );
          animation: dashboard-beam 3s linear infinite;
        }

        .dashboard-agent-grid {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 16px;
        }

        @media (min-width: 640px) {
          .dashboard-agent-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (min-width: 1280px) {
          .dashboard-agent-grid {
            grid-template-columns: repeat(var(--agent-count), minmax(0, 1fr));
          }
        }

        .dashboard-agent-item {
          min-width: 0;
          opacity: 0;
          animation: dashboard-enter 650ms cubic-bezier(.2,.75,.25,1) forwards;
          transition:
            transform 300ms cubic-bezier(.2,.75,.25,1),
            filter 300ms ease;
        }

        .dashboard-agent-item:hover {
          transform: translateY(-7px);
          filter: brightness(1.12);
        }

        .dashboard-health-card {
          transition:
            transform 350ms ease,
            border-color 350ms ease,
            background 350ms ease;
        }

        .dashboard-health-card:hover {
          transform: translateY(-4px);
          border-color: rgba(52,211,153,0.22);
          background-color: rgba(255,255,255,0.045);
        }

        .dashboard-health-bar {
          height: 100%;
          transition: width 900ms cubic-bezier(.2,.75,.25,1);
        }

        .dashboard-office-shell {
          transition:
            border-color 300ms ease,
            box-shadow 300ms ease;
        }

        .dashboard-office-shell:hover {
          border-color: rgba(52,211,153,0.2);
          box-shadow:
            inset 0 1px 0 rgba(255,255,255,0.07),
            0 20px 65px rgba(16,185,129,0.07);
        }

        @media (max-width: 1279px) {
          .dashboard-agent-grid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 639px) {
          .dashboard-agent-grid {
            grid-template-columns: minmax(0, 1fr);
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .dashboard-enter,
          .dashboard-float,
          .dashboard-float-reverse,
          .dashboard-orbit,
          .dashboard-pulse,
          .dashboard-beam,
          .dashboard-particle,
          .dashboard-rotate,
          .dashboard-progress,
          .dashboard-agent-item {
            animation: none !important;
            opacity: 1 !important;
            transform: none !important;
          }

          .dashboard-agent-item,
          .dashboard-health-card,
          .dashboard-office-shell,
          .dashboard-health-bar {
            transition: none !important;
          }
        }
      `}</style>

      {/* Background atmosphere */}
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        {Array.from({ length: 12 }).map((_, index) => (
          <span
            key={index}
            className="dashboard-particle absolute h-1 w-1 rounded-full bg-emerald-300/60"
            style={{
              left: `${8 + ((index * 17) % 88)}%`,
              top: `${100 + ((index * 23) % 80)}px`,
              animationDelay: `${index * 280}ms`,
            }}
          />
        ))}
      </div>

      {/* Header */}
      <header className="dashboard-enter relative flex flex-col justify-between gap-5 pt-2 sm:flex-row sm:items-center">
        <div>
          <div className="mb-3 flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="dashboard-pulse absolute h-full w-full rounded-full bg-emerald-400" />
              <span className="relative h-2 w-2 rounded-full bg-emerald-400" />
            </span>
          </div>

          <h1 className="text-3xl font-semibold tracking-tighter text-white sm:text-4xl lg:text-[42px]">
            Your AI{" "}
            <span className="bg-linear-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent">
              Team
            </span>
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-white/45">
            {overview?.workspace.repositoryFullName ? (
              <>
                Your agents are collaborating on{" "}
                <span className="font-mono text-white/75">
                  {overview.workspace.repositoryFullName}
                </span>
                .
              </>
            ) : (
              "Your autonomous engineering team, working together in one workspace."
            )}{" "}
            Monitor execution, configure agents, and track usage.
          </p>
        </div>
      </header>

      {/* Main content */}
      {overview === undefined ? (
        <div className="space-y-7">
          <Skeleton className="h-64 rounded-3xl bg-white/5" />
          <Skeleton className="h-72 rounded-3xl bg-white/5" />
          <Skeleton className="h-80 rounded-3xl bg-white/5" />
        </div>
      ) : overview === null ? (
        <div className="dashboard-enter dashboard-glass flex min-h-82.5 flex-col items-center justify-center rounded-3xl px-6 text-center">
          <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/10 bg-white/4">
            <Cpu className="h-7 w-7 text-white/40" />
          </div>

          <h2 className="text-lg font-semibold text-white">
            No active workspace
          </h2>

          <p className="mt-2 max-w-sm text-sm leading-6 text-white/45">
            Select a workspace to bring your AI engineering team online.
          </p>
        </div>
      ) : (
        <>
          <section className="dashboard-enter dashboard-delay-1">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-amber-400/15 bg-amber-400/8">
                    <Gauge className="h-4 w-4 text-amber-300" />
                  </span>

                  <h2 className="text-lg font-semibold tracking-tight text-white">
                    Spending Overview
                  </h2>
                </div>

                <p className="text-xs text-white/40">
                  Monitor your AI team's credit consumption and monthly usage.
                </p>
              </div>

              <span className="w-fit rounded-full border border-amber-400/15 bg-amber-400/6 px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-amber-300/80">
                Monthly usage
              </span>
            </div>

            <div className="relative">
              <MonthlySpendingCard summary={spending} />
            </div>

            {(() => {
              const grantedCents = Math.max(
                overview.credits?.totalGrantedCents ?? 0,
                0
              );
              const balanceCents = Math.max(
                overview.credits?.balanceCents ?? 0,
                0
              );
              const usedCents = Math.max(grantedCents - balanceCents, 0);
              const creditTotal = grantedCents > 0 ? grantedCents : 0;

              const formatCredits = (cents: number) => new Intl.NumberFormat("en-IN", {
                  style: "currency",
                  currency: "INR",
                  maximumFractionDigits: 0,
                }).format(cents / 100);

              const totalAgents = overview.totals.totalCount;
              const workingAgents = overview.totals.workingCount;
              const enabledAgents = overview.totals.activeCount;
              const availableAgents = Math.max(
                enabledAgents - workingAgents,
                0
              );
              const disabledAgents = Math.max(
                totalAgents - enabledAgents,
                0
              );

              return (
                <div className="mt-4 grid gap-4 xl:grid-cols-2">
                  <AnalyticsCard
                    eyebrow="Credit analytics"
                    title="Credit utilization"
                    description="How your granted credits are split between usage and remaining balance."
                  >
                    {creditTotal > 0 ? (
                      <DonutChart
                        total={creditTotal}
                        centerValue={`${Math.round(
                          (usedCents / creditTotal) * 100
                        )}%`}
                        centerLabel="utilized"
                        segments={[
                          {
                            label: "Consumed",
                            value: Math.min(usedCents, creditTotal),
                            color: "#f59e0b",
                          },
                          {
                            label: "Remaining",
                            value: Math.min(balanceCents, creditTotal),
                            color: "#34d399",
                          },
                        ]}
                      />
                    ) : (
                      <div className="flex min-h-36 items-center justify-center rounded-2xl border border-dashed border-white/10 px-5 text-center text-xs text-white/40">
                        Credit grant information is not available yet.
                      </div>
                    )}

                    {creditTotal > 0 && (
                      <div className="mt-5 grid grid-cols-2 gap-3">
                        <div className="rounded-2xl border border-white/[0.07] bg-white/2.5 p-3">
                          <p className="text-[10px] text-white/40">
                            Consumed
                          </p>
                          <p className="mt-1 text-sm font-semibold text-amber-300">
                            {formatCredits(usedCents)}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-white/[0.07] bg-white/2.5 p-3">
                          <p className="text-[10px] text-white/40">
                            Remaining
                          </p>
                          <p className="mt-1 text-sm font-semibold text-emerald-300">
                            {formatCredits(balanceCents)}
                          </p>
                        </div>
                      </div>
                    )}
                  </AnalyticsCard>

                  <AnalyticsCard
                    eyebrow="Team analytics"
                    title="Agent status"
                    description="Current distribution of agents across your workspace."
                  >
                    {totalAgents > 0 ? (
                      <div className="pt-3">
                        <div className="mb-5 flex items-center justify-between">
                          <span className="text-xs text-white/40">Total agents</span>
                          <span className="text-xl font-semibold text-white">
                            {totalAgents}
                          </span>
                        </div>

                        <div className="relative h-48">
                          <svg
                            viewBox="0 0 400 180"
                            className="h-full w-full"
                            preserveAspectRatio="none"
                          >
                            {[30, 70, 110, 150].map((y) => (
                              <line
                                key={y}
                                x1="35"
                                y1={y}
                                x2="385"
                                y2={y}
                                stroke="white"
                                strokeOpacity="0.08"
                                strokeDasharray="4 4"
                              />
                            ))}

                            {[
                              {
                                value: workingAgents,
                                color: "#34d399",
                                x: 75,
                              },
                              {
                                value: availableAgents,
                                color: "#22d3ee",
                                x: 210,
                              },
                              {
                                value: disabledAgents,
                                color: "#818cf8",
                                x: 345,
                              },
                            ].map((item, index, arr) => {
                              const y =
                                150 - (item.value / Math.max(totalAgents, 1)) * 120;

                              const points = arr.map((point) => ({
                                x: point.x,
                                y:
                                  150 -
                                  (point.value / Math.max(totalAgents, 1)) * 120,
                              }));

                              return (
                                <g key={index}>
                                  {index === 0 && (
                                    <>
                                      <path
                                        d={`M ${points[0].x} ${points[0].y} Q 142 ${points[0].y} 210 ${points[1].y} T 345 ${points[2].y}`}
                                        fill="none"
                                        stroke="#34d399"
                                        strokeWidth="2.5"
                                        strokeLinecap="round"
                                        opacity="0.9"
                                      />
                                    </>
                                  )}
                                  <circle
                                    cx={item.x}
                                    cy={y}
                                    r="5"
                                    fill={item.color}
                                    stroke="#17191d"
                                    strokeWidth="2"
                                  />
                                </g>
                              );
                            })}
                          </svg>

                          <div className="absolute inset-x-0 bottom-0 flex justify-around">
                            {["Working", "Available", "Disabled"].map((label) => (
                              <span key={label} className="text-[10px] text-white/40">
                                {label}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="mt-6 grid grid-cols-3 gap-3">
                          {[
                            { label: "Working", value: workingAgents, color: "text-emerald-300" },
                            { label: "Available", value: availableAgents, color: "text-cyan-300" },
                            { label: "Disabled", value: disabledAgents, color: "text-indigo-300" },
                          ].map((item) => (
                            <div
                              key={item.label}
                              className="rounded-xl border border-white/6 bg-white/2.5 p-3"
                            >
                              <p className="text-[10px] text-white/40">{item.label}</p>
                              <p className={`mt-1 text-lg font-semibold ${item.color}`}>
                                {item.value}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="flex min-h-48 items-center justify-center rounded-2xl border border-dashed border-white/10 px-5 text-center text-xs text-white/40">
                        Add agents to see your team's status.
                      </div>
                    )}
                  </AnalyticsCard>
                </div>
              );
            })()}

            <div className="mt-4">
              <SpendNotice
                agents={overview.agents}
                creditsBalanceCents={
                  overview.credits?.balanceCents ?? null
                }
              />
            </div>
          </section>
          
          <section className="dashboard-enter dashboard-delay-2">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-violet-400/15 bg-violet-400/8">
                    <Bot className="h-4 w-4 text-violet-300" />
                  </span>

                  <h2 className="text-lg font-semibold tracking-tight text-white">
                    Your Agents
                  </h2>
                </div>

                <p className="text-xs text-white/40">
                  Configure, monitor, and manage each member of your team.
                </p>
              </div>

              <div className="flex w-fit items-center gap-2 rounded-full border border-white/8 bg-white/[0.035] px-3 py-1.5">
                <span className="dashboard-pulse h-1.5 w-1.5 rounded-full bg-violet-400" />

                <span className="text-[11px] text-white/60">
                  {overview.agents.length}{" "}
                  {overview.agents.length === 1 ? "agent" : "agents"} configured
                </span>
              </div>
            </div>

            <div className="mb-4">
              <AgentOffNotice agents={overview.agents} />
            </div>

            {overview.agents.length > 0 ? (
              <div
                className="dashboard-agent-grid"
                style={
                  {
                    "--agent-count": overview.agents.length,
                  } as CSSProperties
                }
              >
                {overview.agents.map((agent, index) => (
                  <div
                    key={agent._id}
                    className="dashboard-agent-item"
                    style={{ animationDelay: `${index * 100}ms` }}
                  >
                    <AgentCard
                      agent={agent}
                      onActivity={() =>
                        setActivity({ id: agent._id, open: true })
                      }
                      onConfigure={() => setConfiguringId(agent._id)}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <div className="dashboard-glass flex min-h-57.5 flex-col items-center justify-center rounded-3xl p-8 text-center">
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/4">
                  <Bot className="h-6 w-6 text-white/35" />
                </div>

                <p className="text-sm font-semibold text-white/80">
                  No agents configured
                </p>

                <p className="mt-1 max-w-xs text-xs leading-5 text-white/40">
                  Your workspace does not have any agents yet.
                </p>
              </div>
            )}
          </section>

          <section className="dashboard-enter dashboard-delay-3">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-400/15 bg-emerald-400/8">
                    <Sparkles className="h-4 w-4 text-emerald-300" />
                  </span>

                  <h2 className="text-lg font-semibold tracking-tight text-white">
                    Live Agent Office
                  </h2>
                </div>

                <p className="text-xs text-white/40">
                  See your autonomous engineering team in action.
                </p>
              </div>

              <div className="flex w-fit items-center gap-2 rounded-full border border-emerald-400/15 bg-emerald-400/6 px-3 py-1.5">
                <span className="relative flex h-2 w-2">
                  <span className="dashboard-pulse absolute h-full w-full rounded-full bg-emerald-400" />
                  <span className="relative h-2 w-2 rounded-full bg-emerald-400" />
                </span>

                <span className="text-[10px] font-semibold tracking-[0.12em] text-emerald-300/90">
                  LIVE ENVIRONMENT
                </span>
              </div>
            </div>

            <div className="relative">
              <LiveAgentOffice agents={overview.agents} />
            </div>
          </section>

          <section className="dashboard-enter dashboard-delay-4">
            <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl border border-cyan-400/15 bg-cyan-400/8">
                    <ShieldCheck className="h-4 w-4 text-cyan-300" />
                  </span>

                  <h2 className="text-lg font-semibold tracking-tight text-white">
                    Workspace Health
                  </h2>
                </div>

                <p className="text-xs text-white/40">
                  An operational snapshot of your repository and agent availability.
                </p>
              </div>

              <span className="w-fit rounded-full border border-white/8 bg-white/[0.035] px-3 py-1.5 text-[10px] uppercase tracking-[0.12em] text-white/40">
                Workspace status
              </span>
            </div>

            {(() => {
              const total = overview.totals.totalCount;
              const active = overview.totals.activeCount;
              const working = overview.totals.workingCount;

              const idle = Math.max(active - working, 0);
              const disabled = Math.max(total - active, 0);

              const activePercentage =
                total > 0
                  ? Math.min((active / total) * 100, 100)
                  : 0;

              const workingPercentage =
                total > 0
                  ? Math.min((working / total) * 100, 100)
                  : 0;

              return (
                <div className="grid gap-4 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
                  {/* Agent availability panel */}
                  <div className="bg-card relative overflow-hidden rounded-3xl p-5 sm:p-7">
                    <div className="mb-6 flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-semibold text-white/85">
                          Agent availability
                        </h3>

                        <p className="mt-1 text-xs text-white/35">
                          Current team distribution
                        </p>
                      </div>

                      <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-400/15 bg-emerald-400/8">
                        <Activity className="h-4 w-4 text-emerald-300" />
                      </div>
                    </div>

                    {/* Enabled agents progress */}
                    <div className="mb-6">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-xs text-white/45">
                          Enabled agents
                        </span>

                        <span className="font-mono text-xs text-white/75">
                          {active}/{total}
                        </span>
                      </div>

                      <div className="flex h-2 overflow-hidden rounded-full bg-white/[0.07]">
                        <div
                          className="dashboard-health-bar rounded-full bg-linear-to-r from-emerald-500 to-emerald-300"
                          style={{ width: `${activePercentage}%` }}
                        />
                      </div>
                    </div>

                    <div className="space-y-4">
                      {/* Working */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400/9">
                            <Zap className="h-4 w-4 text-emerald-300" />
                          </span>

                          <div>
                            <p className="text-xs font-medium text-white/80">
                              Working
                            </p>

                            <p className="text-[10px] text-white/35">
                              Currently executing
                            </p>
                          </div>
                        </div>

                        <span className="font-mono text-lg font-semibold tabular-nums text-emerald-300">
                          {working}
                        </span>
                      </div>

                      <div className="h-px bg-white/6" />

                      {/* Available */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-cyan-400/9">
                            <CircleCheck className="h-4 w-4 text-cyan-300" />
                          </span>

                          <div>
                            <p className="text-xs font-medium text-white/80">
                              Available
                            </p>

                            <p className="text-[10px] text-white/35">
                              Enabled and not working
                            </p>
                          </div>
                        </div>

                        <span className="font-mono text-lg font-semibold tabular-nums text-cyan-300">
                          {idle}
                        </span>
                      </div>

                      <div className="h-px bg-white/6" />

                      {/* Disabled */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/6">
                            <CirclePause className="h-4 w-4 text-white/45" />
                          </span>

                          <div>
                            <p className="text-xs font-medium text-white/80">
                              Disabled
                            </p>

                            <p className="text-[10px] text-white/35">
                              Currently not enabled
                            </p>
                          </div>
                        </div>

                        <span className="font-mono text-lg font-semibold tabular-nums text-white/55">
                          {disabled}
                        </span>
                      </div>
                    </div>

                    {/* Working ratio */}
                    <div className="mt-7 rounded-2xl border border-white/[0.07] bg-white/2.5 p-4">
                      <div className="mb-2 flex items-center justify-between">
                        <span className="text-[11px] text-white/45">
                          Team execution capacity
                        </span>

                        <span className="font-mono text-xs text-emerald-300">
                          {Math.round(workingPercentage)}%
                        </span>
                      </div>

                      <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                        <div
                          className="dashboard-health-bar h-full rounded-full bg-linear-to-r from-cyan-400 to-emerald-400"
                          style={{ width: `${workingPercentage}%` }}
                        />
                      </div>

                      <p className="mt-2 text-[10px] leading-4 text-white/30">
                        Percentage of configured agents currently working.
                      </p>
                    </div>
                  </div>
                </div>
              );
            })()}
          </section>
        </>
      )}

      {/* Configure agent dialog */}
      {overview && configuringAgent && (
        <ConfigureAgentDialog
          key={configuringAgent._id}
          agent={configuringAgent}
          repositoryFullName={overview.workspace.repositoryFullName}
          month={overview.month}
          defaults={defaults?.[configuringAgent.key] ?? null}
          defaultsState={defaultsState}
          onClose={() => setConfiguringId(null)}
        />
      )}

      {/* Activity drawer */}
      {activityAgent && (
        <AgentActivityDrawer
          key={activityAgent._id}
          agent={activityAgent}
          open={activity?.open ?? false}
          onClose={() =>
            setActivity((current) =>
              current ? { ...current, open: false } : current
            )
          }
        />
      )}
    </div>
  );
}