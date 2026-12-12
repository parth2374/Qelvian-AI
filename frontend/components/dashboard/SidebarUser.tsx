"use client";

import Link from "next/link";
import { useClerk, useUser } from "@clerk/nextjs";
import {
  ChevronsUpDown,
  LogOut,
  SlidersHorizontal,
  User,
  Workflow,
} from "lucide-react";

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
import { cn } from "@/lib/utils";
import { useAiWorkflow } from "./AiWorkflowProvider";

const WORKSPACE_SETTINGS_HREF = "/dashboard/settings/workspace";
const AI_WORKFLOW_HREF = "/dashboard/ai-team";

function getInitials(name: string, email: string) {
  const words = name.trim().split(/\s+/).filter(Boolean);

  if (words.length >= 2) return (words[0][0] + words[1][0]).toUpperCase();
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();

  return (email.slice(0, 2) || "U").toUpperCase();
}

function Avatar({
  imageUrl,
  initials,
  className,
}: {
  imageUrl?: string | null;
  initials: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-blue-500/15 text-sm font-semibold text-blue-300",
        className
      )}
    >
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={imageUrl} alt="" className="size-full object-cover" />
      ) : (
        initials
      )}
    </span>
  );
}

function MenuTile({
  tone,
  children,
}: {
  tone: string;
  children: React.ReactNode;
}) {
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-lg",
        tone
      )}
    >
      {children}
    </span>
  );
}

const ITEM_CLASS = "gap-3! rounded-lg! p-2! text-sm";

export default function SidebarUser() {
  const { isLoaded, user } = useUser();
  const { signOut, openUserProfile } = useClerk();
  const { isMobile, state, setOpenMobile } = useSidebar();
  const openWorkflow = useAiWorkflow();

  if (!isLoaded) {
    return (
      <div className="flex items-center gap-3 p-2">
        <Skeleton className="size-10 shrink-0 rounded-full" />
        <div className="grid flex-1 gap-1.5 group-data-[collapsible=icon]:hidden">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-32" />
        </div>
      </div>
    );
  }

  const email = user?.primaryEmailAddress?.emailAddress ?? "";
  const name = user?.fullName || user?.username || email || "Account";
  const initials = getInitials(user?.fullName ?? "", email);
  const imageUrl = user?.hasImage ? user.imageUrl : null;

  return (
    <>
      <SidebarMenu>
        <SidebarMenuItem>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <SidebarMenuButton
                  size="lg"
                  tooltip={name}
                  className="gap-3! rounded-xl! p-2! hover:bg-white/5! data-popup-open:bg-white/5!"
                />
              }
            >
              <Avatar
                imageUrl={imageUrl}
                initials={initials}
                className="group-data-[collapsible=icon]:size-8"
              />

              <div className="grid flex-1 text-left leading-tight group-data-[collapsible=icon]:hidden">
                <span className="truncate text-sm font-semibold">{name}</span>
                <span className="truncate text-xs text-muted-foreground">
                  {email}
                </span>
              </div>

              <ChevronsUpDown className="ml-auto size-4 text-muted-foreground group-data-[collapsible=icon]:hidden" />
            </DropdownMenuTrigger>

            <DropdownMenuContent
              className="min-w-64 rounded-xl p-2"
              align={state === "collapsed" && !isMobile ? "end" : "start"}
              side={state === "collapsed" && !isMobile ? "right" : "top"}
              sideOffset={8}
            >
              {/* User header */}
              <div className="flex items-center gap-3 p-2">
                <Avatar imageUrl={imageUrl} initials={initials} />
                <div className="grid min-w-0 leading-tight">
                  <span className="truncate text-sm font-semibold">{name}</span>
                  <span className="truncate text-xs text-muted-foreground">
                    {email}
                  </span>
                </div>
              </div>

              <DropdownMenuGroup>
                <DropdownMenuLabel className="px-2! pt-2! pb-1!">
                  Settings
                </DropdownMenuLabel>

                <DropdownMenuItem
                  className={ITEM_CLASS}
                  onClick={() => {
                    setOpenMobile(false);
                    openUserProfile();
                  }}
                >
                  <MenuTile tone="bg-cyan-500/15 text-cyan-400">
                    <User />
                  </MenuTile>
                  Account
                </DropdownMenuItem>

                <DropdownMenuItem
                  className={ITEM_CLASS}
                  render={<Link href={WORKSPACE_SETTINGS_HREF} />}
                  onClick={() => setOpenMobile(false)}
                >
                  <MenuTile tone="bg-violet-500/15 text-violet-400">
                    <SlidersHorizontal />
                  </MenuTile>
                  Workspace settings
                </DropdownMenuItem>

                <DropdownMenuItem
                  className={ITEM_CLASS}
                  onClick={() => {
                    setOpenMobile(false);
                    openWorkflow();
                  }}
                >
                  <MenuTile tone="bg-pink-500/15 text-pink-400">
                    <Workflow />
                  </MenuTile>
                  AI workflow
                </DropdownMenuItem>
              </DropdownMenuGroup>

              <DropdownMenuSeparator />

              <DropdownMenuItem
                variant="destructive"
                className={ITEM_CLASS}
                onClick={() => signOut({ redirectUrl: "/" })}
              >
                <MenuTile tone="bg-red-500/15 text-red-400">
                  <LogOut />
                </MenuTile>
                Sign out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </SidebarMenuItem>
      </SidebarMenu>
    </>
  );
}