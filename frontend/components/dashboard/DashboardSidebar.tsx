"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useQuery } from "convex/react";
import { AnimatePresence, motion } from "framer-motion";
import { api } from "@/convex/_generated/api";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { cn } from "@/lib/utils";
import SidebarBrand from "./SidebarBrand";
import SidebarPromoCard from "./SidebarPromoCard";
import WorkspaceSwitcher from "./WorkspaceSwitcher";
import { dashboardNav, isNavActive, type NavTone } from "./nav";
import SidebarUser from "./SidebarUser";

// Full class names so Tailwind can see them.
const TONES: Record<NavTone, { tile: string; activeTile: string }> = {
  blue: { tile: "bg-blue-500/15 text-blue-400", activeTile: "bg-blue-500 text-white" },
  violet: { tile: "bg-violet-500/15 text-violet-400", activeTile: "bg-violet-500 text-white" },
  pink: { tile: "bg-pink-500/15 text-pink-400", activeTile: "bg-pink-500 text-white" },
  emerald: { tile: "bg-emerald-500/15 text-emerald-400", activeTile: "bg-emerald-500 text-white" },
  amber: { tile: "bg-amber-500/15 text-amber-400", activeTile: "bg-amber-500 text-white" },
};

export default function DashboardSidebar() {
  const pathname = usePathname();
  const { setOpenMobile } = useSidebar();
  const openPrCount = useQuery(api.pullRequests.openCount) ?? 0;

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="gap-3! p-3! group-data-[collapsible=icon]:p-2!">
        <SidebarBrand />
        <WorkspaceSwitcher />
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup className="p-3! group-data-[collapsible=icon]:p-2!">
          <SidebarGroupLabel className="px-2! text-[11px]! font-semibold! tracking-wider uppercase text-muted-foreground/70!">
            Menu
          </SidebarGroupLabel>

          <SidebarGroupContent>
            <SidebarMenu className="gap-1!">
              {dashboardNav.map((item) => {
                const active = isNavActive(pathname, item);
                const tone = TONES[item.tone];

                return (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      render={<Link href={item.href} />}
                      isActive={active}
                      tooltip={item.title}
                      onClick={() => setOpenMobile(false)}
                      className="h-12! gap-3! rounded-xl! p-1.5! text-[15px] hover:bg-white/5! data-active:bg-blue-500/10! data-active:text-foreground!"
                    >
                      <span
                        className={cn(
                          "flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors",
                          // Collapsed: show just the icon, no tile.
                          "group-data-[collapsible=icon]:size-4 group-data-[collapsible=icon]:bg-transparent!",
                          active ? tone.activeTile : tone.tile
                        )}
                      >
                        <item.icon className="size-4.5!" />
                      </span>
                      <span>{item.title}</span>
                      {item.href === "/dashboard/pull-requests" && (
                        <AnimatePresence>
                          {openPrCount > 0 && (
                            <motion.span
                              key={openPrCount}
                              initial={{ scale: 0.4, opacity: 0 }}
                              animate={{ scale: 1, opacity: 1 }}
                              exit={{ scale: 0.4, opacity: 0 }}
                              transition={{
                                type: "spring",
                                stiffness: 500,
                                damping: 18,
                              }}
                              className="ml-auto min-w-5 rounded-full bg-emerald-500/15 px-1.5 text-center text-xs font-semibold tabular-nums text-emerald-400 group-data-[collapsible=icon]:hidden"
                            >
                              {openPrCount}
                            </motion.span>
                          )}
                        </AnimatePresence>
                      )}
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="gap-3! p-3! group-data-[collapsible=icon]:p-2!">
        <SidebarPromoCard />
        <SidebarUser />
      </SidebarFooter>

      <SidebarRail />
    </Sidebar>
  );
}