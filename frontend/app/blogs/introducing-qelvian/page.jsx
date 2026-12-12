import React from "react";
import Header from "./../../../components/landingPage/Header";
import QelvianFooter from "./../../../components/landingPage/QelvianFooter";

const intro = [
  "Software engineering is changing. AI can now understand code, generate implementations, debug errors, and help developers move faster than ever before.",
  "But building software involves much more than writing code.",
  "A typical engineering task begins with understanding an unfamiliar codebase, identifying the right files, tracing dependencies, investigating the problem, and deciding how to approach a solution.",
  "Then comes implementation, testing, debugging, reviewing changes, and making sure the final result is ready to merge.",
  "Developers still have to coordinate every step, move between tools, verify AI-generated changes, and keep track of what has been completed.",
  "AI can write the code.",
  "But developers still manage the entire engineering workflow.",
  "We believe the next step in AI-powered software development is not simply a better coding assistant. It is an autonomous software engineer that can take responsibility for an engineering task from understanding the problem to delivering a verified solution."
];

const sections = [
  {
    title: "The problem with today's AI coding tools",
    subs: [
      {
        heading: "Code generation is only one part of software engineering",
        body: [
          "Modern AI coding assistants can generate functions, explain code, suggest fixes, and help developers work through implementation details.",
          "But real engineering tasks rarely exist in isolation.",
          "A bug may involve multiple files. A feature may require understanding existing architecture. A seemingly simple change can introduce regressions somewhere else in the application.",
          "Writing code is one step. Understanding the system, making the right changes, and verifying the outcome are equally important."
        ]
      },
      {
        heading: "The developer still manages the workflow",
        body: [
          "Developers often have to explain the repository, identify relevant files, guide the implementation, run tests, inspect diffs, and repeatedly ask the AI to continue.",
          "The work remains fragmented across conversations, terminals, editors, and GitHub.",
          "The opportunity is to move beyond tools that help with individual coding tasks toward agents that can manage complete engineering workflows."
        ]
      }
    ]
  },
  {
    title: "Introducing Qelvian AI",
    subs: [
      {
        heading: "An autonomous software engineering agent",
        body: [
          "Qelvian AI is an AI-powered autonomous software engineer designed to work with real software repositories and engineering tasks.",
          "Give it a GitHub repository and describe the issue or feature you want addressed. Qelvian AI investigates the codebase, understands the relevant implementation, develops a plan, and works toward completing the task.",
          "Instead of stopping at a suggested solution, it aims to carry the engineering workflow through implementation, verification, and reviewable changes."
        ]
      },
      {
        heading: "From an issue to an implementation",
        body: [
          "Qelvian AI starts by understanding the repository rather than immediately generating code.",
          "It explores the project structure, examines relevant files, investigates dependencies, and identifies the areas that need to change.",
          "It then develops an implementation plan and executes the approved work.",
          "The goal is simple: reduce the amount of manual coordination required to move from a software problem to a working implementation."
        ]
      }
    ]
  },
  {
    title: "How Qelvian AI works",
    subs: [
      {
        heading: "1. Repository understanding",
        body: [
          "Every repository has its own architecture, conventions, dependencies, and implementation patterns.",
          "Qelvian AI examines the codebase to understand its structure and identify the files and components relevant to the requested task.",
          "This repository-level understanding helps the agent make changes that fit the existing project instead of treating every task as an isolated coding exercise."
        ]
      },
      {
        heading: "2. Planning and task execution",
        body: [
          "Before making changes, Qelvian AI develops an approach to the task.",
          "It breaks down the requested work, identifies implementation steps, and determines which parts of the codebase need attention.",
          "Once the plan is ready, the agent proceeds with the implementation, keeping the work connected to the original engineering objective."
        ]
      },
      {
        heading: "3. Human-in-the-loop code review",
        body: [
          "Autonomy should not mean giving up control.",
          "Qelvian AI presents proposed code changes as reviewable diffs, allowing developers to inspect the implementation and approve individual changes.",
          "This human-in-the-loop approach keeps developers involved in decisions that matter while reducing the need to manually coordinate every implementation step."
        ]
      },
      {
        heading: "4. Testing and verification",
        body: [
          "A code change is not complete simply because it has been generated.",
          "Qelvian AI can run relevant project commands and tests to verify the implementation and identify potential issues.",
          "The objective is to make engineering work more inspectable, with verification evidence helping developers understand what was executed and what succeeded."
        ]
      },
      {
        heading: "5. Git branches and pull requests",
        body: [
          "After approved changes are finalized and verified, Qelvian AI can carry the workflow toward Git integration.",
          "Changes are organized on a dedicated task branch rather than being pushed directly to the main branch.",
          "The workflow can then proceed through committing, pushing, and creating a pull request for the development team to review."
        ]
      }
    ]
  },
  {
    title: "Beyond the AI coding assistant",
    subs: [
      {
        heading: "From generating code to completing engineering work",
        body: [
          "An AI coding assistant helps developers write code. An autonomous software engineer aims to take responsibility for a larger unit of engineering work.",
          "That distinction changes the workflow.",
          "Instead of repeatedly prompting an assistant to inspect, implement, test, and review, developers can delegate a task and supervise its progress through a structured process.",
          "The developer remains in control of the outcome while the agent handles more of the work required to get there."
        ]
      },
      {
        heading: "Keeping developers in control",
        body: [
          "Software engineering requires judgment, accountability, and careful review.",
          "Qelvian AI is designed around a workflow where developers can inspect plans, review proposed changes, approve work, and examine verification results.",
          "The objective is not to remove developers from software engineering. It is to give them more leverage by reducing repetitive implementation and coordination work."
        ]
      }
    ]
  },
  {
    title: "The future of autonomous software engineering",
    subs: [
      {
        heading: "A new way to build software",
        body: [
          "We believe software development will increasingly involve teams of people working alongside capable AI agents.",
          "As these agents become better at understanding repositories, planning changes, using development tools, and verifying their work, they will move beyond isolated code suggestions.",
          "They will become active participants in the engineering lifecycle.",
          "The important question will no longer be only how quickly AI can generate code. It will be how reliably it can turn an engineering objective into a working, reviewable result."
        ]
      },
      {
        heading: "What we are building",
        body: [
          "Qelvian AI is our step toward that future.",
          "We are building an autonomous software engineering experience that connects repository understanding, planning, implementation, testing, human review, and GitHub workflows.",
          "There is still much to improve. Reliable autonomy requires better reasoning, stronger verification, clear permissions, and transparent execution.",
          "But we believe the direction is clear.",
          "The future of software engineering will not be defined only by AI that writes code.",
          "It will be shaped by AI that can help carry engineering work forward.",
          "That is what we are building with Qelvian AI."
        ]
      }
    ]
  }
];

