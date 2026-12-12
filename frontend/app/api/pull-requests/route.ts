import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import { NextRequest, NextResponse } from "next/server";

import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";

import { callBackend } from "@/lib/backend-call";

const METHODS = ["squash", "merge", "rebase"] as const;

export async function POST(request: NextRequest) {
  const { userId, getToken } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);

  const pullRequestId = body?.pullRequestId as Id<"pullRequests"> | undefined;
  const action = body?.action;
  const mergeMethod = METHODS.includes(body?.mergeMethod)
    ? body.mergeMethod
    : "squash";

  if (!pullRequestId || (action !== "merge" && action !== "sync")) {
    return NextResponse.json({ error: "Bad request." }, { status: 400 });
  }

  try {
    const token = await getToken({ template: "convex" });
    if (!token) throw new Error("Authentication failed.");

    const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
    convex.setAuth(token);

    const target = await convex.query(api.pullRequests.getMergeTarget, {
      pullRequestId,
    });

    if (!target) {
      return NextResponse.json(
        { error: "Pull request not found." },
        { status: 404 }
      );
    }

    const payload = {
      repositoryUrl: target.repositoryUrl,
      installationId: target.installationId,
      number: target.number,
      mergeMethod,
    };

    let mergeError: string | null = null;

    if (action === "merge") {
      const merged = await callBackend("/api/pull-requests/merge", payload);

      if (!merged.ok) {
        mergeError =
          typeof merged.data.detail === "string"
            ? merged.data.detail
            : "GitHub could not merge this pull request.";
      }
    }

    // Always read the truth back from GitHub (also fixes 0 additions/deletions).
    const synced = await callBackend("/api/pull-requests/sync", payload);

    if (!synced.ok) {
      return NextResponse.json(
        { error: mergeError ?? "Could not reach GitHub." },
        { status: 502 }
      );
    }

    const state = synced.data.state as "open" | "merged" | "closed";

    const conflictError = action === "merge" && state === "open" && /conflict|not mergeable/i.test(mergeError ?? "");
    const hasConflicts = typeof synced.data.hasConflicts === "boolean" ? synced.data.hasConflicts : conflictError || undefined;

    await convex.mutation(api.pullRequests.applyGithubState, {
      pullRequestId,
      status: state,
      additions: synced.data.additions as number,
      deletions: synced.data.deletions as number,
      filesChanged: synced.data.filesChanged as number,
      hasConflicts,
    });

    // A failed merge is only an error if the PR is still not merged.
    if (action === "merge" && state !== "merged") {
      return NextResponse.json(
        { error: mergeError ?? "The pull request was not merged.", state },
        { status: 409 }
      );
    }

    return NextResponse.json({ ok: true, state });
  } catch (error) {
    console.error("Pull request action failed:", error);

    return NextResponse.json(
      { error: "Could not complete that action." },
      { status: 500 }
    );
  }
}