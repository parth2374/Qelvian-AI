"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useConvexAuth, useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";

export default function WorkspaceGuard() {
  const router = useRouter();
  const { isAuthenticated } = useConvexAuth();
  const workspaces = useQuery(api.workspaces.listMyWorkspaces);

  useEffect(() => {
    if (!isAuthenticated || workspaces === undefined) return;

    const hasReadyWorkspace = workspaces.some(
      (workspace) => workspace.status === "ready"
    );

    if (!hasReadyWorkspace) {
      router.replace("/workspaces/new?mode=add");
    }
  }, [isAuthenticated, workspaces, router]);

  return null;
}