'use client'

import React, { useState } from "react";

const GROUPS = [
  {
    label: "Qelvian AI",
    items: [
      {
        q: "What is Qelvian AI?",
        a: "Qelvian is an autonomous software engineering agent that works with your existing codebase. Give it a repository and a development task, and it analyzes the project, plans the required changes, implements code, runs tests, and prepares updates for your review.",
      },
      {
        q: "How is Qelvian different from a traditional AI coding assistant?",
        a: "Traditional coding assistants primarily help you generate or edit code through prompts. Qelvian focuses on the complete engineering workflow: understanding repositories, investigating issues, planning changes, implementing solutions, executing tests, and preparing reviewable updates.",
      },
      {
        q: "What can Qelvian do?",
        a: "Qelvian can inspect repositories, understand project structure, investigate bugs and development tasks, identify relevant files, create implementation plans, modify code, execute tests, and prepare changes for human review.",
      },
    ],
  },
  {
    label: "Development & Workflow",
    items: [
      {
        q: "How does Qelvian work?",
        a: "Provide a Git repository URL and describe the task you want completed. Qelvian inspects the codebase, investigates the task, creates an execution plan, implements the required changes, and runs relevant tests before presenting the results.",
      },
      {
        q: "Do I have control over the code changes?",
        a: "Yes. Qelvian supports a human-in-the-loop review process. You can inspect the proposed changes and review individual code hunks before approving which changes should be applied.",
      },
      {
        q: "Does Qelvian run tests after modifying code?",
        a: "Yes. Qelvian can execute relevant project tests after implementation to verify the changes. Test results and execution evidence help you understand what was checked and whether the changes passed.",
      },
      {
        q: "Can Qelvian create pull requests?",
        a: "After you approve the proposed changes, Qelvian can finalize the selected updates, run verification, commit the changes on a dedicated branch, push them, and create a pull request for review.",
      },
    ],
  },
  {
    label: "Repositories & Security",
    items: [
      {
        q: "Which repositories can I use with Qelvian?",
        a: "Qelvian is designed to work with Git-based software repositories. You provide a repository URL and a task, allowing the agent to inspect the project and work within its existing code structure.",
      },
      {
        q: "Will Qelvian directly modify my main branch?",
        a: "Qelvian's workflow is designed to isolate changes on a dedicated task branch rather than directly pushing modifications to your main branch. You can review the proposed changes before they are finalized.",
      },
      {
        q: "Do I need to be an expert developer to use Qelvian?",
        a: "No. You should be able to describe the issue or feature you want addressed. Qelvian handles much of the repository investigation, planning, implementation, and verification, while keeping you involved in reviewing important changes.",
      },
    ],
  },
];

const PlusIcon = ({ open }) => (
  <span className="relative block h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true">
    <span className="absolute left-0 top-1/2 h-px w-full -translate-y-1/2 bg-current" />
    <span
      className={`absolute left-1/2 top-0 h-full w-px -translate-x-1/2 bg-current transition-transform duration-300 motion-reduce:transition-none ${
        open ? "scale-y-0" : "scale-y-100"
      }`}
    />
  </span>
);

const FaqItem = ({ id, number, question, answer, open, onToggle }) => {
  const panelId = `faq-panel-${id}`;
  const buttonId = `faq-button-${id}`;
  return (
    <div className="rounded-[20px] bg-[#171718] transition-colors hover:bg-[#1b1b1d]">
      <h3>
        <button
          id={buttonId}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={onToggle}
          className="flex w-full items-center gap-4 rounded-[20px] px-5 py-4.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300 sm:gap-5 sm:px-5"
        >
          <span className="w-5 shrink-0 text-[13px] font-medium tabular-nums text-neutral-500">
            {String(number).padStart(2, "0")}
          </span>
          <span className="flex-1 text-[14px] font-semibold leading-snug text-neutral-100">
            {question}
          </span>
          <PlusIcon open={open} />
        </button>
      </h3>
      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        className={`grid transition-[grid-template-rows] duration-300 ease-out motion-reduce:transition-none ${
          open ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
        }`}
      >
        <div className="overflow-hidden">
          <p className="px-5 pb-5 pl-14 pr-12 text-[13px] leading-relaxed text-neutral-400 sm:pl-15">
            {answer}
          </p>
        </div>
      </div>
    </div>
  );
};

export default function FaqSection() {
  const [openId, setOpenId] = useState(null);
  let counter = 0;

  return (
    <section className="w-full bg-[#0b0b0c] px-5 py-10 text-white sm:px-8 md:py-18">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Instrument+Serif&display=swap');
      `}</style>

      <div
        className="mx-auto w-full max-w-185"
        style={{ fontFamily: "'Inter', ui-sans-serif, system-ui, sans-serif" }}
      >
        {/* Heading */}
        <header className="text-center">
          <h2
            className="leading-none tracking-[-0.015em] font-serif text-[42px] sm:text-6xl lg:text-[56px] xl:text-[62px]"
          >
            Questions &amp; Answers
          </h2>
          <p className="mx-auto mt-5 max-w-105 text-[13px] leading-relaxed text-neutral-400 sm:max-w-none">
            Everything you need to know about Qelvian, autonomous development, code reviews, and repository workflows.
          </p>
        </header>

        {/* Groups */}
        <div className="mt-12 space-y-10">
          {GROUPS.map((group) => (
            <div key={group.label}>
              <p className="mb-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-neutral-500">
                {group.label}
              </p>
              <div className="space-y-2">
                {group.items.map((item) => {
                  counter += 1;
                  const id = counter;
                  return (
                    <FaqItem
                      key={id}
                      id={id}
                      number={id}
                      question={item.q}
                      answer={item.a}
                      open={openId === id}
                      onToggle={() => setOpenId(openId === id ? null : id)}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Footer */}
        <footer className="mt-14 text-center">
          <p className="text-[12px] text-neutral-400">Still need help?</p>
          <a
            href="mailto:parthbansal2374@gmail.com"
            className="mt-1 inline-block rounded text-[12px] font-semibold text-white hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
          >
            parthbansal2374@gmail.com
          </a>
        </footer>
      </div>
    </section>
  );
}