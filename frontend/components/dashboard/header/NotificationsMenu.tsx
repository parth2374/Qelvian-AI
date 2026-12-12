"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useQuery } from "convex/react";
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useReducedMotion,
} from "framer-motion";
import {
  ArrowRight,
  BellRing,
  CircleCheck,
  CircleX,
  GitPullRequest,
  Play,
  Settings2,
  TriangleAlert,
  UserPlus,
  type LucideIcon,
} from "lucide-react";

import { api } from "@/convex/_generated/api";
import type { ActivityEntry } from "@/components/activity/ActivityItem";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { HeaderSummary } from "./types";

const STORAGE_KEY = "qelvian:notifications-seen";

const STYLE: Record<ActivityEntry["type"], { icon: LucideIcon; tile: string }> =
  {
    run_started: { icon: Play, tile: "bg-amber-500/15 text-amber-400" },
    pull_request_opened: {
      icon: GitPullRequest,
      tile: "bg-violet-500/15 text-violet-400",
    },
    build_failed: {
      icon: TriangleAlert,
      tile: "bg-amber-500/15 text-amber-400",
    },
    stage_failed: { icon: CircleX, tile: "bg-red-500/15 text-red-400" },
    stage_completed: {
      icon: CircleCheck,
      tile: "bg-emerald-500/15 text-emerald-400",
    },
    agent_joined: { icon: UserPlus, tile: "bg-pink-500/15 text-pink-400" },
    config_updated: { icon: Settings2, tile: "bg-sky-500/15 text-sky-400" },
  };

function readSeen() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? Number(raw) || 0 : 0;
  } catch {
    return 0;
  }
}

function writeSeen(value: number) {
  try {
    window.localStorage.setItem(STORAGE_KEY, String(value));
  } catch {
    // storage unavailable: ignore
  }
}

