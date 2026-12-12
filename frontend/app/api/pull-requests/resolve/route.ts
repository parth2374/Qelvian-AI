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

    if (!target || target.status !== "open") {
      return NextResponse.json({ error: "Pull request not found." }, { status: 404 });
    }

    const { started } = await convex.mutation(api.pullRequests.startResolution, { pullRequestId });

    if (!started) {
      return NextResponse.json({ ok: true });
    }

    const { repositoryUrl, installationId, number, backendWorkspaceId } = target;
    const result = await callBackend("/api/pull-requests/resolve", { pullRequestId, repositoryUrl, installationId, number, backendWorkspaceId }).catch(() => null);

    if (!result?.ok) {
      const message = typeof result?.data.detail === "string" ? result.data.detail : "The backend could not start the AI agent.";
      await convex.mutation(api.pullRequests.failResolution, { pullRequestId, error: message });

      return NextResponse.json({ error: message }, { status: 502 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("Conflict solving failed to start:", error);
    return NextResponse.json({ error: "Could not start the AI agent." }, { status: 500 });
  }
}