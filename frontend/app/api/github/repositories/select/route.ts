import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import { NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
  const { userId, getToken } = await auth();

  if (!userId) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const { githubId } = await request.json();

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

    const connection = await convex.query(
      api.github.getConnection,
      {}
    );

    if (!connection) {
      throw new Error("GitHub is not connected.");
    }

    const response = await fetch(
      `${process.env.BACKEND_INTERNAL_URL}/api/internal/github/installations/${encodeURIComponent(connection.installationId)}/repositories`,
      {
        headers: {
          "X-Internal-API-Key":
            process.env.INTERNAL_API_KEY!,
        },
        cache: "no-store",
      }
    );

    if (!response.ok) {
      throw new Error("Could not verify repository.");
    }

    const data = await response.json();

    const repository = data.repositories.find(
      (item: any) => item.githubId === Number(githubId)
    );

    if (!repository) {
      return NextResponse.json(
        { error: "Repository access denied." },
        { status: 403 }
      );
    }

    const repositoryId = await convex.mutation(
      api.workspaces.selectRepository,
      {
        installationId: connection.installationId,
        repository: {
          ...repository,
          description: repository.description ?? undefined,
          language: repository.language ?? undefined,
        },
      }
    );

    return NextResponse.json({
      success: true,
      repositoryId,
    });

  } catch (error) {
    console.error("Repository selection failed:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not select repository.",
      },
      { status: 500 }
    );
  }
}