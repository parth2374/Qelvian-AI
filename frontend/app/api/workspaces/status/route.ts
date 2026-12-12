import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const { userId, getToken } = await auth();

  if (!userId) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const workspaceId =
      request.nextUrl.searchParams.get("workspaceId");

    if (!workspaceId) {
      return NextResponse.json(
        { error: "Workspace ID required." },
        { status: 400 }
      );
    }

    const token = await getToken({
      template: "convex",
    });

    if (!token) {
      throw new Error("Authentication failed.");
    }

    const convex = new ConvexHttpClient(
      process.env.NEXT_PUBLIC_CONVEX_URL!
    );

    convex.setAuth(token);

    const workspace = await convex.query(
      api.workspaces.getActiveWorkspace,
      {}
    );

    if (
      !workspace ||
      workspace._id !== workspaceId ||
      workspace.clerkId !== userId
    ) {
      return NextResponse.json(
        { error: "Workspace not found." },
        { status: 404 }
      );
    }

    if (!workspace.backendWorkspaceId) {
      return NextResponse.json({
        status: workspace.status,
      });
    }

    const response = await fetch(
        `${process.env.BACKEND_INTERNAL_URL}/api/workspaces/${encodeURIComponent(workspace.backendWorkspaceId)}/status`,
        {
            headers: {
            "X-Internal-API-Key":
                process.env.INTERNAL_API_KEY!,
            },
            cache: "no-store",
        }
    );

    if (!response.ok) {
      throw new Error(
        "Could not retrieve backend workspace status."
      );
    }

    const data = await response.json();

    const status =
      data.status === "ready"
        ? "ready"
        : data.status === "failed"
          ? "failed"
          : "cloning";

    if (
      status === "ready" ||
      status === "failed"
    ) {
      await convex.mutation(
        api.workspaces.setWorkspaceReady,
        {
          workspaceId: workspace._id,
          status,
        }
      );
    }

    return NextResponse.json({
      status,
      message: data.message,
      error: data.error,
    });

  } catch (error) {
    console.error(
      "Workspace status error:",
      error
    );

    return NextResponse.json(
      { error: "Could not check workspace status." },
      { status: 500 }
    );
  }
}