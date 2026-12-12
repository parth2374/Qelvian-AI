"use client";

import { useState } from "react";
import { useQuery } from "convex/react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";

import { api } from "@/convex/_generated/api";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useNow } from "@/hooks/use-now";
import ActivityDock, { AGENT_LABEL, type AgentFilter } from "./ActivityDock";
import ActivityItem from "./ActivityItem";

const PAGE_SIZE = 30;

export default function ActivityView() {
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [filter, setFilter] = useState<AgentFilter>("all");
  const now = useNow();

  const data = useQuery(api.agents.getWorkspaceActivity, { limit });

  // The newest event that existed when the page first loaded. Anything newer
  // arrived live, so it gets the "drop in" animation.
  const [baseline, setBaseline] = useState<number | null>(null);

  if (baseline === null && data) {
    setBaseline(data.items[0]?.createdAt ?? 0);
  }

  const allItems = data?.items ?? [];
  const visible =
    filter === "all"
      ? allItems
      : allItems.filter((entry) => entry.agentKey === filter);

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto w-full max-w-5xl pb-52 sm:pb-48">
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="mb-5 sm:mb-6"
        >
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Activity
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Everything that happened in{" "}
            {data?.workspaceName ?? "your workspace"}, newest first.
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: "easeOut", delay: 0.08 }}
          className="overflow-hidden rounded-2xl border bg-card/60"
        >
          {data === undefined ? (
            <ul>
              {[0, 1, 2, 3, 4, 5].map((item) => (
                <li key={item} className="flex gap-4 px-4 py-4 sm:px-6">
                  <Skeleton className="size-9 shrink-0 rounded-xl" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                </li>
              ))}
            </ul>
          ) : data === null ? (
            <p className="px-6 py-14 text-center text-sm text-muted-foreground">
              Select a workspace to see its activity.
            </p>
          ) : data.items.length === 0 ? (
            <p className="px-6 py-14 text-center text-sm text-muted-foreground">
              Nothing here yet. Activity shows up as your AI team works.
            </p>
          ) : (
            <>
              {visible.length === 0 ? (
                <motion.p
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="px-6 py-14 text-center text-sm text-muted-foreground"
                >
                  No {filter === "all" ? "" : AGENT_LABEL[filter]} activity in
                  what&apos;s loaded so far.
                  {data.hasMore ? " Load more to look further back." : ""}
                </motion.p>
              ) : (
                <ol>
                  <AnimatePresence>
                    {visible.map((entry, index) => (
                      <ActivityItem
                        key={entry._id}
                        entry={entry}
                        now={now}
                        index={index}
                        staggerIndex={index % PAGE_SIZE}
                        isLast={index === visible.length - 1 && !data.hasMore}
                        fresh={baseline !== null && entry.createdAt > baseline}
                      />
                    ))}
                  </AnimatePresence>
                </ol>
              )}

              {data.hasMore && (
                <div className="border-t p-3">
                  <motion.div whileTap={{ scale: 0.98 }}>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="w-full"
                      onClick={() => setLimit((current) => current + PAGE_SIZE)}
                    >
                      Show more
                    </Button>
                  </motion.div>
                </div>
              )}
            </>
          )}
        </motion.div>
      </div>

      {data && (
        <ActivityDock
          items={allItems}
          filter={filter}
          onFilter={setFilter}
          now={now}
        />
      )}
    </MotionConfig>
  );
}