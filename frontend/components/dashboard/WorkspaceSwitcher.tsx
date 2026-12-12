"use client";

import Link from "next/link";
import { useMutation, useQuery } from "convex/react";
import { Check, ChevronsUpDown, LayoutGrid, Plus } from "lucide-react";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { WorkspaceIcon } from "./workspace-icons";

export default function WorkspaceSwitcher() {
  const { isMobile, setOpenMobile } = useSidebar();

  const active = useQuery(api.workspaces.getActiveWorkspace);
  const workspaces = useQuery(api.workspaces.listMyWorkspaces);
  const setActiveWorkspace = useMutation(api.workspaces.setActiveWorkspace);

  if (active === undefined || workspaces === undefined) {
    return (
      <div className="flex items-center gap-2 p-2">
        <Skeleton className="size-8 shrink-0 rounded-lg" />
        <div className="grid flex-1 gap-1.5 group-data-[collapsible=icon]:hidden">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-32" />
        </div>
      </div>
    );
  }

  async function switchTo(workspaceId: Id<"workspaces">) {
    if (workspaceId === active?._id) return;

    try {
      await setActiveWorkspace({ workspaceId });
      setOpenMobile(false);
    } catch (error) {
      console.error("Could not switch workspace:", error);
    }
  }

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger
            render={
              <SidebarMenuButton
                size="lg"
                tooltip={active?.name ?? "No workspace"}
                className="gap-3! rounded-xl! border border-sidebar-border bg-white/3! p-2.5! hover:bg-white/6! data-popup-open:bg-white/6! group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent!"
              />
            }
          >
            <WorkspaceIcon icon={active?.icon} logoUrl={active?.logoUrl} />

            <div className="grid flex-1 text-left text-sm leading-tight group-data-[collapsible=icon]:hidden">
              <span className="truncate font-medium">
                {active?.name ?? "No workspace"}
              </span>
              <span className="truncate text-xs text-muted-foreground">
                {active?.repository?.fullName ?? "No repository"}
              </span>
            </div>

            <ChevronsUpDown className="ml-auto size-4 group-data-[collapsible=icon]:hidden" />
          </DropdownMenuTrigger>

          <DropdownMenuContent
            className="min-w-60 rounded-lg"
            align="start"
            side={isMobile ? "bottom" : "right"}
            sideOffset={4}
          >
            <DropdownMenuGroup>
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                Workspaces
              </DropdownMenuLabel>

              <div className="max-h-64 overflow-y-auto">
                {workspaces.map((workspace) => (
                  <DropdownMenuItem
                    key={workspace._id}
                    onClick={() => switchTo(workspace._id)}
                    className="gap-2 p-2"
                  >
                    <WorkspaceIcon
                      icon={workspace.icon}
                      logoUrl={workspace.logoUrl}
                      className="size-6 rounded-md"
                    />

                    <span className="flex-1 truncate">{workspace.name}</span>

                    {workspace.status !== "ready" && (
                      <span className="text-[10px] uppercase tracking-wide text-muted-foreground">
                        {workspace.status === "failed" ? "Failed" : "Setting up"}
                      </span>
                    )}

                    {workspace._id === active?._id && (
                      <Check className="size-4 text-primary" />
                    )}
                  </DropdownMenuItem>
                ))}
              </div>
            </DropdownMenuGroup>

            <DropdownMenuSeparator />

            <DropdownMenuItem
              render={<Link href="/workspaces/new?mode=add" />}
              className="gap-2 p-2"
            >
              <Plus className="size-4" />
              Create new workspace
            </DropdownMenuItem>

            <DropdownMenuItem
              render={<Link href="/workspaces" />}
              className="gap-2 p-2"
            >
              <LayoutGrid className="size-4" />
              All workspaces
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}