const tags = ["AI Engineering", "Product", "Autonomous Agents"];
const authors = ["Qelvian AI Team"];

function ridgePath(i) {
  const y0 = 292 + i * 5.5;
  const dip = 30 + i * 2;
  return (
    `M0 ${y0 - 36 + i * 1.5} ` +
    `C 90 ${y0 - 24}, 170 ${y0 + dip * 0.3}, 300 ${y0 + dip * 0.25} ` +
    `S 510 ${y0 - 24}, 600 ${y0 - 40 + i * 1.5}`
  );
}

function Hero() {
  return (
    <div className="aspect-600/336 w-full overflow-hidden rounded-2xl bg-[#0a0a0a]">
      <svg
        viewBox="0 0 600 336"
        className="h-full w-full"
        preserveAspectRatio="xMidYMid slice"
        role="img"
        aria-label="A lone figure standing beneath a column of light rising into a starry sky"
      >
        <defs>
          <radialGradient id="sky" cx="50%" cy="100%" r="80%">
            <stop offset="0" stopColor="#fff" stopOpacity="0.45" />
            <stop offset="0.5" stopColor="#fff" stopOpacity="0.08" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="beam" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
            <stop offset="1" stopColor="#fff" stopOpacity="0.55" />
          </linearGradient>
          <radialGradient id="pool" cx="50%" cy="50%" r="50%">
            <stop offset="0" stopColor="#fff" stopOpacity="0.95" />
            <stop offset="0.45" stopColor="#fff" stopOpacity="0.4" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </radialGradient>
          <filter id="grainFilter" x="0" y="0" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="1.1"
              numOctaves="2"
              seed="7"
            />
            <feColorMatrix
              type="matrix"
              values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 9 -3.9"
            />
          </filter>
          <filter id="soft">
            <feGaussianBlur stdDeviation="6" />
          </filter>
          <mask id="grainMask">
            <rect width="600" height="336" fill="#000" />
            <rect width="600" height="336" filter="url(#grainFilter)" />
          </mask>
        </defs>

        {/* faint stars */}
        {[
          [24, 22],
          [96, 60],
          [150, 28],
          [210, 90],
          [388, 40],
          [455, 78],
          [512, 30],
          [560, 120],
          [60, 140],
          [430, 150],
          [350, 110],
          [120, 190],
          [540, 210],
        ].map(([x, y], i) => (
          <circle
            key={i}
            cx={x}
            cy={y}
            r={i % 3 === 0 ? 1.1 : 0.7}
            fill="#fff"
            opacity="0.7"
          />
        ))}

        {/* sky glow */}
        <rect width="600" height="336" fill="url(#sky)" />

        {/* grainy beam + glow */}
        <g mask="url(#grainMask)">
          <rect width="600" height="336" fill="url(#sky)" />
          <polygon points="292,0 308,0 352,300 248,300" fill="url(#beam)" />
          <ellipse cx="300" cy="300" rx="190" ry="60" fill="url(#pool)" />
        </g>

        {/* soft core of the beam */}
        <polygon
          points="295,0 305,0 336,300 264,300"
          fill="#fff"
          opacity="0.35"
          filter="url(#soft)"
        />

        {/* terrain */}
        <rect y="300" width="600" height="36" fill="#0a0a0a" opacity="0.0" />
        <g fill="none" stroke="#fff" strokeWidth="0.7">
          {Array.from({ length: 12 }).map((_, i) => (
            <path key={i} d={ridgePath(i)} opacity={0.18 + (i % 4) * 0.08} />
          ))}
        </g>

        {/* lone figure */}
        <g fill="#0a0a0a">
          <rect x="298.2" y="306" width="3.6" height="11" rx="1.6" />
          <circle cx="300" cy="303.8" r="2" />
        </g>
      </svg>
    </div>
  );
}

