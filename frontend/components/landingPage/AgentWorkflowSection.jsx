import React from "react";

const Avatar = ({ className = "", from, to, children }) => (
  <span
    className={`inline-flex shrink-0 items-center justify-center rounded-full text-[9px] font-semibold text-white ${className}`}
    style={{ backgroundImage: `linear-gradient(135deg, ${from}, ${to})` }}
    aria-hidden="true"
  >
    {children}
  </span>
);

const LoopBadge = ({ count }) => (
  <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-amber-400">
    <svg viewBox="0 0 16 16" className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13 8a5 5 0 0 1-8.6 3.5M3 8a5 5 0 0 1 8.6-3.5" />
      <path d="M11.8 1.8v2.9H8.9M4.2 14.2v-2.9h2.9" />
    </svg>
    {count}
  </span>
);

const DragHandle = () => (
  <svg viewBox="0 0 8 12" className="h-3 w-2 text-neutral-400" fill="currentColor" aria-hidden="true">
    <circle cx="1.5" cy="2" r="1" /><circle cx="6.5" cy="2" r="1" />
    <circle cx="1.5" cy="6" r="1" /><circle cx="6.5" cy="6" r="1" />
    <circle cx="1.5" cy="10" r="1" /><circle cx="6.5" cy="10" r="1" />
  </svg>
);

const Node = ({ style, label, owner, ownerAvatar, leading, trailing, active }) => (
  <div className="absolute -translate-y-1/2 workflow-node" style={style}>
    <div
      className={`flex items-center gap-2 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[12px] font-semibold text-white ${
        active
          ? "workflow-node-card-active border border-sky-200/80 bg-[#26272b]"
          : "border border-white/5 bg-[#26272b]"
      }`}
    >
      {leading}
      <span>{label}</span>
      {trailing}
    </div>
    <div className="mt-1.5 flex items-center gap-1.5 whitespace-nowrap pl-0.5 text-[11px] text-neutral-400">
      {ownerAvatar}
      {owner}
    </div>
  </div>
);

