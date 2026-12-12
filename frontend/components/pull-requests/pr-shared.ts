import type { FunctionReturnType } from "convex/server";

import { api } from "@/convex/_generated/api";
import type { AgentKey } from "@/convex/agentCatalog";

export type PullRequestsData = NonNullable<
  FunctionReturnType<typeof api.pullRequests.list>
>;
export type PullRequestItem = PullRequestsData["items"][number];

// Same order as the screenshot: Analyst, Developer, Reviewer, Tester.
export const AGENT_ORDER: AgentKey[] = [
  "researcher",
  "developer",
  "reviewer",
  "tester",
];

export const TYPE_STYLE: Record<string, string> = {
  feature: "border-violet-500/30 bg-violet-500/10 text-violet-300",
  bug: "border-red-500/30 bg-red-500/10 text-red-300",
  issue: "border-sky-500/30 bg-sky-500/10 text-sky-300",
};

export const STATUS_STYLE: Record<
  PullRequestItem["status"],
  { label: string; short: string; pill: string; dot: string; icon: string }
> = {
  open: {
    label: "Open · Ready for review",
    short: "Open",
    pill: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
    dot: "bg-emerald-400",
    icon: "text-emerald-400",
  },
  merged: {
    label: "Merged",
    short: "Merged",
    pill: "border-violet-500/30 bg-violet-500/10 text-violet-300",
    dot: "bg-violet-400",
    icon: "text-violet-400",
  },
  closed: {
    label: "Closed",
    short: "Closed",
    pill: "border-red-500/30 bg-red-500/10 text-red-300",
    dot: "bg-red-400",
    icon: "text-red-400",
  },
};

export async function postPullRequestAction(
  pullRequestId: string,
  action: "merge" | "sync"
) {
  const response = await fetch("/api/pull-requests", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pullRequestId, action }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error ?? "Something went wrong.");
  }

  return data as { ok: boolean; state: "open" | "merged" | "closed" };
}

export async function resolvePullRequest(pullRequestId: string) {
  const response = await fetch("/api/pull-requests/resolve", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pullRequestId }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error ?? "Could not start the AI agent.");
  }
}

export async function importPullRequests() {
  const response = await fetch("/api/pull-requests/import", { method: "POST" });
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error ?? "Could not import pull requests.");
  }

  return data as { ok: boolean; created: number };
}

export type PullRequestFile = {
  path: string;
  status: string;
  additions: number;
  deletions: number;
  patch: string;
};

export async function fetchPullRequestFiles(pullRequestId: string) {
  const response = await fetch("/api/pull-requests/files", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pullRequestId }),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.error ?? "Could not load the changes.");
  }

  return (data.files ?? []) as PullRequestFile[];
}