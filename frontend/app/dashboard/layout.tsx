import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";

import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import DashboardSidebar from "@/components/dashboard/DashboardSidebar";
import DashboardHeader from "@/components/dashboard/DashboardHeader";
import DarkModeScope from "@/components/dashboard/DarkModeScope";
import WorkspaceGuard from "@/components/dashboard/WorkspaceGuard";
import AgentSeeder from "@/components/dashboard/AgentSeeder";
import BoardNotifier from "@/components/board/BoardNotifier";
import AiWorkflowProvider from "@/components/dashboard/AiWorkflowProvider";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const cookieStore = await cookies();
  const defaultOpen = cookieStore.get("sidebar_state")?.value !== "false";

  return (
    <div className="dark bg-background text-foreground">
      <DarkModeScope />
      <WorkspaceGuard />
      <AgentSeeder />
      <BoardNotifier />

      <AiWorkflowProvider>
        <SidebarProvider defaultOpen={defaultOpen}>
          <DashboardSidebar />

          <SidebarInset className="min-w-0 overflow-x-clip">
            <DashboardHeader />
            <div className="flex min-w-0 flex-1 flex-col p-4 sm:p-6">
              {children}
            </div>
          </SidebarInset>
        </SidebarProvider>
      </AiWorkflowProvider>
    </div>
  );
}