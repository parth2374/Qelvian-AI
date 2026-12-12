import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import { NextResponse } from "next/server";

export async function GET() {
  const { userId, getToken } = await auth();

  if (!userId) {
    return NextResponse.json(
      { error: "Unauthorized" },
      { status: 401 }
    );
  }

  try {
    const convexUrl =
      process.env.NEXT_PUBLIC_CONVEX_URL!;

    const token = await getToken({
      template: "convex",
    });

    if (!token) {
      throw new Error("Authentication failed.");
    }

    const convex = new ConvexHttpClient(convexUrl);

    convex.setAuth(token);

    const connection = await convex.query(
      api.github.getConnection,
      {}
    );

    if (!connection) {
      return NextResponse.json(
        {
          connected: false,
          repositories: [],
        }
      );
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
      throw new Error(
        "Failed to fetch GitHub repositories."
      );
    }

    const data = await response.json();

    return NextResponse.json({
      connected: true,

      account: {
        login: connection.accountLogin,
        avatarUrl: connection.accountAvatarUrl,
      },

      repositories: data.repositories,
    });

  } catch (error) {
    console.error(
      "Repository listing failed:",
      error
    );

    return NextResponse.json(
      {
        error: "Could not load repositories.",
      },
      { status: 500 }
    );
  }
}