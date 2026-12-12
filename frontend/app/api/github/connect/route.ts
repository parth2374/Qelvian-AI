import { auth } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { createGithubState } from "@/lib/github-state";

export async function GET() {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.redirect(
      new URL("/sign-in", process.env.NEXT_PUBLIC_APP_URL!)
    );
  }

  const slug = process.env.GITHUB_APP_SLUG;

  if (!slug) {
    return NextResponse.json(
      { error: "GitHub App is not configured." },
      { status: 500 }
    );
  }

  const state = createGithubState(userId);

  const installationUrl = new URL(
    `https://github.com/apps/${slug}/installations/new`
  );

  installationUrl.searchParams.set(
    "state",
    state
  );

  const response = NextResponse.redirect(
    installationUrl
  );

  response.cookies.set(
    "qelvian_github_state",
    state,
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 600,
    }
  );

  return response;
}