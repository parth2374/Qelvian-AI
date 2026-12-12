"use client";

import Image from "next/image";
import Link from "next/link";

export default function SidebarBrand() {
  return (
    <Link
      href="/dashboard"
      className="flex items-center gap-2.5 rounded-lg px-1 py-1 outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0"
    >
      <Image
        src="/Qelvian Logo.png"
        alt="Qelvian AI logo"
        width={36}
        height={36}
        priority
        className="size-9 shrink-0 object-contain group-data-[collapsible=icon]:size-8"
      />
      <span className="truncate text-lg font-bold tracking-tight group-data-[collapsible=icon]:hidden">
        Qelvian
        <span className="ml-1 font-medium text-orange-200">AI</span>
      </span>
    </Link>
  );
}