const WorkflowCanvas = () => (
  <div className="relative overflow-hidden rounded-xl border border-white/5 bg-[#0e0e10]">
    {/* Horizontal scroll on very small screens so nodes never overlap */}
    <div className="overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden">
      <div
        className="relative min-w-125 aspect-499/214"
        style={{
          backgroundImage: "radial-gradient(rgba(255,255,255,0.09) 1px, transparent 1px)",
          backgroundSize: "14px 14px",
        }}
      >
        {/* connectors */}
        <svg
          viewBox="0 0 499 214"
          className="absolute inset-0 h-full w-full"
          preserveAspectRatio="none"
          fill="none"
          aria-hidden="true"
        >
          {/* active (green) edges */}
          <path
            d="M130 90 C152 90 152 51 174 51"
            className="workflow-line-active"
            stroke="#22c55e"
            strokeWidth="1.6"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M130 90 C152 90 152 127 174 127"
            className="workflow-line-active"
            stroke="#22c55e"
            strokeWidth="1.6"
            vectorEffect="non-scaling-stroke"
          />

          {/* pending (grey) edges */}
          <path
            d="M335 51 C366 51 362 90 392 90"
            className="workflow-line-pending"
            stroke="#4b4c52"
            strokeWidth="1.6"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M353 127 C372 127 372 90 392 90"
            className="workflow-line-pending"
            stroke="#4b4c52"
            strokeWidth="1.6"
            vectorEffect="non-scaling-stroke"
          />
          <path
            d="M490 90 L499 90"
            className="workflow-line-pending"
            stroke="#4b4c52"
            strokeWidth="1.6"
            vectorEffect="non-scaling-stroke"
          />

          {/* dashed hand-off line */}
          <path
            d="M74 106 C150 152 300 176 499 178"
            stroke="#55565c"
            strokeWidth="1.2"
            strokeDasharray="4 4"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        {/* small pointer near first node */}
        <svg viewBox="0 0 12 12" className="absolute h-2.5 w-2.5 text-neutral-500" style={{ left: "15.2%", top: "50.5%" }} fill="currentColor" aria-hidden="true">
          <path d="M6 1 L11 8 H1 Z" />
        </svg>

        {/* nodes */}
        <Node
          style={{ left: "3.8%", top: "42%", animationDelay: "0.1s" }}
          label="Inspect Repository"
          owner="Repository Agent"
          ownerAvatar={<Avatar className="h-3.5 w-3.5" from="#c084fc" to="#6366f1" />}
          leading={
            <span className="workflow-success-icon inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500">
              <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M2.5 6.2l2.3 2.3 4.7-5" />
              </svg>
            </span>
          }
        />
        <Node
          active
          style={{ left: "34.9%", top: "23.8%", animationDelay: "0.4s" }}
          label="Plan code changes"
          owner="Planning Agent"
          ownerAvatar={<Avatar className="h-3.5 w-3.5" from="#67e8f9" to="#3b82f6" />}
          leading={<DragHandle />}
          trailing={<LoopBadge count={2} />}
        />
        <Node
          style={{ left: "34.9%", top: "59.3%", animationDelay: "0.7s" }}
          label="Implement changes"
          owner="Coding Agent"
          ownerAvatar={<Avatar className="h-3.5 w-3.5" from="#67e8f9" to="#3b82f6" />}
          leading={<DragHandle />}
          trailing={<LoopBadge count={2} />}
        />
        <Node
          style={{ left: "78.5%", top: "42%", animationDelay: "1s" }}
          label="Run test suite"
          owner="Testing Agent"
          ownerAvatar={<Avatar className="h-3.5 w-3.5" from="#fbbf24" to="#b45309">R</Avatar>}
          leading={<span className="h-4 w-4 rounded-full border-[1.5px] border-neutral-500" />}
        />
      </div>
    </div>

    {/* expand button */}
    <button
      type="button"
      aria-label="Expand workflow"
      className="absolute bottom-3 left-3 flex h-9 w-9 items-center justify-center rounded-lg border border-white/5 bg-[#26272b] text-neutral-300 transition-colors hover:bg-[#2f3035] focus-visible:outline focus-visible:outline-sky-300"
    >
      <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M2 6V2h4M10 2h4v4M14 10v4h-4M6 14H2v-4" />
      </svg>
    </button>
  </div>
);

const ITERATION_TOTAL = 4;
const ITERATION_CURRENT = 2;

