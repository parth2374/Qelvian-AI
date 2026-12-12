import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";

export async function POST(request: NextRequest) {
  const { userId, getToken } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();

    const name = String(body.name || "").trim();
    const icon = String(body.icon || "layers");
    const logoStorageId = body.logoStorageId || undefined;
    const githubId = Number(body.githubId);

    if (
      name.length < 2 ||
      name.length > 48 ||
      !Number.isSafeInteger(githubId)
    ) {
      return NextResponse.json(
        { error: "Invalid workspace information." },
        { status: 400 },
      );
    }

    const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL!;

    const backendUrl = process.env.BACKEND_INTERNAL_URL!;

    const internalKey = process.env.INTERNAL_API_KEY!;

    const token = await getToken({
      template: "convex",
    });

    if (!token) {
      throw new Error("Could not authenticate with Convex.");
    }

    const convex = new ConvexHttpClient(convexUrl);

    convex.setAuth(token);

    const connection = await convex.query(api.github.getConnection, {});

    if (!connection) {
      return NextResponse.json(
        { error: "Connect GitHub first." },
        { status: 400 },
      );
    }

    // Never trust repository information supplied
    // by the browser.
    const repositoriesResponse = await fetch(
      `${backendUrl}/api/internal/github/installations/${encodeURIComponent(connection.installationId)}/repositories`,
      {
        headers: {
          "X-Internal-API-Key": internalKey,
        },
        cache: "no-store",
      },
    );

    if (!repositoriesResponse.ok) {
      throw new Error("Could not verify repository access.");
    }

    const repositoriesData = await repositoriesResponse.json();

    const repository = repositoriesData.repositories.find(
      (repo: any) => repo.githubId === githubId,
    );

    if (!repository) {
      return NextResponse.json(
        {
          error:
            "This repository is not accessible through your GitHub installation.",
        },
        { status: 403 },
      );
    }

    const slug =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") +
      "-" +
      randomUUID().slice(0, 6);

    // Save workspace and repository metadata.
    const saved = await convex.mutation(api.workspaces.createWorkspace, {
      name,
      slug,
      icon,
      logoStorageId,

      installationId: connection.installationId,

      repository: {
        ...repository,
        description: repository.description ?? undefined,
        language: repository.language ?? undefined,
      },
    });

    let backendWorkspaceId: string | null = null;

    try {
      // Reuse the existing FastAPI workspace endpoint.
      const backendResponse = await fetch(`${backendUrl}/api/workspaces`, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          "X-Internal-API-Key": internalKey,
        },

        body: JSON.stringify({
          repositoryUrl: repository.htmlUrl,
          installationId: connection.installationId,
        }),

        cache: "no-store",
      });

      const backendData = await backendResponse.json();

      if (
        !backendResponse.ok ||
        typeof backendData.workspace_id !== "string" ||
        !backendData.workspace_id
      ) {
        throw new Error(
          backendData.detail ||
            backendData.error ||
            "Backend workspace creation failed.",
        );
      }

      const createdBackendWorkspaceId: string = backendData.workspace_id;

      backendWorkspaceId = createdBackendWorkspaceId;

      await convex.mutation(api.workspaces.attachBackendWorkspace, {
        workspaceId: saved.workspaceId,
        backendWorkspaceId: createdBackendWorkspaceId,
      });

      return NextResponse.json({
        success: true,
        workspaceId: saved.workspaceId,
        backendWorkspaceId,
        status: "cloning",
      });
    } catch (error) {
      await convex.mutation(api.workspaces.setWorkspaceReady, {
        workspaceId: saved.workspaceId,
        status: "failed",
      });

      throw error;
    }
  } catch (error) {
    console.error("Workspace creation failed:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Workspace creation failed.",
      },
      { status: 500 },
    );
  }
}
