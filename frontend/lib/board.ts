import {
  Bug,
  Check,
  CircleDot,
  Clock,
  Hourglass,
  LoaderCircle,
  SignalHigh,
  SignalLow,
  SignalMedium,
  Sparkles,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react";
import type { Doc } from "@/convex/_generated/dataModel";
import type {
  AgentState,
  BoardColumn,
  Priority,
  TaskType,
} from "@/convex/boardCatalog";

export type BoardTask = Doc<"boardTasks">;

export type TypeFilter = "all" | TaskType;
export const DRAG_TYPE = "application/x-qelvian-task";

export const TYPE_FILTERS: { key: TypeFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "issue", label: "Issues" },
  { key: "bug", label: "Bugs" },
  { key: "feature", label: "Features" },
];

export const COLUMNS: {
  key: BoardColumn;
  label: string;
  dot: string;
  panel: string;
}[] = [
  { key: "todo", label: "Todo", dot: "bg-slate-400", panel: "border-slate-500/25 bg-slate-500/5" },
  { key: "in_development", label: "In development", dot: "bg-blue-500", panel: "border-blue-500/25 bg-blue-500/5" },
  { key: "in_review", label: "In review", dot: "bg-violet-500", panel: "border-violet-500/25 bg-violet-500/5" },
  { key: "testing", label: "Testing", dot: "bg-amber-500", panel: "border-amber-500/25 bg-amber-500/5" },
  { key: "done", label: "Done", dot: "bg-emerald-500", panel: "border-emerald-500/25 bg-emerald-500/5" },
];

export const BOARD_GRID_CLASS = "grid w-full min-w-0 grid-flow-col items-start gap-3 overflow-x-auto pb-3 snap-x snap-proximity [scrollbar-width:none] [&::-webkit-scrollbar]:hidden auto-cols-[minmax(82vw,1fr)] sm:auto-cols-[minmax(10rem,1fr)]";

export const TYPE_META: Record<
  TaskType,
  { label: string; description: string; icon: LucideIcon; tile: string }
> = {
  issue: {
    label: "Issue",
    description: "A task or chore",
    icon: CircleDot,
    tile: "bg-blue-500/15 text-blue-400",
  },
  bug: {
    label: "Bug",
    description: "Something is broken",
    icon: Bug,
    tile: "bg-red-500/15 text-red-400",
  },
  feature: {
    label: "Feature",
    description: "New functionality",
    icon: Sparkles,
    tile: "bg-violet-500/15 text-violet-400",
  },
};

export const PRIORITY_META: Record<
  Priority,
  { label: string; icon: LucideIcon; chip: string }
> = {
  urgent: {
    label: "Urgent",
    icon: TriangleAlert,
    chip: "border-red-500/30 bg-red-500/10 text-red-400",
  },
  high: {
    label: "High",
    icon: SignalHigh,
    chip: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  },
  medium: {
    label: "Medium",
    icon: SignalMedium,
    chip: "border-blue-500/30 bg-blue-500/10 text-blue-400",
  },
  low: {
    label: "Low",
    icon: SignalLow,
    chip: "border-slate-500/30 bg-slate-500/10 text-slate-400",
  },
};

// Small status icon in the top-right corner of a card.
export const AGENT_STATE_META: Record<
  AgentState,
  { label: string; icon: LucideIcon | null; className: string; spin?: boolean }
> = {
  idle: { label: "", icon: null, className: "" },
  queued: {
    label: "Queued for the AI team",
    icon: Clock,
    className: "bg-amber-500/15 text-amber-400",
  },
  starting: {
    label: "Starting",
    icon: LoaderCircle,
    className: "bg-emerald-500/15 text-emerald-400",
    spin: true,
  },
  running: {
    label: "An agent is working on this",
    icon: LoaderCircle,
    className: "bg-emerald-500/15 text-emerald-400",
    spin: true,
  },
  awaiting_plan: {
    label: "Waiting for the plan to be approved",
    icon: Hourglass,
    className: "bg-violet-500/15 text-violet-400",
  },
  awaiting_review: {
    label: "Changes are ready for your review",
    icon: Hourglass,
    className: "bg-violet-500/15 text-violet-400",
  },
  completed: {
    label: "Pull request opened",
    icon: Check,
    className: "bg-emerald-500/15 text-emerald-400",
  },
  failed: {
    label: "The run failed",
    icon: TriangleAlert,
    className: "bg-red-500/15 text-red-400",
  },
};

// ---------------------------------------------------------------------
// Due dates ("YYYY-MM-DD")
// ---------------------------------------------------------------------

function todayKey() {
  const now = new Date();

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
}

function dayDiff(a: string, b: string) {
  return Math.round(
    (Date.parse(`${a}T00:00:00Z`) - Date.parse(`${b}T00:00:00Z`)) / 86_400_000
  );
}

export function dueInfo(dueDate: string, finished = false) {
  const formatted = new Date(`${dueDate}T00:00:00Z`).toLocaleDateString(
    "en-GB",
    { day: "numeric", month: "short", timeZone: "UTC" }
  );

  if (finished) {
    return { label: `Due ${formatted}`, tone: "muted" as const };
  }

  const diff = dayDiff(dueDate, todayKey());

  if (diff < 0) return { label: `Overdue ${-diff}d`, tone: "overdue" as const };
  if (diff === 0) return { label: "Due today", tone: "soon" as const };
  if (diff === 1) return { label: "Due tomorrow", tone: "soon" as const };

  return { label: `Due ${formatted}`, tone: "normal" as const };
}

export const DUE_TONE_CLASS = {
  overdue: "text-red-400",
  soon: "text-amber-400",
  normal: "text-muted-foreground",
  muted: "text-muted-foreground/70",
} as const;

// ---------------------------------------------------------------------
// Filtering
// ---------------------------------------------------------------------

export function matchesFilters(
  task: BoardTask,
  filter: TypeFilter,
  search: string
) {
  if (filter !== "all" && task.type !== filter) {
    return false;
  }

  const query = search.trim().toLowerCase();

  if (!query) {
    return true;
  }

  // "#12" finds the task numbered 12.
  if (query.startsWith("#")) {
    return String(task.number) === query.slice(1);
  }

  return (
    task.title.toLowerCase().includes(query) ||
    task.key.toLowerCase().includes(query)
  );
}

// The task text sent to the backend agents.
export function buildAgentPrompt(task: BoardTask) {
  const action =
    task.type === "bug"
      ? "Fix this bug"
      : task.type === "feature"
        ? "Implement this feature"
        : "Complete this task";

  const facts = [
    `Board task ${task.key} (${TYPE_META[task.type].label})`,
    `Priority: ${PRIORITY_META[task.priority].label}`,
    task.dueDate ? `Due: ${task.dueDate}` : null,
    task.estimate !== undefined ? `Estimate: ${task.estimate} points` : null,
  ].filter(Boolean);

  const lines = [`${action}: ${task.title}`, facts.join(" · ")];

  if (task.description?.trim()) {
    lines.push("", "Details:", task.description.trim());
  }

  lines.push("");

  if (task.type === "bug") {
    lines.push(
      "Find the root cause first and apply the smallest correct fix. Add or update a test that covers it when practical."
    );
  } else if (task.type === "feature") {
    lines.push(
      "Follow the repository's existing patterns and keep the change focused on this feature."
    );
  } else {
    lines.push("Keep the change focused on what this task asks for.");
  }

  if (task.priority === "urgent") {
    lines.push("This is urgent: prefer the smallest safe change.");
  }

  return lines.join("\n");
}