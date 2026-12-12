"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { ArrowRight, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

// The shared card used by every section on the overview page.
// It fades up when it scrolls into view.
export default function OverviewCard({
  title,
  icon: Icon,
  iconClassName = "bg-white/8 text-white/70",
  href,
  linkLabel,
  delay = 0,
  className,
  bodyClassName,
  headerRight,
  children,
}: {
  title: string;
  icon?: LucideIcon;
  iconClassName?: string;
  href?: string;
  linkLabel?: string;
  delay?: number;
  className?: string;
  bodyClassName?: string;
  headerRight?: ReactNode;
  children: ReactNode;
}) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-40px" }}
      transition={{ type: "spring", stiffness: 190, damping: 24, delay }}
      className={cn(
        "relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-white/8 bg-card/70",
        className
      )}
    >
      <header className="flex items-center justify-between gap-3 border-b border-white/6 px-5 py-4">
        <div className="flex min-w-0 items-center gap-2.5">
          {Icon && (
            <span
              className={cn(
                "flex size-7 shrink-0 items-center justify-center rounded-lg",
                iconClassName
              )}
            >
              <Icon className="size-3.5" />
            </span>
          )}
          <h2 className="truncate text-sm font-semibold">{title}</h2>
        </div>

        <div className="flex shrink-0 items-center gap-3">
          {headerRight}

          {href && linkLabel && (
            <Link
              href={href}
              className="group inline-flex items-center gap-1 text-xs font-medium text-blue-400 transition-colors hover:text-blue-300"
            >
              {linkLabel}
              <ArrowRight className="size-3.5 transition-transform duration-300 group-hover:translate-x-1" />
            </Link>
          )}
        </div>
      </header>

      <div className={cn("flex-1", bodyClassName)}>{children}</div>
    </motion.section>
  );
}