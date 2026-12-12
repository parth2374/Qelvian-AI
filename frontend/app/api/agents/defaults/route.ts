import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

export async function GET() {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const backendUrl = process.env.BACKEND_INTERNAL_URL;
  const internalKey = process.env.INTERNAL_API_KEY;

  if (!backendUrl || !internalKey) {
    return NextResponse.json(
      { error: "Server configuration is incomplete." },
      { status: 500 }
    );
  }

  try {
    const response = await fetch(`${backendUrl}/api/agents/defaults`, {
      headers: { "X-Internal-API-Key": internalKey },
      cache: "no-store",
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: "Could not load agent defaults." },
        { status: 502 }
      );
    }

    const data = await response.json();

    return NextResponse.json({ agents: data.agents });
  } catch {
    return NextResponse.json(
      { error: "The backend is unreachable." },
      { status: 502 }
    );
  }
}