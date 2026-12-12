"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { useQuery } from "convex/react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
} from "framer-motion";
import { ChevronRight } from "lucide-react";

import { api } from "@/convex/_generated/api";
import { SidebarTrigger } from "@/components/ui/sidebar";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { dashboardNav, getPageTitle, isNavActive } from "./nav";
import CommandPalette from "./header/CommandPalette";
import IdeButton from "./header/IdeButton";
import LiveStatus from "./header/LiveStatus";
import NotificationsMenu from "./header/NotificationsMenu";
import RepoChip from "./header/RepoChip";
import SpendMeter from "./header/SpendMeter";

const EASE = [0.22, 1, 0.36, 1] as const;

export default function DashboardHeader() {
  const pathname = usePathname();
  const reduceMotion = useReducedMotion();

  const pageTitle = getPageTitle(pathname);
  const activeNav = dashboardNav.find((item) => isNavActive(pathname, item));
  const PageIcon = activeNav?.icon;

  // ONE live query feeds every part of the header.
  // undefined = loading, null = no active workspace.
  const summary = useQuery(api.header.getSummary);

  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Thin progress line that fills as the page scrolls.
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, {
    stiffness: 140,
    damping: 28,
    mass: 0.4,
  });

  return (
    <motion.header
      initial={reduceMotion ? false : { y: -72, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.55, ease: EASE }}
      className={cn(
        "sticky top-0 z-30 w-full border-b border-white/6 backdrop-blur-xl transition-[background-color,box-shadow] duration-300",
        scrolled
          ? "bg-[#0c0d0f]/90 shadow-[0_8px_30px_-12px_rgba(0,0,0,0.8)]"
          : "bg-[#101113]/70"
      )}
    >
      <div
        className={cn(
          "flex items-center justify-between gap-2 px-3 transition-[height] duration-300 sm:gap-3 sm:px-5 lg:px-6",
          scrolled ? "h-14" : "h-14 sm:h-16"
        )}
      >
        {/* Left: sidebar toggle + page context */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-4">
          <motion.div
            whileHover={{ scale: 1.06 }}
            whileTap={{ scale: 0.92 }}
            className="flex size-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/4 transition-colors hover:border-orange-300/30 hover:bg-white/8"
          >
            <SidebarTrigger className="size-8 text-white/70 hover:bg-transparent hover:text-white" />
          </motion.div>

          <Separator
            orientation="vertical"
            className="hidden h-7 bg-white/10 sm:block"
          />

          <div className="flex min-w-0 items-center gap-3">
            {PageIcon && (
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={`icon-${pathname}`}
                  initial={
                    reduceMotion ? false : { scale: 0.5, rotate: -25, opacity: 0 }
                  }
                  animate={{ scale: 1, rotate: 0, opacity: 1 }}
                  exit={{ scale: 0.5, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 380, damping: 22 }}
                  className="hidden size-9 shrink-0 items-center justify-center rounded-xl border border-orange-300/20 bg-orange-300/10 text-orange-200 md:flex"
                >
                  <PageIcon className="size-4" />
                </motion.div>
              </AnimatePresence>
            )}

            <div className="min-w-0">
              <div className="hidden items-center gap-1.5 text-[10px] font-medium sm:flex">
                <span className="max-w-32 truncate text-white/35">
                  {summary?.workspace.name ?? "Workspace"}
                </span>
                <ChevronRight className="size-3 shrink-0 text-white/20" />
                <span className="truncate text-white/55">{pageTitle}</span>
              </div>

              <div className="overflow-hidden">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.h1
                    key={pathname}
                    initial={reduceMotion ? false : { y: 18, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: -18, opacity: 0 }}
                    transition={{ duration: 0.25, ease: EASE }}
                    className="truncate text-sm font-semibold tracking-tight text-white sm:text-base"
                  >
                    {pageTitle}
                  </motion.h1>
                </AnimatePresence>
              </div>
            </div>
          </div>
        </div>

        {/* Right: live info (appears as the screen gets wider) + actions */}
        <motion.div
          initial={reduceMotion ? false : { opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, ease: EASE, delay: 0.15 }}
          className="flex shrink-0 items-center gap-1.5 sm:gap-2"
        >
          {summary && (
            <>
              <RepoChip summary={summary} className="hidden 2xl:block" />
              {/* <SpendMeter summary={summary} className="hidden xl:flex" /> */}
              <LiveStatus summary={summary} className="hidden sm:block" />
            </>
          )}

          <CommandPalette summary={summary} />
          <NotificationsMenu summary={summary} />
          <IdeButton summary={summary} />
        </motion.div>
      </div>

      {/* Light beam travelling along the bottom border (fades out on scroll) */}
      {!reduceMotion && (
        <motion.div
          aria-hidden
          animate={{ opacity: scrolled ? 0 : 1 }}
          transition={{ duration: 0.3 }}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-px overflow-hidden"
        >
          <motion.span
            className="absolute inset-y-0 w-1/4 bg-linear-to-r from-transparent via-orange-300/80 to-transparent"
            initial={{ x: "-100%" }}
            animate={{ x: "500%" }}
            transition={{
              duration: 5,
              ease: "linear",
              repeat: Infinity,
              repeatDelay: 1.5,
            }}
          />
        </motion.div>
      )}

      {/* Scroll progress line */}
      {!reduceMotion && (
        <motion.div
          aria-hidden
          style={{ scaleX: progress }}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-0.5 origin-left bg-linear-to-r from-orange-400 via-amber-300 to-orange-300"
        />
      )}
    </motion.header>
  );
}