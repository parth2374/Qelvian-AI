'use client'

import Image from "next/image";
import React from "react";

const CHARTS = [
  {
    id: "analysis",
    title: "Repository Analysis",
    axisLabel: "Analysis Coverage (%)",
    unit: "%",
    scoreMin: 0,
    scoreMax: 100,
    scoreStep: 20,
    costMax: 30,
    costStep: 10,
    items: [
      { key: "qelvian", name: "Qelvian", score: 95, cost: 8 },
      { key: "developer", name: "Manual", sub: "Analysis", score: 70, cost: 25 },
      { key: "assistant", name: "Basic AI", sub: "Assistant", score: 60, cost: 15 },
    ],
  },
  {
    id: "implementation",
    title: "Code Implementation",
    axisLabel: "Task Completion (%)",
    unit: "%",
    scoreMin: 0,
    scoreMax: 100,
    scoreStep: 20,
    costMax: 40,
    costStep: 10,
    items: [
      { key: "qelvian", name: "Qelvian", score: 92, cost: 12 },
      { key: "developer", name: "Manual", sub: "Development", score: 75, cost: 35 },
      { key: "assistant", name: "Basic AI", sub: "Assistant", score: 65, cost: 20 },
    ],
  },
  {
    id: "verification",
    title: "Test & Verification",
    axisLabel: "Verification Coverage (%)",
    unit: "%",
    scoreMin: 0,
    scoreMax: 100,
    scoreStep: 20,
    costMax: 25,
    costStep: 5,
    items: [
      { key: "qelvian", name: "Qelvian", score: 96, cost: 7 },
      { key: "developer", name: "Manual", sub: "Testing", score: 80, cost: 20 },
      { key: "assistant", name: "Basic AI", sub: "Assistant", score: 55, cost: 15 },
    ],
  },
];

const LEGEND = [
  { label: "Qelvian AI", swatch: "bg-[#c6f135]" },
  { label: "Traditional Development", swatch: "bg-[#161616] ring-1 ring-white/10" },
  { label: "Qelvian Execution Time", swatch: "bg-[#e8e8e8]" },
  { label: "Traditional Workflow Time", swatch: "bg-[#5a3939]" },
];

function QelvianIcon() {
  return (
    <Image
      src="/Qelvian Logo.png"
      alt="Qelvian AI"
      width={40}
      height={40}
      className="h-9 w-9 rounded-xl object-contain"
    />
  );
}

