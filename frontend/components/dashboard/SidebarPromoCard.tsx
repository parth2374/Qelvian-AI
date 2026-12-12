"use client";

import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";

import { useSidebar } from "@/components/ui/sidebar";

export default function SidebarPromoCard() {
  const { setOpenMobile } = useSidebar();

  return (
    // Hidden when the sidebar is collapsed to icons, and on short screens
    // so it never pushes the menu out of view.
    <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-blue-500 via-violet-500 to-pink-500 p-4 text-white shadow-lg group-data-[collapsible=icon]:hidden [@media(max-height:700px)]:hidden">
      <span
        aria-hidden
        className="pointer-events-none absolute -top-8 -right-8 size-28 rounded-full bg-white/15"
      />

      <div className="relative">
        <div className="flex size-10 items-center justify-center rounded-xl bg-white/20 backdrop-blur">
          <Sparkles className="size-5" />
        </div>

        <p className="mt-4 text-[15px] font-semibold">Build with your AI team</p>
        <p className="mt-1 text-xs leading-relaxed text-white/80">
          Agents that pick up issues and open pull requests for you.
        </p>

        <Link
          href="/dashboard/ai-team"
          onClick={() => setOpenMobile(false)}
          className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3.5 text-sm font-medium text-zinc-900 transition hover:bg-white/90"
        >
          Meet the team
          <ArrowRight className="size-4" />
        </Link>
      </div>
    </div>
  );
}