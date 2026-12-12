"use client";

import React from "react";

const CARDS = [
  {
    id: "repo-scan",
    type: "scan",
    name: "Qelvian Scanner",
    status: "Inspecting repository",
    label: "REPOSITORY SCAN",
  },
  {
    id: "codebase",
    type: "code",
    name: "Codebase Analyst",
    status: "Understanding code structure",
    label: "CODE UNDERSTANDING",
  },
  {
    id: "planner",
    type: "plan",
    name: "Planning Agent",
    status: "Creating implementation plan",
    label: "TASK PLANNING",
  },
  {
    id: "terminal",
    type: "terminal",
    name: "Execution Agent",
    status: "Running project commands",
    label: "TERMINAL EXECUTION",
  },
  {
    id: "implementation",
    type: "implementation",
    name: "Implementation Agent",
    status: "Writing code",
    label: "CODE IMPLEMENTATION",
  },
  {
    id: "diff",
    type: "diff",
    name: "Diff Analyzer",
    status: "Reviewing code changes",
    label: "CHANGE ANALYSIS",
  },
  {
    id: "tests",
    type: "tests",
    name: "Testing Agent",
    status: "Executing test suite",
    label: "TEST EXECUTION",
  },
  {
    id: "review",
    type: "review",
    name: "Review Agent",
    status: "Checking implementation",
    label: "HUMAN REVIEW",
  },
  {
    id: "branch",
    type: "branch",
    name: "Git Manager",
    status: "Managing task branch",
    label: "GIT WORKFLOW",
  },
  {
    id: "verification",
    type: "verification",
    name: "Verification Agent",
    status: "Validating final changes",
    label: "FINAL VERIFICATION",
  },
  {
    id: "pull-request",
    type: "pr",
    name: "PR Assistant",
    status: "Preparing pull request",
    label: "PULL REQUEST",
  },
  {
    id: "evidence",
    type: "evidence",
    name: "Evidence Collector",
    status: "Collecting execution results",
    label: "EXECUTION EVIDENCE",
  },
];

const CODE_LINES = [
  "async function analyzeRepository() {",
  "  const files = await repo.getFiles();",
  "  const context = await buildContext(files);",
  "  return await agent.analyze(context);",
  "}",
  "",
  "const result = await analyzeRepository();",
  "console.log(result);",
];

function MiniIcon({ children }) {
  return (
    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/6 text-[11px] font-bold text-white/80">
      {children}
    </span>
  );
}

function CardHeader({ icon, title, right }) {
  return (
    <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <MiniIcon>{icon}</MiniIcon>
        <span className="truncate text-[12px] font-semibold text-white/90">
          {title}
        </span>
      </div>
      {right && (
        <span className="shrink-0 text-[10px] text-white/40">{right}</span>
      )}
    </div>
  );
}

function ScanBody() {
  const files = [
    ["src/", "folder"],
    ["app/", "folder"],
    ["components/", "folder"],
    ["package.json", "file"],
    ["tsconfig.json", "file"],
    ["README.md", "file"],
  ];

  return (
    <div className="relative h-full overflow-hidden">
      <CardHeader icon="⌕" title="Repository Explorer" right="Scanning..." />
      <div className="scan-content relative space-y-2 px-4 py-3">
        {files.map(([name, type], i) => (
          <div
            key={name}
            className="scan-row flex items-center gap-2 text-[11px]"
            style={{ animationDelay: `${i * 0.35}s` }}
          >
            <span className="text-white/35">{type === "folder" ? "▸" : "◇"}</span>
            <span className="text-white/70">{name}</span>
            <span className="ml-auto text-[9px] text-emerald-400/70">
              {type === "folder" ? "directory" : "indexed"}
            </span>
          </div>
        ))}
        <div className="scan-beam pointer-events-none absolute inset-x-0 top-0 h-10" />
      </div>
      <div className="absolute bottom-0 left-0 right-0 h-8 bg-linear-to-t from-[#101010] to-transparent" />
    </div>
  );
}