function DeveloperIcon() {
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="#343434" />
      <path
        d="M15 13 8 20l7 7M25 13l7 7-7 7M23 10l-6 20"
        stroke="#fff"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

function AssistantIcon() {
  return (
    <svg viewBox="0 0 40 40" className="h-9 w-9" aria-hidden="true">
      <rect width="40" height="40" rx="11" fill="#d97757" />
      <path
        d="M20 9v22M9 20h22M12.2 12.2l15.6 15.6M27.8 12.2 12.2 27.8"
        stroke="#fff"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

const ICONS = {
  qelvian: QelvianIcon,
  developer: DeveloperIcon,
  assistant: AssistantIcon,
};

const range = (from, to, step) => {
  const out = [];
  for (let v = from; v <= to + 1e-9; v += step) out.push(v);
  return out;
};

const formatCost = (n) => `${n} min`;

function ChartPanel({ chart, ready, index }) {
  const { title, axisLabel, unit, scoreMin, scoreMax, scoreStep, costMax, costStep, items } = chart;

  const scoreTicks = range(scoreMin, scoreMax, scoreStep).reverse();
  const costTicks = range(0, costMax, costStep);

  const scorePct = (v) => ((v - scoreMin) / (scoreMax - scoreMin)) * 100;
  const costPct = (v) => (v / costMax) * 100;

  const grow = "transition-[height,bottom,top,opacity] duration-[1200ms] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none";

  return (
    <section
      aria-label={`${title} benchmark`}
      className="benchmark-panel relative block w-full min-w-0 overflow-visible opacity-100"
    >
      <h3 className="text-sm font-semibold text-white/90 sm:text-base">{title}</h3>

      <div className="mt-5 grid grid-cols-[2.75rem_minmax(0,1fr)] gap-x-1 sm:grid-cols-[3.5rem_minmax(0,1fr)] sm:gap-x-0">
        {/* Score plot */}
        <div className="relative mt-12 h-56 sm:mt-14 sm:h-75">
          <span className="absolute left-0 top-1/2 -translate-y-1/2 rotate-180 text-[11px] text-white/55 [writing-mode:vertical-rl]">
            {axisLabel}
          </span>
          {scoreTicks.map((t) => (
            <span
              key={t}
              className="absolute right-2 -translate-y-1/2 text-[11px] tabular-nums text-white/45"
              style={{ top: `${100 - scorePct(t)}%` }}
            >
              {t}
              {unit}
            </span>
          ))}
        </div>

        <div className="relative mt-12 grid h-56 grid-cols-3 gap-1 sm:mt-14 sm:h-75 sm:gap-2">
          {items.map((it, index) => {
            const Icon = ICONS[it.key];
            const isOff = it.key === "qelvian";
            const h = scorePct(it.score);
            return (
              <div key={it.key} className="relative">
                <div
                  className={`absolute left-1/2 -translate-x-1/2 ${grow} floating-icon`}
                  style={{ bottom: `calc(${h}% + 10px)`, transitionDelay: `${index * 120}ms` }}
                >
                  <Icon />
                </div>
                <div
                  className={`absolute inset-x-0 bottom-0 flex justify-center pt-2.5 text-sm font-semibold ${grow} animated-bar ${
                    isOff ? "text-[#0b0b0b] glowing-bar" : "text-white"
                  }`}
                  style={{
                    height: `${h}%`,
                    background: isOff
                      ? "#c6f135"
                      : "linear-gradient(180deg,#242424 0%,#0e0e0e 100%)",
                    transitionDelay: `${index * 120}ms`
                  }}
                >
                  <span
                    className={`relative z-10 transition-opacity duration-500 ${
                      "opacity-100"
                    }`}
                    style={{ transitionDelay: `${500 + index * 120}ms` }}
                  >
                    {it.score}
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Names */}
        <div />
        <div className="mt-3 grid grid-cols-3 gap-1.5 sm:gap-2">
          {items.map((it, index) => (
            <p
              key={it.key}
              className={`text-center text-[11px] leading-snug ${
                it.key === "qelvian" ? "font-semibold text-white" : "text-white/60"
              }`}
            >
              {it.name}
              {it.sub && (
                <>
                  <br />
                  {it.sub}
                </>
              )}
            </p>
          ))}
        </div>

        {/* Cost plot (bars hang from the top) */}
        <div className="relative mb-8 mt-6 h-32 sm:mb-10 sm:h-42.5">
          <span className="absolute left-0 top-1/2 -translate-y-1/2 rotate-180 text-[11px] text-white/55 [writing-mode:vertical-rl]">
            {/* Execution Time (min) */}
          </span>
          {costTicks.map((t) => (
            <span
              key={t}
              className="absolute right-2 -translate-y-1/2 text-[11px] tabular-nums text-white/45"
              style={{ top: `${costPct(t)}%` }}
            >
              {t} min
            </span>
          ))}
        </div>

        <div className="relative mb-8 mt-6 grid h-32 grid-cols-3 gap-1 sm:mb-10 sm:h-42.5 sm:gap-2">
          {items.map((it, index) => {
            const isOff = it.key === "qelvian";
            const h = costPct(it.cost);
            return (
              <div key={it.key} className="relative">
                <div
                  className={`absolute inset-x-0 top-0 ${grow} animated-bar`}
                  style={{
                    height: `${h}%`,
                    background: isOff
                      ? "linear-gradient(180deg, #ffffff 0%, #e8e8e8 50%, #ffffff 100%)"
                      : "linear-gradient(180deg,#8a5a5a 0%,#3a2626 55%,#2a1c1c 100%)",
                    opacity: isOff ? 1 : 0.85,
                    transitionDelay: `${700 + index * 120}ms`
                  }}
                />
                <span
                  className={`absolute inset-x-0 text-center text-xs font-semibold text-white ${grow} transition-opacity`}
                  style={{
                    top: `calc(${h}% + 6px)`,
                    opacity: 1,
                    transitionDelay: `${1100 + index * 120}ms`
                  }}
                >
                  {formatCost(it.cost)}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default function BenchmarkComparison() {
  return (
    <main className="overflow-hidden! bg-[#080808] px-5 py-12 text-white sm:px-8 sm:py-16 lg:px-12 xl:px-16">
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Instrument+Serif&display=swap');`}</style>

      <div className="mx-auto flex max-w-350 flex-col gap-12">
        {/* Headline */}
        <h1
          className="text-center leading-[0.95] tracking-tight text-white font-serif text-[42px] sm:text-6xl lg:text-[56px] xl:text-[62px]"
        >
          From repository to pull request. Autonomously.
        </h1>

        <p className="mx-auto max-w-2xl text-center text-sm leading-relaxed text-white/50 sm:text-base">
          Qelvian understands your codebase, plans and implements changes, runs tests, and prepares verified updates for your review.
        </p>

        {/* Charts (spans both rows on desktop so legend sits beside them) */}
        <div className="grid w-full min-w-0 grid-cols-1 gap-y-12 sm:grid-cols-2 sm:gap-x-8 lg:grid-cols-3">
          {CHARTS.map((c, index) => (
            <ChartPanel key={c.id} chart={c} ready={true} index={index} />
          ))}
        </div>

        {/* Legend */}
        <ul className="flex flex-row flex-wrap gap-3.5">
          {LEGEND.map((l) => (
            <li key={l.label} className="flex items-center gap-3 text-xs font-medium text-white/75">
              <span className={`h-4 w-4 shrink-0 rounded-lg ${l.swatch}`} />
              {l.label}
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}