import type { Viewport } from "next";

import IDELayout from "@/components/ide/IDELayout";

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover", interactiveWidget: "resizes-content", themeColor: "#1b191c" };

interface WorkspacePageProps {
    params: Promise<{
        workspaceId: string;
    }>;
}

export default async function WorkspacePage({
    params,
}: WorkspacePageProps) {

    const {
        workspaceId
    } = await params;

    return (
        <IDELayout
            workspaceId={workspaceId}
        />
    );
}