function CodeBody() {
  return (
    <div className="h-full overflow-hidden">
      <CardHeader icon="{" title="Codebase Context" right="index.ts" />
      <div className="code-window px-4 pt-3">
        <div className="code-scroll space-y-2 font-mono text-[10px] leading-relaxed">
          {CODE_LINES.map((line, i) => (
            <div key={i} className="flex gap-3 whitespace-pre">
              <span className="w-4 shrink-0 text-right text-white/20">
                {i + 1}
              </span>
              <span
                className={
                  line.includes("function") || line.includes("const")
                    ? "text-sky-300"
                    : line.includes("return") || line.includes("await")
                    ? "text-purple-300"
                    : "text-white/60"
                }
              >
                {line || " "}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function PlanBody() {
  const tasks = [
    "Inspect repository structure",
    "Identify relevant files",
    "Create implementation plan",
    "Implement required changes",
    "Run verification tests",
  ];

  return (
    <div className="h-full overflow-hidden">
      <CardHeader icon="≡" title="Implementation Plan" right="3/5 steps" />
      <div className="stagger-list space-y-3 px-4 py-4">
        {tasks.map((task, i) => (
          <div key={task} className="flex items-center gap-2.5">
            <span
              className={`grid h-4 w-4 shrink-0 place-items-center rounded-full text-[9px] ${
                i < 2
                  ? "bg-emerald-400/20 text-emerald-300"
                  : i === 2
                  ? "border border-sky-400 text-sky-300"
                  : "border border-white/15 text-white/30"
              }`}
            >
              {i < 2 ? "✓" : i === 2 ? "•" : ""}
            </span>
            <span
              className={`text-[10px] ${
                i < 2 ? "text-white/40 line-through" : "text-white/75"
              }`}
            >
              {task}
            </span>
            {i === 2 && (
              <span className="ml-auto text-[9px] text-sky-300">Active</span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function TerminalBody() {
  const logs = [
    "$ git status",
    "Checking working tree...",
    "$ npm install",
    "Resolving dependencies...",
    "$ npm test",
    "Running test suites...",
    "All checks completed.",
  ];

  return (
    <div className="h-full overflow-hidden">
      <CardHeader icon="›_" title="Agent Terminal" right="● Connected" />
      <div className="terminal-window overflow-hidden px-4 py-3 font-mono text-[10px] leading-loose">
        {logs.map((log, i) => (
          <p
            key={i}
            className={`terminal-line whitespace-nowrap ${
              log.startsWith("$")
                ? "text-emerald-300"
                : i === 6
                ? "text-emerald-400"
                : "text-white/45"
            }`}
            style={{ animationDelay: `${i * 0.7}s` }}
          >
            {log}
          </p>
        ))}
        <span className="inline-block h-3 w-1.5 animate-pulse bg-emerald-400 align-middle" />
      </div>
    </div>
  );
}

function ImplementationBody() {
  return (
    <div className="h-full overflow-hidden">
      <CardHeader icon="✎" title="Live Code Editor" right="Writing..." />
      <div className="px-4 py-3 font-mono text-[10px] leading-loose">
        <div className="text-purple-300">export async function</div>
        <div className="text-sky-300"> updateProject() {"{"}</div>
        <div className="pl-4 text-white/50">const changes = await</div>
        <div className="pl-4 text-white/50"> agent.implement(task);</div>
        <div className="pl-4 text-emerald-300">
          await applyChanges(changes);
        </div>
        <div className="text-sky-300">{"}"}</div>
        <div className="typing-line mt-2 overflow-hidden whitespace-nowrap text-emerald-300">
          // Implementation in progress...
        </div>
      </div>
    </div>
  );
}

function DiffBody() {
  const lines = [
    { sign: "@@", text: "Update user controller", type: "meta" },
    { sign: "-", text: "return oldResponse;", type: "remove" },
    { sign: "+", text: "const result = await service();", type: "add" },
    { sign: "+", text: "return formatResponse(result);", type: "add" },
    { sign: "-", text: "throw new Error();", type: "remove" },
    { sign: "+", text: "return handleError(error);", type: "add" },
  ];

  return (
    <div className="h-full overflow-hidden">
      <CardHeader
        icon="±"
        title="Change Review"
        right={<span className="text-emerald-400">+4 −2</span>}
      />
      <div className="diff-window space-y-1 px-3 py-3 font-mono text-[9px]">
        {lines.map((line, i) => (
          <div
            key={i}
            className={`diff-line flex gap-2 whitespace-nowrap rounded px-2 py-1 ${
              line.type === "add"
                ? "bg-emerald-400/10 text-emerald-300"
                : line.type === "remove"
                ? "bg-red-400/10 text-red-300"
                : "text-sky-300"
            }`}
            style={{ animationDelay: `${i * 0.55}s` }}
          >
            <span>{line.sign}</span>
            <span>{line.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function TestsBody() {
  const tests = [
    ["Unit tests", "Passed"],
    ["Integration tests", "Passed"],
    ["Regression tests", "Running"],
  ];

  return (
    <div className="h-full overflow-hidden">
      <CardHeader icon="✓" title="Test Results" right="3 suites" />
      <div className="space-y-4 px-4 py-4">
        {tests.map(([name, status], i) => (
          <div key={name}>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[10px] text-white/70">{name}</span>
              <span
                className={`text-[9px] ${
                  status === "Passed" ? "text-emerald-400" : "text-sky-300"
                }`}
              >
                {status}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
              <div
                className={`test-progress h-full rounded-full ${
                  status === "Passed" ? "bg-emerald-400" : "bg-sky-400"
                }`}
                style={{
                  animationDelay: `${i * 0.7}s`,
                  width: status === "Passed" ? "100%" : "70%",
                }}
              />
            </div>
          </div>
        ))}
      </div>
      <div className="px-4 text-[9px] text-white/35">
        Verifying changes against the project test suite
      </div>
    </div>
  );
}

function ReviewBody() {
  return (
    <div className="h-full overflow-hidden">
      <CardHeader icon="◉" title="Human Review" right="Awaiting approval" />
      <div className="review-stack space-y-2 px-4 py-3">
        <div className="review-message rounded-xl border border-white/10 bg-white/4 p-3">
          <div className="mb-1 text-[9px] font-semibold text-sky-300">
            Qelvian
          </div>
          <p className="text-[10px] leading-relaxed text-white/65">
            The changes are ready. Review the proposed code updates.
          </p>
        </div>
        <div className="review-message ml-7 rounded-xl border border-emerald-400/20 bg-emerald-400/6 p-3">
          <div className="mb-1 text-[9px] font-semibold text-emerald-300">
            Review action
          </div>
          <p className="text-[10px] text-white/65">
            ✓ Approve selected changes
          </p>
        </div>
      </div>
    </div>
  );
}

function BranchBody() {
  return (
    <div className="h-full overflow-hidden">
      <CardHeader icon="⑂" title="Git Workflow" right="Branch ready" />
      <div className="px-4 py-4">
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 place-items-center rounded-full border border-white/15 bg-white/5 text-[11px] text-white/60">
            ◉
          </div>
          <div>
            <p className="text-[10px] font-semibold text-white/80">main</p>
            <p className="text-[9px] text-white/35">Original branch</p>
          </div>
        </div>
        <div className="branch-line ml-4.25 h-8 border-l border-dashed border-emerald-400/60" />
        <div className="flex items-center gap-3">
          <div className="grid h-9 w-9 place-items-center rounded-full border border-emerald-400/40 bg-emerald-400/10 text-[11px] text-emerald-300">
            ⑂
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-semibold text-emerald-300">
              ase/fix-auth-flow
            </p>
            <p className="text-[9px] text-white/35">Dedicated task branch</p>
          </div>
        </div>
      </div>
    </div>
  );
}

function VerificationBody() {
  const checks = [
    "Changes applied",
    "Tests executed",
    "Diff inspected",
    "Results collected",
  ];

  return (
    <div className="h-full overflow-hidden">
      <CardHeader icon="◎" title="Final Verification" right="Checking" />
      <div className="verify-list space-y-3 px-4 py-4">
        {checks.map((item, i) => (
          <div
            key={item}
            className="verify-item flex items-center gap-2.5"
            style={{ animationDelay: `${i * 0.6}s` }}
          >
            <span className="grid h-4 w-4 place-items-center rounded-full bg-emerald-400/15 text-[9px] text-emerald-300">
              ✓
            </span>
            <span className="text-[10px] text-white/70">{item}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function PRBody() {
  return (
    <div className="h-full overflow-hidden">
      <CardHeader icon="⑂" title="Pull Request" right="Ready to create" />
      <div className="px-4 py-4">
        <div className="rounded-xl border border-white/10 bg-white/[0.035] p-3">
          <div className="mb-2 flex items-center gap-2">
            <span className="rounded-md bg-emerald-400/15 px-2 py-1 text-[9px] text-emerald-300">
              Ready
            </span>
            <span className="text-[9px] text-white/40">New pull request</span>
          </div>
          <p className="text-[11px] font-semibold text-white/85">
            Fix authentication flow
          </p>
          <p className="mt-1 text-[9px] text-white/40">
            ase/fix-auth-flow → main
          </p>
          <div className="mt-3 flex items-center gap-2 text-[9px]">
            <span className="text-emerald-400">+36 additions</span>
            <span className="text-red-400">−9 deletions</span>
          </div>
        </div>
        <div className="pr-button mt-3 flex items-center justify-center rounded-lg bg-emerald-400/15 py-2 text-[10px] font-semibold text-emerald-300">
          Create pull request
        </div>
      </div>
    </div>
  );
}

function EvidenceBody() {
  const commands = [
    ["npm test", "0"],
    ["npm run build", "0"],
    ["git diff --check", "0"],
  ];

  return (
    <div className="h-full overflow-hidden">
      <CardHeader icon="▤" title="Execution Evidence" right="Collected" />
      <div className="evidence-list space-y-3 px-4 py-4">
        {commands.map(([command, code], i) => (
          <div
            key={command}
            className="evidence-row flex items-center justify-between gap-2"
            style={{ animationDelay: `${i * 0.6}s` }}
          >
            <span className="truncate font-mono text-[9px] text-white/60">
              {command}
            </span>
            <span className="shrink-0 rounded bg-emerald-400/10 px-2 py-1 text-[9px] text-emerald-300">
              exit {code}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

const BODIES = {
  scan: ScanBody,
  code: CodeBody,
  plan: PlanBody,
  terminal: TerminalBody,
  implementation: ImplementationBody,
  diff: DiffBody,
  tests: TestsBody,
  review: ReviewBody,
  branch: BranchBody,
  verification: VerificationBody,
  pr: PRBody,
  evidence: EvidenceBody,
};

function AgentCard({ card }) {
  const Body = BODIES[card.type];

  return (
    <article className="agent-card group/card flex h-62.5 w-71.25 shrink-0 flex-col rounded-[25px] border border-white/9 bg-[#222222] p-2 shadow-[0_15px_45px_rgba(0,0,0,0.3)] sm:h-67.5 sm:w-82.5 sm:rounded-[28px] sm:p-2.5">
      <div className="relative min-h-0 flex-1 overflow-hidden rounded-[19px] border border-white/6 bg-[#101010] sm:rounded-[21px]">
        <div className="card-motion absolute inset-0">
          <Body />
        </div>
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-5 bg-linear-to-t from-[#101010] to-transparent" />
      </div>

      <footer className="flex items-center justify-between gap-3 px-2 pb-1 pt-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="relative grid h-7 w-7 shrink-0 place-items-center rounded-full border border-emerald-300/20 bg-emerald-400/10 text-[10px] font-bold text-emerald-300">
            Q
            <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full border border-[#222] bg-emerald-400" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-semibold text-white sm:text-xs">
              {card.name}
            </p>
            <p className="truncate text-[9px] text-white/40">
              {card.status}
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-white/8 bg-white/4 px-2 py-1 text-[8px] font-medium tracking-wide text-white/45">
          ACTIVE
        </span>
      </footer>
    </article>
  );
}

export default function AgentScroller() {
  return (
    <main className="flex w-full flex-col justify-center overflow-hidden bg-[#0a0a0a] py-6 text-white sm:py-14 lg:py-18">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Instrument+Serif&display=swap');

        @keyframes agent-marquee {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }

        @keyframes scan-move {
          0% { transform: translateY(-10px); opacity: 0; }
          20% { opacity: 1; }
          80% { opacity: 1; }
          100% { transform: translateY(125px); opacity: 0; }
        }

        @keyframes scan-row {
          0%, 100% { transform: translateX(0); opacity: .55; }
          50% { transform: translateX(9px); opacity: 1; }
        }

        @keyframes code-scroll {
          0%, 10% { transform: translateY(0); }
          90%, 100% { transform: translateY(-80px); }
        }

        @keyframes terminal-scroll {
          0%, 10% { transform: translateY(0); }
          90%, 100% { transform: translateY(-55px); }
        }

        @keyframes typing {
          from { width: 0; }
          to { width: 100%; }
        }

        @keyframes diff-slide {
          0%, 100% { transform: translateX(-12px); opacity: .4; }
          35%, 75% { transform: translateX(0); opacity: 1; }
        }

        @keyframes progress-fill {
          0% { width: 0; }
          100% { width: var(--progress-width); }
        }

        @keyframes review-enter {
          0%, 10% { transform: translateX(35px); opacity: 0; }
          35%, 85% { transform: translateX(0); opacity: 1; }
          100% { transform: translateX(-8px); opacity: .8; }
        }

        @keyframes branch-pulse {
          0%, 100% { transform: scaleY(.75); opacity: .4; }
          50% { transform: scaleY(1.15); opacity: 1; }
        }

        @keyframes verify-enter {
          0%, 10% { transform: translateX(-15px); opacity: 0; }
          40%, 100% { transform: translateX(0); opacity: 1; }
        }

        @keyframes pr-lift {
          0%, 15% { transform: translateY(12px); opacity: .4; }
          55%, 100% { transform: translateY(0); opacity: 1; }
        }

        @keyframes evidence-enter {
          0%, 10% { transform: translateX(15px); opacity: 0; }
          40%, 100% { transform: translateX(0); opacity: 1; }
        }

        .agent-track {
          animation: agent-marquee 45s linear infinite;
          will-change: transform;
        }

        .agent-marquee:hover .agent-track,
        .agent-marquee:focus-within .agent-track {
          animation-play-state: paused;
        }

        .agent-card {
          animation: card-float 5s ease-in-out infinite;
          transition: border-color .3s ease, background .3s ease;
        }

        .agent-card:nth-child(2n) { animation-delay: -1.5s; }
        .agent-card:nth-child(3n) { animation-delay: -3s; }

        .agent-card:hover {
          border-color: rgba(52, 211, 153, .35);
          background: #292929;
        }

        .scan-beam {
          background: linear-gradient(
            180deg,
            transparent,
            rgba(52, 211, 153, .12),
            transparent
          );
          animation: scan-move 3s ease-in-out infinite;
        }

        .scan-row {
          animation: scan-row 2.8s ease-in-out infinite;
        }

        .code-window {
          height: 145px;
          overflow: hidden;
        }

        .code-scroll {
          animation: code-scroll 8s ease-in-out infinite alternate;
        }

        .terminal-window {
          height: 155px;
          animation: terminal-scroll 7s ease-in-out infinite alternate;
        }

        .terminal-line {
          animation: scan-row 3s ease-in-out infinite;
        }

        .typing-line {
          max-width: max-content;
          animation: typing 4s steps(34) infinite alternate;
        }

        .diff-line {
          animation: diff-slide 4s ease-in-out infinite;
        }

        .test-progress {
          animation: progress-fill 2.5s ease-out infinite alternate;
        }

        .review-message {
          animation: review-enter 4s ease-in-out infinite;
        }

        .review-message:nth-child(2) {
          animation-delay: 1.1s;
        }

        .branch-line {
          transform-origin: top;
          animation: branch-pulse 2.5s ease-in-out infinite;
        }

        .verify-item {
          animation: verify-enter 3s ease-out infinite;
        }

        .pr-button {
          animation: pr-lift 3s ease-in-out infinite;
        }

        .evidence-row {
          animation: evidence-enter 3s ease-out infinite;
        }

        .stagger-list > *:nth-child(1) { animation: verify-enter 3s ease-out infinite; }
        .stagger-list > *:nth-child(2) { animation: verify-enter 3s ease-out .3s infinite; }
        .stagger-list > *:nth-child(3) { animation: verify-enter 3s ease-out .6s infinite; }
        .stagger-list > *:nth-child(4) { animation: verify-enter 3s ease-out .9s infinite; }
        .stagger-list > *:nth-child(5) { animation: verify-enter 3s ease-out 1.2s infinite; }

        @media (prefers-reduced-motion: reduce) {
          .agent-track,
          .agent-card,
          .scan-beam,
          .scan-row,
          .code-scroll,
          .terminal-window,
          .terminal-line,
          .typing-line,
          .diff-line,
          .test-progress,
          .review-message,
          .branch-line,
          .verify-item,
          .pr-button,
          .evidence-row,
          .stagger-list > * {
            animation: none !important;
          }
        }
      `}</style>

      {/* Heading */}
      <div className="mx-auto w-full max-w-6xl px-6 text-center sm:px-10 lg:px-16">
        <p className="mb-4 text-[10px] font-semibold uppercase tracking-[0.24em] text-emerald-400 sm:text-xs">
          Autonomous Software Engineering
        </p>

        <h2 className="mx-auto max-w-212.5 font-serif text-[2.6rem] leading-[1.04] tracking-tight sm:text-5xl lg:text-[4rem]">
          One task. Multiple agents.
        </h2>

        <p className="mx-auto mt-5 max-w-2xl text-[13px] leading-relaxed text-white/45 sm:text-sm">
          Qelvian analyzes your repository, plans and implements changes,
          runs tests, and prepares verified updates for your review.
        </p>
      </div>

      {/* Animated agent cards */}
      <div
        className="agent-marquee mt-12 overflow-hidden sm:mt-16 lg:mt-20"
        role="region"
        aria-label="Qelvian AI agent workflow"
        tabIndex={0}
      >
        <div className="agent-track flex w-max">
          <ul className="flex shrink-0 items-center gap-4 px-2 sm:gap-6 sm:px-3 lg:gap-7">
            {CARDS.map((card) => (
              <li key={card.id}>
                <AgentCard card={card} />
              </li>
            ))}
          </ul>

          {/* Duplicate cards for a seamless marquee */}
          <ul
            className="flex shrink-0 items-center gap-4 px-2 sm:gap-6 sm:px-3 lg:gap-7"
            aria-hidden="true"
          >
            {CARDS.map((card) => (
              <li key={`${card.id}-duplicate`}>
                <AgentCard card={card} />
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Bottom caption */}
      <div className="mt-9 flex items-center justify-center gap-2 px-5 text-center text-[10px] text-white/35 sm:mt-12 sm:text-xs">
        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
        From repository analysis to review-ready pull requests
      </div>
    </main>
  );
}