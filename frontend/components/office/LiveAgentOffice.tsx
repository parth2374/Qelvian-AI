"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";

import { getAgentDefinition, type AgentKey } from "@/convex/agentCatalog";
import { AGENT_THEME } from "@/components/ai-team/agent-theme";
import UsageBar from "@/components/ai-team/UsageBar";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { useNow } from "@/hooks/use-now";
import { formatBudget, formatMoney, percentOf, timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import {
  OFFICE_ASPECT,
  OFFICE_SEATS,
  STAGE_LABELS,
  officeBackground,
  type OfficeSeat,
} from "./office-config";

// The data this component needs. TeamAgent from AI Team already fits it.
export type OfficeAgentState = {
  key: AgentKey;
  name: string;
  isActive: boolean;
  status: "idle" | "working";
  currentStage?: string | null;
  currentTask?: string | null;
  spentCents?: number;
  monthlyBudgetCents?: number;
  lastActivity?: { title: string; createdAt: number } | null;
};

// number = pixels, string = any CSS length ("60rem", "80%", "min(100%, 900px)")
type Size = number | string;

const css = (value: Size) => (typeof value === "number" ? `${value}px` : value);

const ALIGN = { start: "", center: "mx-auto", end: "ml-auto" } as const;

type Mood = "idle" | "working" | "off";

const MOOD_LABEL: Record<Mood, string> = {
  idle: "Idle",
  working: "Working...",
  off: "Off",
};

const MOOD_DOT: Record<Mood, string> = {
  idle: "bg-zinc-400",
  working: "bg-emerald-500",
  off: "bg-zinc-400",
};

const MOOD_PILL: Record<Mood, string> = {
  idle: "border-border bg-muted/50 text-muted-foreground",
  working: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  off: "border-border bg-muted/50 text-muted-foreground",
};

// Text inside the picture scales with the picture, so a small office
// gets small labels and a large one gets bigger labels.
const SCENE_TEXT = { fontSize: "clamp(8px, 1.6cqw, 13px)" };

function moodOf(agent: OfficeAgentState): Mood {
  if (!agent.isActive) return "off";
  return agent.status === "working" ? "working" : "idle";
}

export default function LiveAgentOffice({
  agents,
  width = "100%",
  maxHeight,
  align = "center",
  seats = OFFICE_SEATS,
  title = "Live agent office",
  description = "Watch your agents at their desks. Hover over an agent to see what it's working on.",
  bare = false,
  debug = false,
  className,
}: {
  agents: OfficeAgentState[];
  // Max width of the whole component. It still shrinks on small screens.
  width?: Size;
  // Optional max height of the picture. The picture never stretches:
  // it just gets narrower to fit inside this height.
  maxHeight?: Size;
  align?: keyof typeof ALIGN;
  // Override seat positions for one call site (see "adjusting positions").
  seats?: Record<AgentKey, OfficeSeat>;
  title?: string;
  description?: string;
  // true = only the picture, without the card and heading.
  bare?: boolean;
  // true = draws a dashed box around each person, for positioning.
  debug?: boolean;
  className?: string;
}) {
  const [openKey, setOpenKey] = useState<AgentKey | null>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const now = useNow();

  // Touch screens have no hover: a tap opens the card, a tap elsewhere closes it.
  useEffect(() => {
    if (!openKey) return;

    const close = (event: PointerEvent) => {
      const target = event.target as Element | null;

      if (target?.closest('[data-slot="hover-card-content"]')) return;
      if (target?.closest("[data-office-seat]")) return;

      setOpenKey(null);
    };

    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [openKey]);

  const workingCount = agents.filter((agent) => moodOf(agent) === "working").length;

  const scene = (
    <div
      ref={rootRef}
      className="@container relative mx-auto w-full"
      style={{
        aspectRatio: OFFICE_ASPECT,
        maxWidth:
          maxHeight !== undefined
            ? `calc(${css(maxHeight)} * ${OFFICE_ASPECT})`
            : undefined,
      }}
    >
      <div className="absolute inset-0 overflow-hidden rounded-xl border">
        <Image
          src={officeBackground}
          alt=""
          fill
          sizes="(min-width: 1024px) 900px, 100vw"
          draggable={false}
          className="object-cover select-none"
        />
      </div>

      <div
        className="absolute top-[2.5%] left-[1.5%] z-150 inline-flex items-center gap-[0.5em] rounded-full bg-white/95 px-[0.8em] py-[0.35em] font-medium text-zinc-900 shadow"
        style={SCENE_TEXT}
      >
        <span
          className={cn(
            "size-[0.6em] rounded-full bg-red-500",
            workingCount > 0 && "animate-pulse"
          )}
        />
        Live
        <span className="font-normal text-zinc-500">
          · {workingCount} of {agents.length} working
        </span>
      </div>

      {agents.map((agent) => {
        const seat = seats[agent.key];

        if (!seat) return null;

        const mood = moodOf(agent);
        const theme = AGENT_THEME[agent.key];
        const Icon = theme.icon;
        const role = getAgentDefinition(agent.key)?.role ?? agent.name;

        const spent = agent.spentCents ?? 0;
        const budget = agent.monthlyBudgetCents ?? 0;

        const headline =
          mood === "working"
            ? (agent.currentTask ??
              (agent.currentStage && STAGE_LABELS[agent.currentStage]) ??
              "Working on your task")
            : (agent.lastActivity?.title ?? "No activity yet");

        const detail =
          mood === "working"
            ? ((agent.currentStage && STAGE_LABELS[agent.currentStage]) ??
              "Working on your task")
            : mood === "off"
              ? "Turned off. Switch it on from Configure."
              : "Waiting for the next task.";

        return (
          <div
            key={agent.key}
            className="absolute"
            style={{
              left: `${seat.left}%`,
              top: `${seat.top}%`,
              width: `${seat.width}%`,
              // People lower in the picture are drawn in front.
              zIndex: Math.round(seat.top),
            }}
          >
            <HoverCard
              open={openKey === agent.key}
              onOpenChange={(next) =>
                setOpenKey((current) =>
                  next ? agent.key : current === agent.key ? null : current
                )
              }
            >
              <HoverCardTrigger
                delay={80}
                closeDelay={100}
                render={
                  <button
                    type="button"
                    data-office-seat=""
                    aria-label={`${agent.name}: ${MOOD_LABEL[mood]}`}
                    onClick={() => setOpenKey(agent.key)}
                    className={cn(
                      "relative block w-full cursor-pointer rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring",
                      debug && "outline-1 outline-dashed outline-fuchsia-500"
                    )}
                  />
                }
              >
                <Image
                  src={seat.image}
                  alt={`${agent.name} agent`}
                  width={0}
                  height={0}
                  sizes="(min-width: 1024px) 160px, 25vw"
                  draggable={false}
                  className={cn(
                    "block h-auto w-full select-none transition",
                    mood === "working" &&
                      "drop-shadow-[0_0_10px_rgba(16,185,129,0.6)]",
                    mood === "off" && "opacity-60 grayscale"
                  )}
                />

                <span
                  className="absolute left-1/2 inline-flex -translate-x-1/2 -translate-y-3/4 items-center gap-[0.5em] rounded-full bg-white/95 px-[0.7em] py-[0.2em] font-medium whitespace-nowrap text-zinc-900 shadow"
                  style={{ ...SCENE_TEXT, top: `${seat.labelY ?? 0}%` }}
                >
                  <span
                    className={cn(
                      "size-[0.65em] rounded-full",
                      MOOD_DOT[mood],
                      mood === "working" && "animate-pulse"
                    )}
                  />
                  {MOOD_LABEL[mood]}
                </span>
              </HoverCardTrigger>

              <HoverCardContent
                side="top"
                align="center"
                sideOffset={8}
                className="w-72 max-w-[calc(100vw-2rem)] gap-0 rounded-2xl p-0"
              >
                <div className="flex items-center gap-3 p-4">
                  <div className="relative shrink-0">
                    <div
                      className={cn(
                        "flex size-10 items-center justify-center rounded-xl text-white",
                        theme.tile
                      )}
                    >
                      <Icon className="size-5" />
                    </div>
                    <span
                      className={cn(
                        "absolute -right-0.5 -bottom-0.5 size-3 rounded-full border-2 border-popover",
                        MOOD_DOT[mood]
                      )}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{agent.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{role}</p>
                  </div>

                  <span
                    className={cn(
                      "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium",
                      MOOD_PILL[mood]
                    )}
                  >
                    <span className={cn("size-1.5 rounded-full", MOOD_DOT[mood])} />
                    {MOOD_LABEL[mood]}
                  </span>
                </div>

                <div className="space-y-1 border-t p-4">
                  <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                    {mood === "working" ? "Working on" : "Last activity"}
                  </p>

                  <p className="text-sm font-medium wrap-break-word">{headline}</p>

                  {mood !== "working" && agent.lastActivity && (
                    <p className="text-xs text-muted-foreground">
                      · {timeAgo(agent.lastActivity.createdAt, now)}
                    </p>
                  )}

                  <p className="text-xs text-muted-foreground">{detail}</p>
                </div>

                {budget > 0 && (
                  <div className="border-t p-4">
                    <div className="flex items-baseline justify-between gap-3 text-xs">
                      <span className="text-muted-foreground">Spent this month</span>
                      <span className="font-semibold">
                        {formatMoney(spent)} of {formatBudget(budget)}
                      </span>
                    </div>

                    <div className="mt-2">
                      <UsageBar
                        percent={percentOf(spent, budget)}
                        barClassName={theme.bar}
                      />
                    </div>
                  </div>
                )}
              </HoverCardContent>
            </HoverCard>
          </div>
        );
      })}
    </div>
  );

  if (bare) {
    return (
      <div
        className={cn("w-full", ALIGN[align], className)}
        style={{ maxWidth: css(width) }}
      >
        {scene}
      </div>
    );
  }

  return (
    <section
      className={cn(
        "w-full rounded-2xl border bg-card p-3 sm:p-5",
        ALIGN[align],
        className
      )}
      style={{ maxWidth: css(width) }}
    >
      <div className="mt-4">{scene}</div>
    </section>
  );
}