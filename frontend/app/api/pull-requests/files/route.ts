import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import { NextRequest, NextResponse } from "next/server";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { callBackend } from "@/lib/backend-call";

export async function POST(request: NextRequest) {
  const { userId, getToken } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const pullRequestId = body?.pullRequestId as Id<"pullRequests"> | undefined;

  if (!pullRequestId) {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }

  try {
    const token = await getToken({ template: "convex" });
    if (!token) throw new Error("Authentication failed.");

    const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
    convex.setAuth(token);

    const target = await convex.query(api.pullRequests.getMergeTarget, { pullRequestId });

    if (!target) {
      return NextResponse.json({ error: "Pull request not found." }, { status: 404 });
    }

    const result = await callBackend("/api/pull-requests/files", {
      repositoryUrl: target.repositoryUrl,
      installationId: target.installationId,
      number: target.number,
    });

    if (!result.ok) {
      return NextResponse.json({ error: "Could not load the changes from GitHub." }, { status: 502 });
    }

    return NextResponse.json({ files: result.data.files ?? [] });
  } catch (error) {
    console.error("Pull request files failed:", error);
    return NextResponse.json({ error: "Could not load the changes." }, { status: 500 });
  }
}