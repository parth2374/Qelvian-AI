import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import type { FunctionArgs } from "convex/server";
import { NextResponse } from "next/server";

import { api } from "@/convex/_generated/api";
import { callBackend } from "@/lib/backend-call";

type ImportItems = FunctionArgs<typeof api.pullRequests.importFromGithub>["items"];

export async function POST() {
  const { userId, getToken } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const token = await getToken({ template: "convex" });
    if (!token) throw new Error("Authentication failed.");

    const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
    convex.setAuth(token);

    const target = await convex.query(api.pullRequests.getRepoTarget, {});

    if (!target) {
      return NextResponse.json({ error: "No repository connected." }, { status: 404 });
    }

    const listed = await callBackend("/api/pull-requests/list", { ...target, limit: 30 });

    if (!listed.ok) {
      return NextResponse.json({ error: "Could not reach GitHub." }, { status: 502 });
    }

    const items = (listed.data.items ?? []) as ImportItems;
    const result = await convex.mutation(api.pullRequests.importFromGithub, { items });

    return NextResponse.json({ ok: true, created: result.created });
  } catch (error) {
    console.error("Pull request import failed:", error);
    return NextResponse.json({ error: "Could not import pull requests." }, { status: 500 });
  }
}