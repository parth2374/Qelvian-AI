'use client'

import React from "react";

const Icon = ({ children, className = "h-4 w-4", sw = 1.6 }) => (
  <svg
    viewBox="0 0 24 24"
    className={className}
    fill="none"
    stroke="currentColor"
    strokeWidth={sw}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

const SearchIcon = (p) => (<Icon {...p}><circle cx="11" cy="11" r="6.5" /><path d="m20 20-4.2-4.2" /></Icon>);
const InboxIcon = (p) => (<Icon {...p}><path d="M4 13V6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5V13" /><path d="M4 13h4.5l1 2.5h5l1-2.5H20v4.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" /></Icon>);
const FlowIcon = (p) => (<Icon {...p}><circle cx="7" cy="7" r="2.5" /><circle cx="17" cy="17" r="2.5" /><path d="M9.5 7H14a3 3 0 0 1 3 3v4.5" /></Icon>);
const FolderIcon = (p) => (<Icon {...p}><path d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4l2 2.5h8A1.5 1.5 0 0 1 20.5 10v7.5A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z" /></Icon>);
const CalendarIcon = (p) => (<Icon {...p}><rect x="4" y="5.5" width="16" height="14" rx="2" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></Icon>);
const LaptopIcon = (p) => (<Icon {...p}><rect x="5" y="5.5" width="14" height="10" rx="1.5" /><path d="M3 19h18" /></Icon>);
const FilterIcon = (p) => (<Icon {...p}><path d="M4 7h16M7 12h10M10 17h4" /></Icon>);
const UsersIcon = (p) => (<Icon {...p}><circle cx="9" cy="9" r="3" /><path d="M3.5 19c.5-3 2.7-4.5 5.5-4.5s5 1.5 5.5 4.5" /><path d="M16 6.5a3 3 0 0 1 0 5.5M17.5 14.7c1.6.5 2.7 1.8 3 4.3" /></Icon>);
const ShareIcon = (p) => (<Icon {...p}><circle cx="6.5" cy="12" r="2" /><circle cx="17" cy="6.5" r="2" /><circle cx="17" cy="17.5" r="2" /><path d="m8.3 11 6.9-3.5M8.3 13l6.9 3.5" /></Icon>);
const ClipIcon = (p) => (<Icon {...p}><path d="m20 11-8 8a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7L9.5 16.5a1.7 1.7 0 0 1-2.4-2.4L15 6" /></Icon>);
const MicIcon = (p) => (<Icon {...p}><rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5" /></Icon>);
const ArrowUpIcon = (p) => (<Icon {...p}><path d="M12 19V6M6.5 11.5 12 6l5.5 5.5" /></Icon>);
const CheckIcon = (p) => (<Icon {...p} sw={2.2}><path d="m5 12.5 4.5 4.5L19 7" /></Icon>);

const PALETTE = {
  mint: ["#d6f7e8", "#7fdcc0"],
  peach: ["#fde3c8", "#f3b98c"],
  person: ["#f1d3b8", "#b9835a"],
  pink: ["#ffd3dc", "#f08aa4"],
};

const Avatar = ({ tone = "mint", className = "h-5 w-5", children }) => (
  <span
    className={`inline-flex shrink-0 items-center justify-center rounded-full text-[9px] font-semibold text-white/90 ${className}`}
    style={{ backgroundImage: `linear-gradient(145deg, ${PALETTE[tone][0]}, ${PALETTE[tone][1]})` }}
    aria-hidden="true"
  >
    {children}
  </span>
);

const CHANNELS = [
  { name: "Engineering", active: true },
  { name: "Repository Analysis" },
  { name: "Implementation" },
  { name: "Code Reviews" },
  { name: "Test Runs" },
  { name: "Pull Requests" },
  { name: "Agent Activity" },
];

const RailButton = ({ children, active, label }) => (
  <button
    type="button"
    aria-label={label}
    className={`flex h-7 w-7 items-center justify-center rounded-lg text-neutral-600 transition-colors hover:bg-black/5 focus-visible:outline focus-visible:outline-sky-400 ${
      active ? "bg-black/[0.07] text-neutral-900" : ""
    }`}
  >
    {children}
  </button>
);

const Sidebar = () => (
  <aside className="hidden w-50 shrink-0 gap-2 p-2 pr-0 md:flex" aria-label="Workspace navigation">
    {/* rail */}
    <div className="flex w-7 flex-col items-center gap-3.5">
      <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-800 text-white">
        <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <rect x="3" y="3" width="10" height="10" rx="3" />
          <path d="M6.5 8h3" strokeLinecap="round" />
        </svg>
      </span>
      <div className="mt-1.5 flex flex-col items-center gap-3">
        <RailButton label="Search"><SearchIcon className="h-3.5 w-3.5" /></RailButton>
        <RailButton label="Tasks" active><InboxIcon className="h-3.5 w-3.5" /></RailButton>
        <RailButton label="Workflows"><FlowIcon className="h-3.5 w-3.5" /></RailButton>
        <RailButton label="Repositories"><FolderIcon className="h-3.5 w-3.5" /></RailButton>
        <RailButton label="Activity"><CalendarIcon className="h-3.5 w-3.5" /></RailButton>
      </div>
      <div className="mt-auto flex flex-col items-center gap-3 pb-0.5">
        <RailButton label="Devices"><LaptopIcon className="h-3.5 w-3.5" /></RailButton>
        <Avatar tone="person" className="h-5 w-5" />
      </div>
    </div>

    {/* panel */}
    <div className="flex min-w-0 flex-1 flex-col">
      <button
        type="button"
        className="h-7 w-full rounded-xl bg-white text-[11px] font-semibold text-neutral-800 shadow-sm transition-colors hover:bg-neutral-50 focus-visible:outline focus-visible:outline-sky-400"
      >
        New task
      </button>

      <div className="mt-3.5 flex items-center gap-3 px-1 text-[10px]">
        <span className="font-semibold text-neutral-900">All</span>
        <span className="text-neutral-400">Unread</span>
        <span className="text-neutral-400">Recent</span>
        <FilterIcon className="ml-auto h-3 w-3 text-neutral-400" />
      </div>

      <nav className="mt-3 space-y-px" aria-label="Channels">
        {CHANNELS.map((c) => (
          <a
            key={c.name}
            href="#"
            onClick={(e) => e.preventDefault()}
            aria-current={c.active ? "page" : undefined}
            className={`flex h-7 items-center gap-2 rounded-lg px-2.5 text-[11px] text-neutral-700 transition-colors hover:bg-black/5 ${
              c.active ? "bg-black/[0.07] font-medium text-neutral-900" : ""
            }`}
          >
            <span className="text-neutral-500">#</span>
            <span className="truncate">{c.name}</span>
          </a>
        ))}
        <a
          href="#"
          onClick={(e) => e.preventDefault()}
          className="flex h-7 items-center gap-2 rounded-lg px-2.5 text-[11px] text-neutral-700 transition-colors hover:bg-black/5"
        >
          <Avatar tone="person" className="h-3.5 w-3.5" />
          <span>Emma</span>
        </a>
      </nav>
    </div>
  </aside>
);

const FlowNode = ({ style, label, owner, ownerTone, leading }) => (
  <div className="absolute -translate-y-1/2" style={style}>
    <div className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-white px-2 py-1 text-[10px] font-medium text-neutral-800 shadow-[0_1px_2px_rgba(0,0,0,0.08)]">
      {leading}
      {label}
    </div>
    <div className="mt-1 flex items-center gap-1 whitespace-nowrap pl-1 text-[9px] text-neutral-400">
      <Avatar tone={ownerTone} className="h-2.5 w-2.5" />
      {owner}
    </div>
  </div>
);

const SparkDots = () => (
  <svg viewBox="0 0 10 10" className="h-2.5 w-2.5 text-rose-300" fill="currentColor" aria-hidden="true">
    <circle cx="3" cy="7" r="1.1" /><circle cx="7" cy="3" r="1.1" /><circle cx="3" cy="3" r="0.8" opacity=".6" /><circle cx="7" cy="7" r="0.8" opacity=".6" />
  </svg>
);

const WorkflowCanvas = () => (
  <div className="overflow-x-auto rounded-xl bg-[#f4f4f5] scrollbar-none [&::-webkit-scrollbar]:hidden">
    <div className="relative aspect-416/149 min-w-104">
      <svg viewBox="0 0 416 149" className="absolute inset-0 h-full w-full" preserveAspectRatio="none" fill="none" aria-hidden="true">
        <g stroke="#d4d4d8" strokeWidth="1.2" vectorEffect="non-scaling-stroke">
          <path d="M106 67 C120 67 120 35 133 35" vectorEffect="non-scaling-stroke" />
          <path d="M106 67 C120 67 120 98 133 98" vectorEffect="non-scaling-stroke" />
          <path d="M244 35 C265 35 262 67 284 67" vectorEffect="non-scaling-stroke" />
          <path d="M260 98 C275 98 272 67 284 67" vectorEffect="non-scaling-stroke" />
        </g>
        <g stroke="#e4e4e7" strokeWidth="1.2">
          <path d="M364 67 C384 67 384 35 404 35" vectorEffect="non-scaling-stroke" />
          <path d="M364 67 C384 67 384 92 404 92" vectorEffect="non-scaling-stroke" />
        </g>
      </svg>

      <FlowNode
        style={{ left: "3.8%", top: "45%" }}
        label="Scan repository"
        owner="Repository Analyst"
        ownerTone="mint"
        leading={<CheckIcon className="h-3 w-3 text-emerald-500" />}
      />
      <FlowNode
        style={{ left: "32%", top: "23.5%" }}
        label="Create plan"
        owner="Planning Agent"
        ownerTone="peach"
        leading={<SparkDots />}
      />
      <FlowNode
        style={{ left: "32%", top: "66%" }}
        label="Implement changes"
        owner="Coding Agent"
        ownerTone="peach"
        leading={<SparkDots />}
      />
      <FlowNode
        style={{ left: "68%", top: "45%" }}
        label="Review changes"
        owner="Human Review"
        ownerTone="pink"
        leading={<span className="h-2.5 w-2.5 rounded-full border border-neutral-400" />}
      />

      {/* faded next steps */}
      {[
        { top: "23.5%", kind: "ring" },
        { top: "38%", kind: "dot" },
        { top: "62%", kind: "ring" },
        { top: "76%", kind: "dot" },
      ].map((c) => (
        <span
          key={c.top}
          className={`absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${
            c.kind === "ring" ? "border border-neutral-300" : "bg-rose-200"
          }`}
          style={{ left: "97%", top: c.top }}
        />
      ))}
    </div>
  </div>
);

const LOOP_TOTAL = 32;

const Chat = () => (
  <div className="mx-auto w-full max-w-127.5 space-y-3.5 px-4 pb-28 pt-4 text-[11px] text-neutral-700 sm:px-0">
    {/* user message */}
    <div className="flex items-start justify-end gap-2">
      <div className="max-w-107.5 rounded-2xl bg-sky-100/90 px-3 py-2 leading-relaxed text-neutral-700">
        <span className="mr-1 rounded bg-sky-200/70 px-1 py-px font-medium text-neutral-800">@Qelvian</span>
        Investigate the authentication issue in this repository. Identify the root cause, implement a fix, run the relevant tests, and prepare the changes for review.{" "}
        <span className="inline-flex items-center gap-1 align-middle font-medium text-neutral-800">
          <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-[3px] bg-emerald-500">
            <svg viewBox="0 0 12 12" className="h-2 w-2" fill="none" stroke="#fff" strokeWidth="1.2" aria-hidden="true">
              <rect x="1.5" y="1.5" width="9" height="9" rx="1" /><path d="M1.5 5h9M5 1.5v9" />
            </svg>
          </span>
          ecommerce-platform
        </span>
      </div>
      <Avatar tone="person" className="h-5 w-5" />
    </div>

    {/* manager reply */}
    <div className="flex gap-2.5">
      <Avatar tone="mint" className="mt-3 h-5 w-5" />
      <div className="min-w-0 flex-1">
        <p className="mb-1 flex items-center gap-1.5 text-[9px]">
          <span className="font-semibold text-neutral-800">Qelvian AI</span>
          <span className="text-neutral-500">•• Autonomous Software Engineer</span>
        </p>
        <div className="inline-block rounded-2xl bg-white px-3 py-2 shadow-[0_1px_3px_rgba(0,0,0,0.07)] ring-1 ring-black/4">
          <p className="text-neutral-800">I'll investigate the repository, identify the issue, and work through the implementation and verification steps.</p>
          <p className="mt-1 text-[9px] text-neutral-400">Repository connected</p>
        </div>

        {/* workflow card */}
        <div className="mt-2.5 rounded-2xl bg-white p-2.5 shadow-[0_1px_3px_rgba(0,0,0,0.07)] ring-1 ring-black/5">
          <div className="mb-2 flex items-center gap-1.5 px-0.5">
            <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 text-amber-400" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
              <path d="M10 2l6.5 3.75v8.5L10 18l-6.5-3.75v-8.5z" />
              <path d="M8.5 7.5l3.5 2.5-3.5 2.5z" fill="currentColor" stroke="none" />
            </svg>
            <span className="text-[10px] font-semibold text-neutral-800">Engineering Workflow</span>
            <span className="text-[9px] text-neutral-400">#1042</span>
            <span className="ml-auto flex items-center gap-1 text-[9px] text-neutral-400">
              <span className="hidden sm:inline">Agent</span>
              <Avatar tone="person" className="h-3.5 w-3.5" />
              <span className="font-medium text-neutral-700">Qelvian</span>
            </span>
          </div>

          <WorkflowCanvas />

          <div className="mt-2 flex items-center gap-2 px-1 text-[9px] text-neutral-400">
            <span className="shrink-0">Workflow progress</span>
            <div className="flex min-w-0 flex-1 items-center justify-between" aria-hidden="true">
              {Array.from({ length: LOOP_TOTAL }).map((_, i) => (
                <span
                  key={i}
                  className={`h-1 w-1 rounded-full ${
                    i < 2 ? "bg-emerald-500" : i === 2 ? "bg-emerald-200" : i === 3 ? "bg-sky-500" : "bg-neutral-200"
                  }`}
                />
              ))}
            </div>
            <span className="shrink-0 tabular-nums">
              <span className="font-semibold text-neutral-800">7</span> /{LOOP_TOTAL}
            </span>
          </div>
        </div>

        {/* follow-up */}
        <div className="mt-2.5 inline-block rounded-2xl bg-white px-3 py-2 shadow-[0_1px_3px_rgba(0,0,0,0.07)] ring-1 ring-black/4">
          <p className="text-neutral-800">
            Repository analysis complete. I've identified the relevant authentication files and prepared an implementation plan.
          </p>
          <p className="mt-1 text-[9px] text-neutral-400">Analysis Completed</p>
        </div>
      </div>
    </div>

    {/* channel event */}
    <p className="flex flex-wrap items-center justify-center gap-x-1 gap-y-1 text-center text-[9px] text-neutral-400">
      <Avatar tone="mint" className="h-2.5 w-2.5" />
      <span className="font-medium text-neutral-600">Repository Analyst</span>
      added
      <Avatar tone="peach" className="h-2.5 w-2.5" />
      <span className="font-medium text-neutral-600">Coding Agent</span>
      added to the channel
      <Avatar tone="pink" className="h-2.5 w-2.5" />
      <span className="font-medium text-neutral-600">Planning Agent</span>
    </p>

    {/* partially hidden next message */}
    <div className="flex gap-2.5">
      <Avatar tone="peach" className="h-5 w-5" />
      <p className="text-[9px] font-semibold text-neutral-800">Qelvian AI</p>
    </div>
  </div>
);

const TABS = ["Channel", "Files", "Calendar", "Signals"];

const MainPanel = () => (
  <main className="relative flex min-w-0 flex-1 flex-col overflow-hidden rounded-[20px] bg-white">
    {/* header */}
    <header className="flex h-11 shrink-0 items-center gap-3 px-4 sm:px-5">
      <h1 className="truncate text-[11px] font-semibold text-neutral-900">
        Engineering
        <span className="ml-2 hidden font-normal text-neutral-400 sm:inline">ecommerce-platform</span>
      </h1>
      <nav className="ml-auto flex items-center gap-3.5 text-[10px] sm:gap-5" aria-label="Channel views">
        {TABS.map((t, i) => (
          <a
            key={t}
            href="#"
            onClick={(e) => e.preventDefault()}
            className={`${i === 0 ? "font-semibold text-neutral-900" : "hidden text-neutral-500 hover:text-neutral-800 sm:inline"}`}
          >
            {t}
          </a>
        ))}
        <button
          type="button"
          className="flex h-6 items-center gap-1 rounded-lg bg-neutral-100 px-2 text-neutral-600 transition-colors hover:bg-neutral-200 focus-visible:outline focus-visible:outline-sky-400"
          aria-label="18 members"
        >
          <UsersIcon className="h-3 w-3" />
          <span className="text-[10px] font-medium">18</span>
        </button>
        <button
          type="button"
          aria-label="Share"
          className="flex h-6 w-6 items-center justify-center rounded-lg bg-neutral-100 text-neutral-600 transition-colors hover:bg-neutral-200 focus-visible:outline focus-visible:outline-sky-400"
        >
          <ShareIcon className="h-3 w-3" />
        </button>
      </nav>
    </header>

    {/* scroll area */}
    <div className="min-h-0 flex-1 overflow-y-auto scrollbar-none [&::-webkit-scrollbar]:hidden">
      <Chat />
    </div>

    {/* fade + composer */}
    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-linear-to-t from-white via-white/95 to-transparent" />
    <div className="absolute inset-x-0 bottom-3.5 px-3 sm:px-0">
      <div className="mx-auto flex h-10 w-full max-w-126.25 items-center gap-2.5 rounded-full bg-white px-3.5 shadow-[0_2px_14px_rgba(0,0,0,0.10)] ring-1 ring-black/5">
        <button type="button" aria-label="Attach file" className="text-neutral-500 hover:text-neutral-800">
          <ClipIcon className="h-3.5 w-3.5" />
        </button>
        <input
          type="text"
          placeholder="What would you like to accomplish today?"
          aria-label="Message"
          className="min-w-0 flex-1 bg-transparent text-[11px] text-neutral-800 placeholder:text-neutral-400 focus:outline-none"
        />
        <button type="button" aria-label="Voice input" className="text-neutral-400 hover:text-neutral-700">
          <MicIcon className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          aria-label="Send"
          className="flex h-6 w-6 items-center justify-center rounded-full bg-neutral-100 text-neutral-400"
        >
          <ArrowUpIcon className="h-3 w-3" />
        </button>
      </div>
    </div>
  </main>
);

export default function ChannelAppPreview() {
  return (
    <section
      className="flex w-full items-center justify-center px-3 py-8 sm:px-8 sm:py-12"
      style={{
        fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif",
        backgroundColor: "#c9c4c9",
        backgroundImage: [
          "radial-gradient(60% 55% at 12% 55%, rgba(244,176,140,0.95), rgba(244,176,140,0) 70%)",
          "radial-gradient(55% 50% at 88% 90%, rgba(160,200,245,1), rgba(160,200,245,0) 70%)",
          "radial-gradient(50% 40% at 85% 45%, rgba(186,210,240,0.8), rgba(186,210,240,0) 70%)",
          "linear-gradient(180deg, #a9a3a8 0%, #d9cfd1 14%, #efc9b4 45%, #cfd6e6 75%, #a8c8f0 100%)",
        ].join(","),
      }}
    >
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap');
      `}</style>

      <div
        className="flex h-160 w-full max-w-300 overflow-hidden rounded-[26px] p-1.25 shadow-[0_20px_60px_rgba(80,60,60,0.25)] ring-1 ring-white/50 md:h-160 md:p-1.25"
        style={{ backgroundImage: "linear-gradient(150deg, #f2d9cb 0%, #f8e8df 45%, #f3dfd3 100%)" }}
      >
        <Sidebar />
        <MainPanel />
      </div>
    </section>
  );
}