export default function NotificationsMenu({
  summary,
}: {
  summary: HeaderSummary | null | undefined;
}) {
  const reduce = useReducedMotion();
  const controls = useAnimationControls();

  const activity = useQuery(api.agents.getWorkspaceActivity, { limit: 8 });
  const items = activity?.items ?? [];

  // Timestamp of the last time the person opened the bell.
  // null = not loaded yet (so nothing is counted as unread on first paint).
  const [lastSeen, setLastSeen] = useState<number | null>(null);
  // Items newer than this get an orange dot while the menu is open.
  const [highlightAfter, setHighlightAfter] = useState(0);

  useEffect(() => {
    const stored = readSeen();

    if (stored === 0) {
      // First visit ever: do not flood the bell with old history.
      const now = Date.now();
      writeSeen(now);
      setLastSeen(now);
    } else {
      setLastSeen(stored);
    }
  }, []);

  const attention = summary?.needsAttentionCount ?? 0;
  const failed = summary?.failedCount ?? 0;

  const unread =
    lastSeen === null
      ? 0
      : items.filter((item) => item.createdAt > lastSeen).length;

  const badge = attention + unread;

  // Swing the bell whenever the badge count goes up.
  const previousBadge = useRef(0);

  useEffect(() => {
    if (!reduce && badge > previousBadge.current) {
      controls.start({
        rotate: [0, -22, 18, -14, 9, -4, 0],
        transition: { duration: 0.8, ease: "easeInOut" },
      });
    }

    previousBadge.current = badge;
  }, [badge, controls, reduce]);

  function handleOpenChange(open: boolean) {
    if (!open) return;

    setHighlightAfter(lastSeen ?? 0);

    const now = Date.now();
    writeSeen(now);
    setLastSeen(now);
  }

  return (
    <DropdownMenu onOpenChange={handleOpenChange}>
      <motion.div
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.92 }}
        transition={{ type: "spring", stiffness: 400, damping: 22 }}
      >
        <DropdownMenuTrigger
          render={
            <button
              type="button"
              aria-label={
                badge > 0 ? `Notifications (${badge} new)` : "Notifications"
              }
              className="relative flex size-9 items-center justify-center rounded-xl border border-white/10 bg-white/4 text-white/70 outline-none transition-colors hover:border-white/20 hover:bg-white/8 hover:text-white focus-visible:ring-2 focus-visible:ring-white/30 data-popup-open:border-orange-300/30 data-popup-open:bg-orange-300/8 data-popup-open:text-orange-100"
            />
          }
        >
          <motion.span
            animate={controls}
            style={{ transformOrigin: "50% 8%" }}
            className="flex"
          >
            <BellRing className="size-4" />
          </motion.span>

          <AnimatePresence>
            {badge > 0 && (
              <motion.span
                key="badge"
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                exit={{ scale: 0 }}
                transition={{ type: "spring", stiffness: 500, damping: 18 }}
                className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-orange-400 px-1 text-[9px] font-bold leading-none text-black ring-2 ring-[#101113]"
              >
                {badge > 9 ? "9+" : badge}
              </motion.span>
            )}
          </AnimatePresence>
        </DropdownMenuTrigger>
      </motion.div>

      <DropdownMenuContent
        align="end"
        sideOffset={10}
        className="w-[min(24rem,calc(100vw-1.5rem))] rounded-2xl p-0"
      >
        <DropdownMenuGroup>
          <DropdownMenuLabel className="flex items-center justify-between px-4 py-3 text-sm font-semibold text-foreground">
            Notifications
            {badge > 0 && (
              <span className="rounded-full bg-orange-400/15 px-2 py-0.5 text-[10px] font-semibold text-orange-300">
                {badge} new
              </span>
            )}
          </DropdownMenuLabel>
        </DropdownMenuGroup>

        <DropdownMenuSeparator className="m-0" />

        <div className="max-h-88 overflow-y-auto p-1.5">
          {/* Needs the human */}
          {attention > 0 && (
            <DropdownMenuItem
              render={<Link href="/dashboard/board" />}
              className="mb-1 gap-3! rounded-xl! border border-amber-400/20 bg-amber-400/[0.07] p-2.5!"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
                <TriangleAlert className="size-4" />
              </span>
              <span className="grid min-w-0 flex-1 leading-tight">
                <span className="truncate text-sm font-medium">
                  {attention} task{attention === 1 ? "" : "s"} waiting for you
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  Approve plans or review changes
                </span>
              </span>
              <ArrowRight className="size-4 text-amber-300" />
            </DropdownMenuItem>
          )}

          {failed > 0 && (
            <DropdownMenuItem
              render={<Link href="/dashboard/board" />}
              className="mb-1 gap-3! rounded-xl! p-2.5!"
            >
              <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-red-500/15 text-red-400">
                <CircleX className="size-4" />
              </span>
              <span className="grid min-w-0 flex-1 leading-tight">
                <span className="truncate text-sm font-medium">
                  {failed} failed task{failed === 1 ? "" : "s"}
                </span>
                <span className="truncate text-xs text-muted-foreground">
                  Open the board to retry
                </span>
              </span>
            </DropdownMenuItem>
          )}

          {/* Recent activity */}
          {activity === undefined && (
            <div className="space-y-2 p-2">
              {[0, 1, 2].map((row) => (
                <div
                  key={row}
                  className="h-11 animate-pulse rounded-xl bg-white/5"
                />
              ))}
            </div>
          )}

          {activity !== undefined && items.length === 0 && (
            <div className="px-4 py-8 text-center text-sm text-muted-foreground">
              No activity yet. Run a task and updates will show up here.
            </div>
          )}

          {items.map((item, index) => {
            const style = STYLE[item.type];
            const Icon = style.icon;
            const isNew = item.createdAt > highlightAfter && highlightAfter > 0;
            const external = Boolean(item.pullRequestUrl);

            return (
              <DropdownMenuItem
                key={item._id}
                render={
                  external ? (
                    <a
                      href={item.pullRequestUrl ?? "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                    />
                  ) : (
                    <Link href="/dashboard/activity" />
                  )
                }
                className="gap-3! rounded-xl! p-2.5!"
              >
                <motion.span
                  initial={reduce ? false : { opacity: 0, x: 14 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{
                    duration: 0.3,
                    ease: [0.22, 1, 0.36, 1],
                    delay: index * 0.04,
                  }}
                  className="flex min-w-0 flex-1 items-center gap-3"
                >
                  <span
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-lg",
                      style.tile
                    )}
                  >
                    <Icon className="size-4" />
                  </span>

                  <span className="grid min-w-0 flex-1 leading-tight">
                    <span className="truncate text-sm font-medium">
                      {item.title}
                    </span>
                    <span className="truncate text-xs text-muted-foreground">
                      {item.agentName} · {timeAgo(item.createdAt)}
                    </span>
                  </span>

                  {isNew && (
                    <span className="size-2 shrink-0 rounded-full bg-orange-400" />
                  )}
                </motion.span>
              </DropdownMenuItem>
            );
          })}
        </div>

        <DropdownMenuSeparator className="m-0" />

        <div className="p-1.5">
          <DropdownMenuItem
            render={<Link href="/dashboard/activity" />}
            className="justify-center rounded-xl! p-2! text-xs font-medium text-muted-foreground"
          >
            View all activity
            <ArrowRight className="size-3.5" />
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}