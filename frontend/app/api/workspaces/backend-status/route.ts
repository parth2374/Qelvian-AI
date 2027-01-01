// import { auth } from "@clerk/nextjs/server";
// import { ConvexHttpClient } from "convex/browser";
// import { NextRequest, NextResponse } from "next/server";

// import { api } from "@/convex/_generated/api";

// export async function GET(request: NextRequest) {
//   const { userId, getToken } = await auth();

//   if (!userId) {
//     return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
//   }

//   const backendWorkspaceId = request.nextUrl.searchParams.get(
//     "backendWorkspaceId"
//   );

//   if (!backendWorkspaceId) {
//     return NextResponse.json(
//       { error: "Workspace ID required." },
//       { status: 400 }
//     );
//   }

//   try {
//     const token = await getToken({ template: "convex" });
//     if (!token) throw new Error("Authentication failed.");

//     const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
//     convex.setAuth(token);

//     const owned = await convex.query(api.workspaces.getOwnedByBackendId, {
//       backendWorkspaceId,
//     });

//     if (!owned) {
//       return NextResponse.json(
//         { error: "Workspace not found." },
//         { status: 404 }
//       );
//     }

//     const response = await fetch(
//       `${process.env.BACKEND_INTERNAL_URL}/api/workspaces/${encodeURIComponent(
//         backendWorkspaceId
//       )}/status`,
//       {
//         headers: { "X-Internal-API-Key": process.env.INTERNAL_API_KEY! },
//         cache: "no-store",
//       }
//     );

//     const data = await response.json().catch(() => ({}));

//     if (!response.ok) {
//       return NextResponse.json(
//         {
//           error:
//             typeof data.detail === "string"
//               ? data.detail
//               : "Could not retrieve workspace status.",
//         },
//         { status: response.status === 404 ? 404 : 502 }
//       );
//     }

//     return NextResponse.json(data);
//   } catch (error) {
//     console.error("Backend workspace status error:", error);

//     return NextResponse.json(
//       { error: "Could not check workspace status." },
//       { status: 500 }
//     );
//   }
// }

import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import { NextRequest, NextResponse } from "next/server";

import { api } from "@/convex/_generated/api";

export async function GET(request: NextRequest) {
  const { userId, getToken } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const backendWorkspaceId = request.nextUrl.searchParams.get(
    "backendWorkspaceId"
  );

  if (!backendWorkspaceId) {
    return NextResponse.json(
      { error: "Workspace ID required." },
      { status: 400 }
    );
  }

  try {
    const token = await getToken({ template: "convex" });
    if (!token) throw new Error("Authentication failed.");

    const convex = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL!);
    convex.setAuth(token);

    const owned = await convex.query(api.workspaces.getOwnedByBackendId, {
      backendWorkspaceId,
    });

    if (!owned) {
      return NextResponse.json(
        { error: "Workspace not found." },
        { status: 404 }
      );
    }

    const response = await fetch(
      `${process.env.BACKEND_INTERNAL_URL}/api/workspaces/${encodeURIComponent(
        backendWorkspaceId
      )}/status`,
      {
        headers: { "X-Internal-API-Key": process.env.INTERNAL_API_KEY! },
        cache: "no-store",
      }
    );

    const data = await response.json().catch(() => ({}));

    // The server lost this workspace (restart or redeploy): clone it again.
    if (
      response.status === 404 &&
      data.detail === "Workspace not found." &&
      owned.repositoryUrl &&
      owned.installationId
    ) {
      const restore = await fetch(
        `${process.env.BACKEND_INTERNAL_URL}/api/workspaces`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Internal-API-Key": process.env.INTERNAL_API_KEY!,
          },
          body: JSON.stringify({
            workspaceId: backendWorkspaceId,
            repositoryUrl: owned.repositoryUrl,
            installationId: owned.installationId,
          }),
          cache: "no-store",
        }
      );

      if (!restore.ok) {
        return NextResponse.json(
          { error: "Could not restore workspace." },
          { status: 502 }
        );
      }

      return NextResponse.json({
        status: "cloning",
        message: "Restoring your workspace...",
      });
    }

    if (!response.ok) {
      return NextResponse.json(
        {
          error:
            typeof data.detail === "string"
              ? data.detail
              : "Could not retrieve workspace status.",
        },
        { status: response.status === 404 ? 404 : 502 }
      );
    }

    return NextResponse.json(data);
  } catch (error) {
    console.error("Backend workspace status error:", error);

    return NextResponse.json(
      { error: "Could not check workspace status." },
      { status: 500 }
    );
  }
}