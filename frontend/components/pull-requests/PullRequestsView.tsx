"use client";

import { useEffect, useRef, useState } from "react";
import { importPullRequests, postPullRequestAction } from "./pr-shared";
import { useQuery } from "convex/react";
import { AnimatePresence, MotionConfig, motion } from "framer-motion";

import { api } from "@/convex/_generated/api";
import { Skeleton } from "@/components/ui/skeleton";
import { useNow } from "@/hooks/use-now";
import FeaturedPullRequest from "./FeaturedPullRequest";
import PullRequestRow from "./PullRequestRow";
import PullRequestDock from "./PullRequestDock";
import PrEmptyState from "./PrEmptyState";

type Tab = "open" | "merged" | "closed" | "all";

const TABS: { key: Tab; label: string }[] = [
  { key: "open", label: "Open" },
  { key: "merged", label: "Merged" },
  { key: "closed", label: "Closed" },
  { key: "all", label: "All" },
];

export default function PullRequestsView() {
  const data = useQuery(api.pullRequests.list);
  const now = useNow();

  const [tab, setTab] = useState<Tab>("open");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  // Keeps a just-merged PR on screen long enough to enjoy the celebration.
  const [celebratingId, setCelebratingId] = useState<string | null>(null);
  // The PR chosen in the bottom dock; it becomes the featured card up top.
  const [pinnedId, setPinnedId] = useState<string | null>(null);

  useEffect(() => {
    if (!celebratingId) return;

    const timer = setTimeout(() => setCelebratingId(null), 1800);
    return () => clearTimeout(timer);
  }, [celebratingId]);

  // Once per visit, ask GitHub about open PRs (they may have been merged
  // or closed on GitHub). Convex pushes any change to the screen live.
  const syncedRef = useRef(false);

  useEffect(() => {
    if (syncedRef.current || !data) return;
    syncedRef.current = true;

    data.items
      .filter((item) => item.status === "open")
      .slice(0, 5)
      .forEach((item) => {
        postPullRequestAction(item._id, "sync").catch(() => {});
      });
  }, [data]);

  const importedRef = useRef(false);

  useEffect(() => {
    if (importedRef.current || !data) return;
    importedRef.current = true;
    importPullRequests().catch(() => {});
  }, [data]);

  const items = data?.items ?? [];
  const names = data?.agentNames ?? {};

  // A merge can create conflicts in the other open PRs, so check them again.
  function handleMerged(id: string) {
    setCelebratingId(id);
    const others = items.filter((item) => item.status === "open" && item._id !== id).slice(0, 5);
    setTimeout(() => others.forEach((item) => postPullRequestAction(item._id, "sync").catch(() => {})), 4000);
  }

  const featured =
    items.find((item) => item._id === celebratingId) ??
    items.find((item) => item._id === pinnedId && item.status === "open") ??
    items.find((item) => item.status === "open") ??
    null;

  // Picking a PR in the footer brings its card into view.
  function handleSelect(id: string) {
    setPinnedId(id);
    if (tab !== "all") setTab("open");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  const filtered = tab === "all" ? items : items.filter((item) => item.status === tab);

  const showFeatured = (tab === "open" || tab === "all") && featured !== null;
  const rows = showFeatured
    ? filtered.filter((item) => item._id !== featured._id)
    : filtered;

  const counts = data?.counts;
  const countFor = (key: Tab) =>
    !counts
      ? 0
      : key === "all"
        ? counts.open + counts.merged + counts.closed
        : counts[key];

  return (
    <MotionConfig reducedMotion="user">
      <div className="mx-auto w-full max-w-5xl pb-96">
        <motion.div
          initial={{ opacity: 0, y: -12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          className="mb-5 sm:mb-6"
        >
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            Pull requests
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Opened by your AI team on{" "}
            <code className="break-all rounded bg-muted/50 px-1.5 py-0.5 font-mono text-xs">
              {data?.repoFullName ?? "your repository"}
            </code>
            . You review and merge.
          </p>
        </motion.div>

        {/* Filter tabs with a sliding pill */}
        <div
          role="tablist"
          className="mb-5 flex w-full gap-1 overflow-x-auto rounded-xl border bg-card/60 p-1 sm:w-fit"
        >
          {TABS.map((item) => {
            const active = tab === item.key;

            return (
              <button
                key={item.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(item.key)}
                className="relative shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium"
              >
                {active && (
                  <motion.span
                    layoutId="pr-tab-pill"
                    className="absolute inset-0 rounded-lg bg-muted"
                    transition={{ type: "spring", stiffness: 400, damping: 32 }}
                  />
                )}

                <span
                  className={`relative z-10 flex items-center gap-2 ${
                    active ? "text-foreground" : "text-muted-foreground"
                  }`}
                >
                  {item.label}
                  <span className="rounded-full bg-background/60 px-1.5 text-xs tabular-nums">
                    {countFor(item.key)}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        {data === undefined ? (
          <div className="space-y-3">
            <Skeleton className="h-64 w-full rounded-2xl sm:h-56" />
            <Skeleton className="h-14 w-full rounded-2xl" />
            <Skeleton className="h-14 w-full rounded-2xl" />
          </div>
        ) : data === null ? (
          <p className="py-14 text-center text-sm text-muted-foreground">
            Select a workspace to see its pull requests.
          </p>
        ) : filtered.length === 0 && !showFeatured ? (
          <PrEmptyState key={tab} tab={tab} />
        ) : (
          <div className="space-y-3">
            <AnimatePresence mode="wait">
              {showFeatured && featured && (
                <FeaturedPullRequest
                  key={featured._id}
                  pr={featured}
                  names={names}
                  now={now}
                  onMerged={handleMerged}
                />
              )}
            </AnimatePresence>

            <ul className="space-y-3">
              <AnimatePresence initial={false}>
                {rows.map((pr, index) => (
                  <PullRequestRow
                    key={pr._id}
                    pr={pr}
                    names={names}
                    now={now}
                    index={index}
                    expanded={expandedId === pr._id}
                    onToggle={() =>
                      setExpandedId((current) =>
                        current === pr._id ? null : pr._id
                      )
                    }
                    onMerged={handleMerged}
                  />
                ))}
              </AnimatePresence>
            </ul>
          </div>
        )}
      </div>

      {data && (
        <PullRequestDock
          items={items}
          counts={data.counts}
          selectedId={featured?.status === "open" ? featured._id : null}
          onSelect={handleSelect}
        />
      )}
    </MotionConfig>
  );
}