import Link from "next/link";
import React from "react";

const post = {
  title: "Introducing Qelvian AI",
  authors: "Qelvian AI Team",
  date: "Jul 23, 2026",
  description: "Meet Qelvian AI - an autonomous software engineer that understands your codebase, plans and implements changes, runs tests, and prepares pull requests with human oversight.",
  tags: ["Product", "AI Engineering", "Autonomous Agents"],
};

const section = {
  title: "Blog",
  description: "Explore the future of autonomous software engineering, from AI-powered code analysis and implementation to intelligent testing and human-reviewed pull requests.",
};

const fonts = {
  serif: { fontFamily: "'Instrument Serif', 'Times New Roman', serif" },
  sans: { fontFamily: "'Inter', system-ui, sans-serif" },
  mono: { fontFamily: "'JetBrains Mono', ui-monospace, monospace" },
};

function BeamArt() {
  return (
    <svg
      viewBox="0 0 320 420"
      preserveAspectRatio="xMidYMid slice"
      className="h-full w-full"
      role="img"
      aria-label="A small figure standing beneath a tall beam of light"
    >
      <defs>
        <linearGradient id="beamX" x1="0" x2="1" y1="0" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="1" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id="beamFade" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="1" />
          <stop offset="0.7" stopColor="#fff" stopOpacity="0.75" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.2" />
        </linearGradient>
        <mask id="beamMask">
          <rect width="320" height="420" fill="url(#beamFade)" />
        </mask>
        <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#fff" stopOpacity="0.85" />
          <stop offset="0.55" stopColor="#fff" stopOpacity="0.28" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="vignette" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.5" />
          <stop offset="0.45" stopColor="#000" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.75" />
        </linearGradient>
        <filter id="blurBeam" x="-50%" y="-10%" width="200%" height="120%">
          <feGaussianBlur stdDeviation="5" />
        </filter>
        <filter id="grain" x="0" y="0" width="100%" height="100%">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.95"
            numOctaves="2"
            seed="7"
          />
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.9 0 0 0 -0.55"
          />
        </filter>
      </defs>

      <rect width="320" height="420" fill="#0a0a0b" />

      {/* beam */}
      <g mask="url(#beamMask)" filter="url(#blurBeam)">
        <rect x="136" y="-10" width="48" height="340" fill="url(#beamX)" />
      </g>
      <rect x="150" y="0" width="20" height="300" fill="url(#beamX)" opacity="0.9" mask="url(#beamMask)" />

      {/* ground glow */}
      <ellipse cx="160" cy="290" rx="230" ry="130" fill="url(#glow)" />

      {/* distant ridge */}
      <path
        d="M0 330 Q60 300 120 318 T240 312 T320 326 V420 H0 Z"
        fill="#0c0c0d"
        opacity="0.65"
      />
      <path
        d="M0 370 Q80 345 160 362 T320 356 V420 H0 Z"
        fill="#09090a"
        opacity="0.85"
      />

      {/* stars / dust */}
      <g fill="#fff" opacity="0.55">
        <circle cx="38" cy="52" r="0.9" />
        <circle cx="84" cy="30" r="0.7" />
        <circle cx="236" cy="48" r="0.9" />
        <circle cx="282" cy="86" r="0.8" />
        <circle cx="60" cy="130" r="0.7" />
        <circle cx="262" cy="150" r="0.7" />
        <circle cx="106" cy="196" r="0.8" />
        <circle cx="218" cy="214" r="0.7" />
      </g>

      <rect width="320" height="420" fill="url(#vignette)" />

      {/* grain over everything */}
      <rect width="320" height="420" filter="url(#grain)" />

      {/* figure */}
      <g fill="#050506">
        <circle cx="160" cy="372" r="2.4" />
        <rect x="158" y="374" width="4" height="13" rx="1.5" />
      </g>
    </svg>
  );
}

export default function BlogFeature() {
  return (
    <>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Instrument+Serif&family=JetBrains+Mono:wght@400&display=swap');`}</style>

      <section className="flex w-full items-center bg-neutral-950 px-5 py-14 sm:px-10 lg:px-16 xl:px-24">
        <div className="mx-auto flex w-full max-w-310 flex-col gap-10 lg:flex-row lg:items-center lg:gap-16 xl:gap-28">
          {/* Section heading */}
          <header className="lg:w-[30%] lg:shrink-0 md:text-center lg:text-left">
            <h1
              className="text-[42px] sm:text-6xl lg:text-[56px] xl:text-[62px] leading-none tracking-tight text-white font-serif"
            >
              {section.title}
            </h1>
            <p
              style={fonts.sans}
              className="mt-6 mx-auto lg:mx-0 text-[15px] leading-relaxed text-zinc-400 sm:max-w-sm lg:mt-9 lg:max-w-[20rem]"
            >
              {section.description}
            </p>
          </header>

          {/* Featured post card */}
          <Link href="/blogs/introducing-qelvian" className="block w-full lg:flex-1">
            <article className="group flex hover:cursor-pointer w-full flex-col gap-6 rounded-[28px] bg-zinc-800/80 hover:bg-zinc-800 duration-700 p-4 sm:p-6 md:flex-row md:gap-8 md:rounded-[40px] md:p-8 lg:gap-10 lg:p-8">
                {/* Artwork: on top for small screens, on the right from md up */}
                <div className="order-first aspect-4/3 w-full overflow-hidden rounded-2xl bg-black sm:aspect-video md:order-last md:aspect-auto md:w-[44%] md:shrink-0 md:self-stretch md:min-h-105">
                <div className="h-full w-full transition-transform duration-700 ease-out group-hover:scale-125">
                    <BeamArt />
                </div>
                </div>

                {/* Text */}
                <div className="flex flex-1 flex-col md:py-1">
                <h2
                    className="max-w-[10ch] text-[2.75rem] leading-[0.95] tracking-tight text-zinc-300 sm:text-5xl md:mt-12 md:text-[3.25rem] font-serif"
                >
                    {post.title}
                </h2>

                <p
                    style={fonts.sans}
                    className="mt-6 flex flex-wrap items-baseline gap-x-5 gap-y-1 text-sm md:mt-8"
                >
                    <span className="font-semibold text-white">
                    By {post.authors}
                    </span>
                    <time className="text-zinc-400">{post.date}</time>
                </p>

                <p
                    style={fonts.sans}
                    className="mt-7 max-w-76 text-[15px] leading-relaxed text-zinc-500 md:mt-9"
                >
                    {post.description}
                </p>

                <ul className="mt-8 flex flex-wrap gap-2 md:mt-auto md:pt-10">
                    {post.tags.map((tag) => (
                    <li
                        key={tag}
                        style={fonts.mono}
                        className="rounded-full border border-zinc-600/60 px-3.5 py-1.5 text-xs text-zinc-400"
                    >
                        {tag}
                    </li>
                    ))}
                </ul>
                </div>
            </article>
          </Link>
        </div>
      </section>
    </>
  );
}