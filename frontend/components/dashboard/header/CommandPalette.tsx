"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { useQuery } from "convex/react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  ArrowUpRight,
  CornerDownLeft,
  GitBranch,
  GitPullRequest,
  Code2,
  Search,
  SquareKanban,
  X,
  type LucideIcon,
} from "lucide-react";

import { api } from "@/convex/_generated/api";
import { COLUMNS } from "@/lib/board";
import { cn } from "@/lib/utils";
import { dashboardNav, type NavTone } from "../nav";
import type { HeaderSummary } from "./types";

const EASE = [0.22, 1, 0.36, 1] as const;

const TONE_TILE: Record<NavTone, string> = {
  blue: "bg-blue-500/15 text-blue-400",
  violet: "bg-violet-500/15 text-violet-400",
  pink: "bg-pink-500/15 text-pink-400",
  emerald: "bg-emerald-500/15 text-emerald-400",
  amber: "bg-amber-500/15 text-amber-400",
};

const PR_STATUS: Record<string, string> = {
  open: "bg-emerald-500/15 text-emerald-300",
  merged: "bg-violet-500/15 text-violet-300",
  closed: "bg-red-500/15 text-red-300",
};

const subscribeNoop = () => () => {};

type PaletteItem = {
  id: string;
  group: string;
  label: string;
  icon: LucideIcon;
  tile: string;
  meta?: ReactNode;
  external?: boolean;
  run: () => void;
};

function Kbd({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <kbd
      className={cn(
        "rounded-md border border-white/10 bg-white/6 px-1.5 py-0.5 font-sans text-[10px] font-medium leading-none text-white/50",
        className
      )}
    >
      {children}
    </kbd>
  );
}

