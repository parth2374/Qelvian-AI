import { Suspense } from "react";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";

import WorkspaceOnboarding from "@/components/onboarding/WorkspaceOnboarding";
import Header from "@/components/landingPage/Header";

export default async function NewWorkspacePage() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  return (
    <Suspense
      fallback={
        <div className="relative flex min-h-screen w-full items-center justify-center overflow-hidden bg-[#050505] px-4 text-white">
          {/* Ambient background gradients */}
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="absolute -left-32 -top-32 h-72 w-72 rounded-full bg-violet-600/10 blur-[120px] animate-pulse sm:h-96 sm:w-96" />

            <div className="absolute -bottom-32 -right-32 h-72 w-72 rounded-full bg-blue-600/10 blur-[120px] animate-pulse sm:h-96 sm:w-96" />

            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-size-[28px_28px] opacity-40" />
          </div>

          {/* Loading content */}
          <div className="relative z-10 flex w-full max-w-sm flex-col items-center text-center">
            {/* Animated loader */}
            <div className="relative mb-8 flex h-20 w-20 items-center justify-center">
              {/* Outer rotating ring */}
              <div className="absolute inset-0 rounded-full border border-white/[0.07] border-t-violet-400 animate-spin animation-duration-[2s]" />

              {/* Inner rotating ring */}
              <div className="absolute inset-2 rounded-full border border-white/5 border-b-blue-400 animate-spin animation-duration-[3s] shimmer-reverse" />

              {/* Center glow */}
              <div className="absolute h-12 w-12 rounded-full bg-violet-500/20 blur-xl animate-pulse" />

              {/* Center logo */}
              <div className="relative flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-linear-to-br from-[#272033] to-[#111116] shadow-[0_0_30px_rgba(139,92,246,0.18)]">
                <span className="text-xl font-semibold text-white">Q</span>
              </div>
            </div>

            {/* Heading */}
            <h2 className="text-lg font-medium tracking-tight text-white sm:text-xl">
              Preparing your workspace
            </h2>

            {/* Description */}
            <p className="mt-2 max-w-70 text-xs leading-6 text-zinc-500 sm:text-sm">
              Setting things up. Your development environment will be ready
              shortly.
            </p>

            {/* Animated loading indicator */}
            <div className="mt-8 flex items-center gap-1.5">
              <span className="h-1 w-1 animate-bounce rounded-full bg-violet-400 [animation-delay:0ms]" />
              <span className="h-1 w-1 animate-bounce rounded-full bg-violet-400 [animation-delay:150ms]" />
              <span className="h-1 w-1 animate-bounce rounded-full bg-violet-400 [animation-delay:300ms]" />
            </div>

            <span className="mt-3 text-[10px] font-medium uppercase tracking-[0.2em] text-zinc-600">
              Qelvian AI · Initializing
            </span>
          </div>
        </div>
      }
    >
      <Header />
      <div className="mt-25">
        <WorkspaceOnboarding />
      </div>
    </Suspense>
  );
}
