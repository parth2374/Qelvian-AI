import { auth } from "@clerk/nextjs/server";
import { ConvexHttpClient } from "convex/browser";
import { api } from "@/convex/_generated/api";
import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { verifyGithubState } from "@/lib/github-state";

export async function GET(request: NextRequest) {
  const { userId, getToken } = await auth();

  if (!userId) {
    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  const params = request.nextUrl.searchParams;
  const installationId = params.get("installation_id");
  const state = params.get("state");
  const setupAction = params.get("setup_action");

  const cookieStore = await cookies();
  const savedState = cookieStore.get("qelvian_github_state")?.value;

  const successUrl = new URL("/workspaces/new?github=connected", request.url);

  function clearState(response: NextResponse) {
    response.cookies.delete("qelvian_github_state");
    return response;
  }

  function fail(reason: string, detail?: unknown) {
    const message =
      detail instanceof Error
        ? detail.message
        : typeof detail === "string"
          ? detail
          : "";

    console.error("[github-callback] FAILED:", reason, detail ?? "", {
      installationId,
      setupAction,
      hasStateParam: Boolean(state),
      hasStateCookie: Boolean(savedState),
    });
    const url = new URL("/workspaces/new", request.url);
    url.searchParams.set("github", "error");
    url.searchParams.set("reason", reason);
    // Dev only: show the underlying error in the UI to speed up debugging.
    if (process.env.NODE_ENV !== "production" && message) {
      url.searchParams.set("detail", message.slice(0, 300));
    }
    return clearState(NextResponse.redirect(url));
  }

  if (!installationId) {
    return fail("missing_installation_id");
  }

  const cookieValid =
    Boolean(savedState) && verifyGithubState(savedState!, userId);

  if (setupAction === "install") {
    if (!cookieValid || !state || state !== savedState) {
      return fail("bad_state_install");
    }
  } else if (setupAction === "update") {
    if (!cookieValid) {
      return fail("bad_state_update");
    }
  } else {
    return fail(`bad_setup_action_${setupAction}`);
  }

  const backendUrl = process.env.BACKEND_INTERNAL_URL;
  const internalKey = process.env.INTERNAL_API_KEY;
  const convexUrl = process.env.NEXT_PUBLIC_CONVEX_URL;

  if (!backendUrl || !internalKey || !convexUrl) {
    return fail("server_config_missing");
  }

  // 1. Ask the Python backend to verify the installation with GitHub
  let verificationResponse: Response;
  try {
    verificationResponse = await fetch(
      `${backendUrl}/api/internal/github/installations/${encodeURIComponent(installationId)}`,
      {
        headers: { "X-Internal-API-Key": internalKey },
        cache: "no-store",
      }
    );
  } catch (error) {
    return fail("backend_unreachable", error);
  }

  if (!verificationResponse.ok) {
    const body = await verificationResponse.text().catch(() => "");
    return fail(`backend_${verificationResponse.status}`, body);
  }

  const verification = await verificationResponse.json();
  const installation = verification.installation;

  if (
    !installation ||
    String(installation.installation_id) !== installationId
  ) {
    return fail("invalid_installation", verification);
  }

  // 2. Save the connection in Convex as the signed-in user
  let token: string | null = null;
  try {
    token = await getToken({ template: "convex" });
  } catch (error) {
    return fail("clerk_token_error", error);
  }

  if (!token) {
    return fail("no_convex_token");
  }

  if (process.env.NODE_ENV !== "production") {
    try {
      const payload = JSON.parse(
        Buffer.from(token.split(".")[1], "base64url").toString()
      );
      console.log("[github-callback] token claims:", {
        iss: payload.iss,
        aud: payload.aud,
        sub: payload.sub,
      });
    } catch {
      console.log("[github-callback] could not decode token");
    }
  }

  try {
    const convex = new ConvexHttpClient(convexUrl);
    convex.setAuth(token);

    await convex.mutation(api.github.saveConnection, {
      installationId,
      accountLogin: installation.account_login,
      accountType: installation.account_type,
      accountAvatarUrl: installation.account_avatar_url ?? undefined,
      githubUserId: installation.github_user_id ?? undefined,
    });
  } catch (error) {
    return fail("convex_save_failed", error);
  }

  return clearState(NextResponse.redirect(successUrl));
}