export default function CommandPalette({
  summary,
  className,
}: {
  summary: HeaderSummary | null | undefined;
  className?: string;
}) {
  const router = useRouter();
  const reduce = useReducedMotion();

  const [open, setOpen] = useState(false);
  const [term, setTerm] = useState("");
  const [debounced, setDebounced] = useState("");
  const [active, setActive] = useState(0);
  // false on the server, real value in the browser (no hydration mismatch)
  const mounted = useSyncExternalStore(subscribeNoop, () => true, () => false);
  const isMac = useSyncExternalStore(
    subscribeNoop,
    () => /mac|iphone|ipad/i.test(navigator.userAgent),
    () => false
  );

  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Ctrl/Cmd + K toggles the palette from anywhere on the page.
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // While open: Escape closes, page scroll is locked, input gets focus.
  useEffect(() => {
    if (!open) return;

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKeyDown);

    const focusTimer = window.setTimeout(() => inputRef.current?.focus(), 30);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
      window.clearTimeout(focusTimer);
    };
  }, [open]);

  // Reset the search each time the palette closes and give focus back.
  const wasOpen = useRef(false);

  useEffect(() => {
    if (wasOpen.current && !open) {
      setTerm("");
      setDebounced("");
      setActive(0);
      triggerRef.current?.focus();
    }

    wasOpen.current = open;
  }, [open]);

  // Wait for a short pause in typing before asking the server.
  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(term.trim()), 180);
    return () => window.clearTimeout(timer);
  }, [term]);

  const results = useQuery(
    api.header.search,
    open && debounced ? { term: debounced } : "skip"
  );

  const searching =
    open &&
    term.trim().length > 0 &&
    (term.trim() !== debounced || results === undefined);

  const items = useMemo<PaletteItem[]>(() => {
    const needle = term.trim().toLowerCase();
    const list: PaletteItem[] = [];

    const matches = (text: string) =>
      needle.length === 0 || text.toLowerCase().includes(needle);

    // quick actions 
    const workspace = summary?.workspace;
    const ideReady = !!workspace?.backendWorkspaceId && workspace.status === "ready";

    if (ideReady && matches("open ide code editor")) {
      list.push({
        id: "action-ide",
        group: "Actions",
        label: "Open IDE",
        icon: Code2,
        tile: "bg-orange-400/15 text-orange-300",
        meta: <span className="text-white/35">Your cloned repository</span>,
        run: () => router.push(`/workspace/${workspace!.backendWorkspaceId}`),
      });
    }

    if (summary?.repository && matches("open repository github")) {
      const repository = summary.repository;

      list.push({
        id: "action-repo",
        group: "Actions",
        label: "Open repository on GitHub",
        icon: GitBranch,
        tile: "bg-cyan-400/15 text-cyan-300",
        meta: <span className="text-white/35">{repository.fullName}</span>,
        external: true,
        run: () =>
          window.open(repository.htmlUrl, "_blank", "noopener,noreferrer"),
      });
    }

    // pages 
    for (const nav of dashboardNav) {
      if (!matches(nav.title)) continue;

      list.push({
        id: `page-${nav.href}`,
        group: "Pages",
        label: nav.title,
        icon: nav.icon,
        tile: TONE_TILE[nav.tone],
        run: () => router.push(nav.href),
      });
    }

    // server results 
    if (results && debounced) {
      for (const task of results.tasks) {
        const column = COLUMNS.find((c) => c.key === task.column);

        list.push({
          id: `task-${task._id}`,
          group: "Tasks",
          label: task.title,
          icon: SquareKanban,
          tile: "bg-violet-500/15 text-violet-400",
          meta: (
            <span className="flex items-center gap-1.5 text-white/40">
              <span className="font-medium text-white/60">{task.key}</span>
              {column && (
                <>
                  <span className={cn("size-1.5 rounded-full", column.dot)} />
                  {column.label}
                </>
              )}
            </span>
          ),
          run: () => router.push("/dashboard/board"),
        });
      }

      for (const pr of results.pullRequests) {
        list.push({
          id: `pr-${pr._id}`,
          group: "Pull requests",
          label: pr.title,
          icon: GitPullRequest,
          tile: "bg-emerald-500/15 text-emerald-400",
          external: true,
          meta: (
            <span className="flex items-center gap-1.5 text-white/40">
              <span className="font-medium text-white/60">#{pr.number}</span>
              <span
                className={cn(
                  "rounded px-1.5 py-px text-[10px] font-medium capitalize",
                  PR_STATUS[pr.status] ?? "bg-white/10 text-white/60"
                )}
              >
                {pr.status}
              </span>
            </span>
          ),
          run: () => window.open(pr.url, "_blank", "noopener,noreferrer"),
        });
      }
    }

    return list;
  }, [term, debounced, results, summary, router]);

  const safeActive = items.length === 0 ? 0 : Math.min(active, items.length - 1);

  // Keep the highlighted row visible while moving with the arrow keys.
  useEffect(() => {
    if (!open) return;
    document
      .getElementById(`cmd-item-${safeActive}`)
      ?.scrollIntoView({ block: "nearest" });
  }, [safeActive, open]);

  function choose(item: PaletteItem | undefined) {
    if (!item) return;
    setOpen(false);
    item.run();
  }

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (items.length) setActive((safeActive + 1) % items.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (items.length) setActive((safeActive - 1 + items.length) % items.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      choose(items[safeActive]);
    }
  }

  const noResults =
    term.trim().length > 0 && !searching && items.length === 0;

  return (
    <>
      {/* Trigger: icon on small screens, search pill from lg up */}
      <motion.div
        whileHover={{ y: -1 }}
        whileTap={{ scale: 0.95 }}
        transition={{ type: "spring", stiffness: 400, damping: 22 }}
        className={className}
      >
        <button
          ref={triggerRef}
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Search (Ctrl K)"
          aria-haspopup="dialog"
          className="group flex h-9 w-9 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/4 text-white/60 outline-none transition-colors hover:border-white/20 hover:bg-white/8 hover:text-white focus-visible:ring-2 focus-visible:ring-white/30 lg:w-52 lg:justify-start lg:px-3 xl:w-60"
        >
          <Search className="size-4 shrink-0 transition-transform duration-300 group-hover:scale-110" />
          <span className="hidden flex-1 text-left text-xs lg:block">
            Search tasks, PRs…
          </span>
          <span className="hidden items-center gap-1 lg:flex">
            <Kbd>{isMac ? "⌘" : "Ctrl"}</Kbd>
            <Kbd>K</Kbd>
          </span>
        </button>
      </motion.div>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <motion.div
                key="palette"
                className="dark fixed inset-0 z-100 flex items-start justify-center px-3 pt-[8vh] sm:pt-[12vh]"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
              >
                {/* Backdrop */}
                <div
                  aria-hidden
                  onClick={() => setOpen(false)}
                  className="absolute inset-0 bg-black/60 backdrop-blur-sm"
                />

                {/* Panel */}
                <motion.div
                  role="dialog"
                  aria-modal="true"
                  aria-label="Search"
                  initial={reduce ? false : { opacity: 0, y: -18, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={reduce ? undefined : { opacity: 0, y: -12, scale: 0.97 }}
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="relative w-full max-w-xl overflow-hidden rounded-2xl border border-white/10 bg-[#121316] text-white shadow-[0_30px_80px_-20px_rgba(0,0,0,0.9)]"
                >
                  {/* Search input */}
                  <div className="relative flex items-center gap-3 border-b border-white/8 px-4">
                    {searching ? (
                      <span className="size-4 shrink-0 animate-spin rounded-full border-2 border-white/15 border-t-orange-300" />
                    ) : (
                      <Search className="size-4 shrink-0 text-white/40" />
                    )}

                    <input
                      ref={inputRef}
                      value={term}
                      onChange={(event) => {
                        setTerm(event.target.value);
                        setActive(0);
                      }}
                      onKeyDown={handleInputKeyDown}
                      placeholder="Search tasks, pull requests, pages…"
                      autoComplete="off"
                      autoCorrect="off"
                      spellCheck={false}
                      role="combobox"
                      aria-expanded="true"
                      aria-controls="cmd-list"
                      aria-activedescendant={
                        items.length ? `cmd-item-${safeActive}` : undefined
                      }
                      className="h-14 min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/35"
                    />

                    <button
                      type="button"
                      onClick={() => setOpen(false)}
                      aria-label="Close search"
                      className="flex size-7 shrink-0 items-center justify-center rounded-lg text-white/50 transition-colors hover:bg-white/8 hover:text-white sm:hidden"
                    >
                      <X className="size-4" />
                    </button>
                    <Kbd className="hidden sm:block">Esc</Kbd>

                    {/* Moving loading line under the input */}
                    {searching && !reduce && (
                      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-px overflow-hidden">
                        <motion.span
                          className="absolute inset-y-0 w-1/3 bg-linear-to-r from-transparent via-orange-300 to-transparent"
                          initial={{ x: "-100%" }}
                          animate={{ x: "300%" }}
                          transition={{
                            duration: 0.9,
                            ease: "easeInOut",
                            repeat: Infinity,
                          }}
                        />
                      </span>
                    )}
                  </div>

                  {/* Results */}
                  <div
                    id="cmd-list"
                    role="listbox"
                    className="max-h-[min(60vh,26rem)] overflow-y-auto overscroll-contain p-2"
                  >
                    {items.map((item, index) => {
                      const Icon = item.icon;
                      const isActive = index === safeActive;
                      const showGroup =
                        index === 0 || items[index - 1].group !== item.group;

                      return (
                        <div key={item.id}>
                          {showGroup && (
                            <div className="px-2.5 pb-1 pt-2.5 text-[10px] font-semibold uppercase tracking-wider text-white/30">
                              {item.group}
                            </div>
                          )}

                          <motion.div
                            id={`cmd-item-${index}`}
                            role="option"
                            aria-selected={isActive}
                            initial={reduce ? false : { opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: 0.22,
                              ease: EASE,
                              delay: Math.min(index, 8) * 0.025,
                            }}
                            onMouseMove={() => {
                              if (index !== safeActive) setActive(index);
                            }}
                            onClick={() => choose(item)}
                            className="relative flex cursor-pointer items-center gap-3 rounded-xl px-2.5 py-2"
                          >
                            {/* Highlight that slides between rows */}
                            {isActive && (
                              <motion.span
                                layoutId="cmd-active"
                                aria-hidden
                                className="absolute inset-0 rounded-xl bg-white/[0.07] ring-1 ring-white/8"
                                transition={{
                                  type: "spring",
                                  stiffness: 500,
                                  damping: 38,
                                }}
                              />
                            )}

                            <span
                              className={cn(
                                "relative flex size-8 shrink-0 items-center justify-center rounded-lg transition-transform duration-200",
                                item.tile,
                                isActive && "scale-105"
                              )}
                            >
                              <Icon className="size-4" />
                            </span>

                            <span className="relative grid min-w-0 flex-1 leading-tight">
                              <span className="truncate text-sm font-medium text-white/90">
                                {item.label}
                              </span>
                              {item.meta && (
                                <span className="mt-0.5 truncate text-xs">
                                  {item.meta}
                                </span>
                              )}
                            </span>

                            <span
                              className={cn(
                                "relative shrink-0 text-white/40 transition-all duration-200",
                                isActive
                                  ? "translate-x-0 opacity-100"
                                  : "-translate-x-1 opacity-0"
                              )}
                            >
                              {item.external ? (
                                <ArrowUpRight className="size-4" />
                              ) : (
                                <CornerDownLeft className="size-3.5" />
                              )}
                            </span>
                          </motion.div>
                        </div>
                      );
                    })}

                    {noResults && (
                      <motion.div
                        initial={reduce ? false : { opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="px-4 py-10 text-center"
                      >
                        <p className="text-sm font-medium text-white/70">
                          No results for &ldquo;{term.trim()}&rdquo;
                        </p>
                        <p className="mt-1 text-xs text-white/35">
                          Try a task key, a title, or a PR number.
                        </p>
                      </motion.div>
                    )}
                  </div>

                  {/* Footer hints (desktop only) */}
                  <div className="hidden items-center justify-between border-t border-white/8 bg-white/2 px-4 py-2 text-[11px] text-white/35 sm:flex">
                    <span className="flex items-center gap-3">
                      <span className="flex items-center gap-1.5">
                        <Kbd>↑</Kbd>
                        <Kbd>↓</Kbd>
                        navigate
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Kbd>↵</Kbd>
                        open
                      </span>
                    </span>
                    <span>{items.length} result{items.length === 1 ? "" : "s"}</span>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>,
          document.body
        )}
    </>
  );
}