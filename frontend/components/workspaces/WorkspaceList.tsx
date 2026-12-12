"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useMutation, useQuery } from "convex/react";
import { ChevronRight, GitBranch, Loader2, Plus } from "lucide-react";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { WorkspaceIcon } from "@/components/dashboard/workspace-icons";
import { cn } from "@/lib/utils";

export default function WorkspaceList() {
  const router = useRouter();
  const workspaces = useQuery(api.workspaces.listMyWorkspaces);
  const setActiveWorkspace = useMutation(api.workspaces.setActiveWorkspace);
  const [openingId, setOpeningId] = useState<string | null>(null);

  async function openWorkspace(workspaceId: Id<"workspaces">) {
    setOpeningId(workspaceId);

    try {
      await setActiveWorkspace({ workspaceId });
      router.push("/dashboard");
    } catch (error) {
      console.error("Could not open workspace:", error);
      setOpeningId(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:py-16">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            Your workspaces
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Pick a workspace to open its dashboard.
          </p>
        </div>

        <Link
          href="/workspaces/new?mode=add"
          className={cn(buttonVariants({ size: "lg" }), "w-full sm:w-auto")}
        >
          <Plus />
          New workspace
        </Link>
      </div>

      <div className="mt-6 flex flex-col gap-3">
        {workspaces === undefined &&
          [0, 1].map((item) => (
            <Skeleton key={item} className="h-20 w-full rounded-2xl" />
          ))}

        {workspaces?.length === 0 && (
          <div className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">
            You have no workspaces yet. Create your first one to get started.
          </div>
        )}

        {workspaces?.map((workspace) => (
          <button
            key={workspace._id}
            type="button"
            onClick={() => openWorkspace(workspace._id)}
            disabled={openingId !== null}
            className="flex w-full items-center gap-3 rounded-2xl border bg-card p-4 text-left transition hover:bg-accent/50 disabled:opacity-60"
          >
            <WorkspaceIcon
              icon={workspace.icon}
              logoUrl={workspace.logoUrl}
              className="size-10 rounded-xl"
            />

            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">{workspace.name}</p>
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-sm text-muted-foreground">
                <GitBranch className="size-3.5 shrink-0" />
                <span className="truncate">
                  {workspace.repositoryFullName ?? "No repository"}
                </span>
              </p>
            </div>

            {workspace.status !== "ready" && (
              <span className="shrink-0 rounded-full bg-muted px-2 py-0.5 text-[11px] text-muted-foreground">
                {workspace.status === "failed" ? "Failed" : "Setting up"}
              </span>
            )}

            {openingId === workspace._id ? (
              <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />
            ) : (
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}