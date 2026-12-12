"use client";

import { useEffect, useRef } from "react";
import { useMutation, useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";

export default function AgentSeeder() {
  const activeWorkspace = useQuery(api.workspaces.getActiveWorkspace);
  const ensureWorkspaceAgents = useMutation(api.agents.ensureWorkspaceAgents);
  const seededFor = useRef<string | null>(null);

  useEffect(() => {
    if (!activeWorkspace?._id || seededFor.current === activeWorkspace._id) {
      return;
    }

    const workspaceId = activeWorkspace._id;
    seededFor.current = workspaceId;

    ensureWorkspaceAgents({ workspaceId }).catch((error) => {
      console.error("Could not set up agents:", error);
      seededFor.current = null;
    });
  }, [activeWorkspace?._id, ensureWorkspaceAgents]);

  return null;
}