/* Page */

export default function IntroducingQelvian() {
  return (
    <>
      <Header />

      <div className="min-h-screen bg-[#0b0b0b] text-neutral-200 antialiased">
        <style>{`
            .font-display { letter-spacing: -0.02em; }
            .font-body { font-family: 'Inter', system-ui, -apple-system, 'Segoe UI', sans-serif; }
        `}</style>

        <main className="font-body mx-auto w-full max-w-165 px-5 pb-28 pt-30 sm:pt-34">
          {/* Back link */}
          <a
            href="/"
            className="inline-flex items-center gap-2 text-sm text-neutral-400 transition-colors hover:text-white focus-visible:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <svg
              width="12"
              height="12"
              viewBox="0 0 12 12"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M7.5 2.5 4 6l3.5 3.5"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            Home
          </a>

          {/* Title */}
          <h1 className="font-display mt-9 text-[44px] font-serif leading-[1.02] text-white sm:text-[58px]">
            Introducing Qelvian
          </h1>

          {/* Tags */}
          <ul className="mt-6 flex flex-wrap gap-2">
            {tags.map((t) => (
              <li
                key={t}
                className="rounded-lg border border-white/15 bg-white/3 px-2.5 py-1 text-[13px] font-medium text-neutral-200"
              >
                {t}
              </li>
            ))}
          </ul>

          {/* Hero */}
          <div className="mt-9">
            <Hero />
          </div>

          {/* Article */}
          <article className="mt-12 text-[17px] leading-[1.7] text-neutral-200">
            <div className="space-y-6">
              {intro.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>

            {sections.map((s) => (
              <section key={s.title} className="mt-20">
                <h2 className="font-serif text-[34px] font-normal leading-[1.1] text-white sm:text-[40px]">
                  {s.title}
                </h2>

                {s.subs.map((sub) => (
                  <div key={sub.heading} className="mt-10">
                    <h3 className="text-[19px] font-semibold leading-snug text-white">
                      {sub.heading}
                    </h3>

                    <div className="mt-4 space-y-6">
                      {sub.body.map((p) => (
                        <p key={p}>{p}</p>
                      ))}

                      {sub.steps && (
                        <ol className="space-y-3 border-l border-white/15 pl-5">
                          {sub.steps.map((step, i) => (
                            <li key={step} className="relative">
                              <span className="absolute -left-6.75 top-[0.72em] h-1.5 w-1.5 rounded-full bg-white/70" />
                              <span className="sr-only">{`Step ${i + 1}: `}</span>
                              {step}
                            </li>
                          ))}
                        </ol>
                      )}

                      {sub.after?.map((p) => (
                        <p key={p}>{p}</p>
                      ))}

                      {sub.systems && (
                        <dl className="space-y-4">
                          {sub.systems.map((sys) => (
                            <div
                              key={sys.name}
                              className="rounded-xl border border-white/10 bg-white/3 p-5"
                            >
                              <dt className="font-semibold text-white">
                                {sys.name}
                              </dt>
                              <dd className="mt-1.5 text-[16px] leading-[1.65] text-neutral-300">
                                {sys.text}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      )}
                    </div>
                  </div>
                ))}
              </section>
            ))}
          </article>

          {/* Byline */}
          <footer className="mt-20 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/10 pt-6 text-sm text-neutral-400">
            {authors.map((a) => (
              <span key={a} className="text-neutral-200">
                {a}
              </span>
            ))}
            <span aria-hidden="true">·</span>
            <time dateTime="2026-07-23">Jul 23, 2026</time>
          </footer>
        </main>
      </div>

      <QelvianFooter />
    </>
  );
}