const ChatPanel = () => (
  <div className="w-full text-neutral-200">
    {/* Message 1 – Jessie */}
    <div className="flex gap-3">
      <Avatar className="h-7 w-7 text-[11px]" from="#fcd9b6" to="#d99a6c">J</Avatar>
      <div className="min-w-0 flex-1">
        <p className="mb-1.5 text-[11px] font-semibold text-white">Jessie</p>
        <div className="rounded-2xl bg-[#26272b] px-3.5 py-3 text-[13px] leading-relaxed text-neutral-300 sm:max-w-108.75">
          <span className="mr-1 rounded-md bg-white/10 px-1.5 py-0.5 font-medium text-white">@Qelvian Agent</span>
          Analyze the authentication flow in the repository and fix the login redirect issue. Identify the root cause, implement the necessary changes, and run the existing test suite to verify the fix.
          {" "}
          <span className="inline-flex items-center gap-1 align-middle font-semibold text-white">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-lg bg-emerald-600">
              <svg viewBox="0 0 12 12" className="h-2.5 w-2.5" fill="none" stroke="#fff" strokeWidth="1.2" aria-hidden="true">
                <rect x="1.5" y="1.5" width="9" height="9" rx="1" />
                <path d="M1.5 5h9M5 1.5v9" />
              </svg>
            </span>
            authentication-app
          </span>
        </div>
      </div>
    </div>

    {/* Message 2 – Influencer Manager */}
    <div className="mt-5 flex gap-3">
      <Avatar className="h-7 w-7" from="#c084fc" to="#6366f1" />
      <div className="min-w-0 flex-1">
        <p className="mb-1.5 flex flex-wrap items-center gap-x-2 text-[11px]">
          <span className="font-semibold text-white">Qelvian Agent</span>
          <span className="inline-flex items-center gap-1 text-neutral-400">
            <svg viewBox="0 0 16 16" className="h-3 w-3 text-indigo-400" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
              <path d="M2 10c2 0 2-4 4-4s2 4 4 4 2-4 4-4" />
            </svg>
            Autonomous Software Engineer
          </span>
        </p>
        <div className="inline-block rounded-2xl bg-[#26272b] px-3.5 py-2.5">
          <p className="text-[13px] text-neutral-200">I've analyzed the repository and created an execution plan.</p>
          <p className="mt-1 text-[11px] text-neutral-500">Analyzed 24 files · Identified 3 changes</p>
        </div>
      </div>
    </div>

    {/* Workflow card */}
    <div className="mt-4 rounded-2xl bg-[#26272b] p-1.5 pb-3 sm:p-1.5 sm:pb-3">
      <div className="flex items-center gap-2 px-3 pb-3 pt-2.5">
        <svg viewBox="0 0 20 20" className="h-4 w-4 text-amber-400" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 2l6.5 3.75v8.5L10 18l-6.5-3.75v-8.5z" />
          <path d="M8.5 7.5l3.5 2.5-3.5 2.5z" fill="currentColor" stroke="none" />
        </svg>
        <span className="text-[12px] font-semibold text-white">Authentication Fix Workflow</span>
        <span className="text-[11px] text-neutral-500">#1042</span>
      </div>

      <div className="px-1.5">
        <WorkflowCanvas />
      </div>

      <div className="mt-3 flex items-center gap-3 px-3.5 text-[11px] text-neutral-400">
        <span className="shrink-0">Execution progress</span>
        <div className="flex min-w-0 flex-1 items-center justify-between" aria-hidden="true">
          {Array.from({ length: ITERATION_TOTAL }).map((_, i) => (
            <span
              key={i}
              className={`h-1.5 w-1.5 rounded-full ${
                i === 0 ? "bg-emerald-500" : i === 1 ? "bg-sky-500" : "bg-neutral-600"
              }`}
            />
          ))}
        </div>
        <span className="shrink-0 tabular-nums">
          <span className="font-semibold text-white">{ITERATION_CURRENT}</span>/{ITERATION_TOTAL}
        </span>
      </div>
    </div>

    {/* Channel event */}
    <p className="mt-4 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-center text-[11px] text-neutral-500">
      <Avatar className="h-3.5 w-3.5" from="#c084fc" to="#6366f1" />
      <span className="font-semibold text-neutral-200">Qelvian Agent</span>
      assigned
      <Avatar className="h-3.5 w-3.5" from="#67e8f9" to="#3b82f6" />
      <span className="font-semibold text-neutral-200">Coding Agent,</span>
      <Avatar className="h-3.5 w-3.5" from="#fbbf24" to="#b45309">R</Avatar>
      <span className="font-semibold text-neutral-200">Testing Agent</span>
      to the task
    </p>
  </div>
);

export default function AgentWorkflowSection() {
  return (
    <section className="relative w-full bg-[#171718] text-white">
      <div
        className="mx-auto max-w-360 px-5 sm:px-8 lg:px-14 xl:px-20"
        style={{ fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif" }}
      >
        <div className="grid grid-cols-1 items-start gap-12 py-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,700px)] lg:gap-16 lg:py-0 xl:gap-24">
          {/* Left – sticky copy */}
          <div className="lg:sticky lg:top-10 lg:self-start lg:flex lg:h-fit pt-15 pb-15">
            <div className="max-w-md mx-auto">
              <h2
                className="text-[44px] leading-[0.98] tracking-[-0.02em] sm:text-6xl lg:text-[58px] xl:text-[60px] font-serif"
              >
                Your AI engineer, from issue to pull request.
              </h2>
              <p className="mt-6 max-w-75 text-[13px] leading-[1.55] text-neutral-400">
                Give Qelvian a repository and a task. It understands your codebase, plans changes, writes code, runs tests, and prepares verified updates for your review.
              </p>
            </div>
          </div>

          {/* Right – scrolling chat */}
          <div className="lg:pt-[5vh] lg:pb-[10vh]">
            <ChatPanel />
          </div>
        </div>
      </div>
    </section>
  );
}