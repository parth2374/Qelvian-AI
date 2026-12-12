import React from "react";

const Avatar = ({ initials, image, className = "" }) => (
  <div
    className={`flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-linear-to-br from-orange-300 to-orange-500 text-[10px] font-semibold text-neutral-900 ${className}`}
  >
    {image ? (
      <img src={image} alt="" className="h-full w-full object-cover" />
    ) : (
      initials
    )}
  </div>
);

const Message = ({ name, avatar, children, time, className = "" }) => (
  <div className={`flex items-start gap-3 ${className}`}>
    <Avatar initials={avatar} />
    <div className="min-w-0 flex-1">
      <div className="mb-2 text-xs font-semibold text-neutral-200">{name}</div>
      {children}
      {time && <p className="mt-2 text-[11px] text-neutral-500">{time}</p>}
    </div>
  </div>
);

const Bubble = ({ children, className = "" }) => (
  <div
    className={`rounded-[22px] bg-[#202123] px-4 py-3 text-[13px] leading-[1.55] text-neutral-200 shadow-sm sm:px-5 ${className}`}
  >
    {children}
  </div>
);

function WorkspaceDemo() {
  return (
    <main className="bg-[#101112] text-white">
      <section className="mx-auto grid w-full max-w-360 grid-cols-1 items-start gap-12 px-5 py-16 sm:px-8 md:grid-cols-[0.8fr_1.2fr] lg:grid-cols-[0.8fr_1.2fr] lg:gap-16 lg:px-14 xl:px-20">
        {/* Left: headline and supporting copy */}
        <div className="mx-auto w-full max-w-107.5 md:sticky md:top-30 lg:mx-0 lg:pl-2">
          <h1 className="font-serif text-[clamp(2rem,4.5vw,3.7rem)] leading-[0.98] tracking-[-0.055em] text-[#f6f4f0]">
            There’s more
            <br />
            work than your
            <br />
            team has time for.
          </h1>
          <p className="mt-7 max-w-85 text-sm leading-[1.55] text-[#92969d] sm:text-[13px]">
            Developers need more than AI that writes code. They need an autonomous engineering partner that understands codebases, plans tasks, implements changes, runs tests, and delivers reliable, review-ready solutions.
          </p>
        </div>

        {/* Right: illustrative agent conversation */}
        <div className="mx-auto w-full max-w-175 space-y-7 lg:mx-0 lg:space-y-8">
          <div className="space-y-4">
            {/* Developer request */}
            <Message name="Alex" avatar="A">
              <Bubble className="inline-block max-w-full sm:max-w-117.5">
                <span className="font-semibold text-neutral-100">@Qelvian</span>
                <span className="ml-2">
                  Fix the authentication issue in my GitHub repository and add proper error handling to the login API.
                </span>
              </Bubble>
            </Message>

            {/* Repository connection */}
            <div className="flex items-center justify-center gap-2 px-2 text-center text-[11px] text-neutral-500">
              <span className="h-3 w-3 rounded-full bg-linear-to-br from-emerald-300 to-green-500" />
              <span className="font-semibold text-neutral-300">Qelvian</span>
              <span>connected to</span>
              <span className="text-neutral-300">GitHub Repository</span>
            </div>

            {/* Agent analysis */}
            <Message
              name="Qelvian  ·  Your Autonomous Software Engineer"
              avatar="Q"
            >
              <Bubble className="max-w-142.5">
                I've cloned your repository and started analyzing the codebase. I'm tracing the authentication flow, identifying the root cause, and preparing an implementation plan.
                <div className="mt-4 space-y-2 rounded-xl bg-[#292a2c] p-3">
                  <div className="flex items-center gap-2 text-xs text-neutral-300">
                    <span className="text-emerald-400">✓</span>
                    Repository cloned successfully
                  </div>
                  <div className="flex items-center gap-2 text-xs text-neutral-300">
                    <span className="text-emerald-400">✓</span>
                    Codebase analyzed
                  </div>
                  <div className="flex items-center gap-2 text-xs text-neutral-300">
                    <span className="animate-pulse text-blue-400">●</span>
                    Identifying authentication issues
                  </div>
                </div>
                <p className="mt-2 text-[11px] text-neutral-500">
                  Worked for 3 minutes
                </p>
              </Bubble>
            </Message>

            {/* Implementation plan */}
            <div className="ml-11 rounded-[22px] bg-[#202123] p-4 sm:ml-11 sm:p-5">
              <div className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-neutral-100">
                <span className="text-emerald-400">✦</span>
                Qelvian Implementation Plan
              </div>

              <p className="mt-3 text-xs leading-relaxed text-[#9ca3af]">
                Here's the proposed approach before making changes to your codebase.
              </p>

              <div className="mt-4 space-y-3 text-xs text-neutral-300">
                <div className="flex gap-2">
                  <span className="text-emerald-400">01.</span>
                  Identify and fix authentication logic
                </div>
                <div className="flex gap-2">
                  <span className="text-emerald-400">02.</span>
                  Implement API error handling
                </div>
                <div className="flex gap-2">
                  <span className="text-emerald-400">03.</span>
                  Add and execute relevant tests
                </div>
              </div>

              <div className="mt-5 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="rounded-full bg-white px-4 py-2 text-[11px] font-semibold text-neutral-900 transition hover:bg-neutral-200"
                >
                  Approve plan
                </button>
                <button
                  type="button"
                  className="rounded-full border border-white/10 px-4 py-2 text-[11px] text-neutral-300 transition hover:bg-white/5"
                >
                  Request changes
                </button>
              </div>
            </div>

            {/* Completed task */}
            <div className="ml-11 max-w-140">
              <Bubble>
                <div className="flex items-center gap-2 font-semibold text-neutral-100">
                  <span className="text-emerald-400">✓</span>
                  Implementation completed
                </div>

                <p className="mt-2">
                  Authentication issues fixed, error handling implemented, and all relevant tests passed. Your changes are ready for review.
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <span className="rounded-md bg-emerald-500/10 px-2 py-1 text-[10px] text-emerald-400">
                    Tests passed
                  </span>
                  <span className="rounded-md bg-blue-500/10 px-2 py-1 text-[10px] text-blue-400">
                    Changes reviewed
                  </span>
                </div>

                <div className="mt-3 rounded-xl bg-[#292a2c] p-3">
                  <p className="text-xs font-medium text-neutral-200">
                    Ready for Pull Request
                  </p>
                  <p className="mt-1 text-[11px] text-neutral-500">
                    Branch: ase/fix-authentication
                  </p>
                  <button
                    type="button"
                    className="mt-3 rounded-full bg-white px-4 py-2 text-[11px] font-semibold text-neutral-900 transition hover:bg-neutral-200"
                  >
                    Review changes
                  </button>
                </div>

                <p className="mt-2 text-[11px] text-neutral-500">
                  Worked for 5 minutes
                </p>
              </Bubble>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

export default WorkspaceDemo;