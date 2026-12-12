import {
  Activity,
  Bot,
  GitPullRequest,
  LayoutGrid,
  SquareKanban,
  type LucideIcon,
} from "lucide-react";

export type NavTone = "blue" | "violet" | "pink" | "emerald" | "amber";

export type DashboardNavItem = {
  title: string;
  href: string;
  icon: LucideIcon;
  tone: NavTone;
  exact?: boolean;
};

export const dashboardNav: DashboardNavItem[] = [
  { title: "Overview", href: "/dashboard", icon: LayoutGrid, tone: "blue", exact: true },
  { title: "Board", href: "/dashboard/board", icon: SquareKanban, tone: "violet" },
  { title: "AI Team", href: "/dashboard/ai-team", icon: Bot, tone: "pink" },
  { title: "Pull Requests", href: "/dashboard/pull-requests", icon: GitPullRequest, tone: "emerald" },
  { title: "Activity", href: "/dashboard/activity", icon: Activity, tone: "amber" },
];

export function isNavActive(pathname: string, item: DashboardNavItem) {
  return item.exact
    ? pathname === item.href
    : pathname === item.href || pathname.startsWith(`${item.href}/`);
}

export function getPageTitle(pathname: string) {
  if (pathname.startsWith("/dashboard/settings")) return "Workspace settings";

  const match = dashboardNav.find((item) => isNavActive(pathname, item));
  return match?.title ?? "Overview";
}