import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

import WorkspaceList from "@/components/workspaces/WorkspaceList";
import DarkModeScope from "@/components/dashboard/DarkModeScope";

export default async function WorkspacesPage() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  return (
    <div className="dark min-h-screen bg-background text-foreground">
      <DarkModeScope />
      <WorkspaceList />
    </div>
  );
}