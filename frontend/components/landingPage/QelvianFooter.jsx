import React from "react";

const MODELS = [
  "Seedream 5.5",
  "Gemini Omni 1.2 Flash",
  "GPT-6 Astra",
  "GPT-6.1 Sol",
  "GPT-6 Sol",
  "Claude Opus 4.8",
  "Claude Fable 5",
  "DeepSeek V4 Pro",
  "GLM 5.2",
  "Grok 4.5",
  "Fusion",
  "Claude Sonnet 5",
  "Hunyuan 4",
  "Gemini 4 Carbon",
  "Gemini 4 Argon",
  "DeepSeek V4.1 Flash 1017",
  "Kimi K3.1 Pro",
];

const COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "How it works", href: "/#how-it-works" },
      { label: "Features", href: "/#features" },
      { label: "Code Review", href: "/#features" },
      { label: "Get Started", href: "/#get-started" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Blog", href: "/blogs/introducing-qelvian" },
      { label: "Documentation", href: "/docs" },
      { label: "GitHub", href: "https://github.com/" },
      { label: "Contact", href: "mailto:parthbansal2374@gmail.com" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "About Us", href: "/about" },
      { label: "Careers", href: "/careers" },
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
    ],
  },
  {
    title: "Connect with us",
    links: [
      { label: "GitHub", href: "https://github.com/" },
      { label: "LinkedIn", href: "https://linkedin.com/" },
      { label: "X (Twitter)", href: "https://x.com/" },
      { label: "Email", href: "mailto:parthbansal2374@gmail.com" },
    ],
  },
];

const linkClass = "text-[13.5px] leading-[18px] text-[#9a9a9a] transition-colors hover:text-white " + "focus-visible:text-white focus-visible:outline focus-visible:outline-1 " + "focus-visible:outline-offset-4 focus-visible:outline-white/70 rounded-sm";

const headingClass = "text-[13.5px] leading-[18px] font-medium text-white";

export default function QelvianFooter() {
  return (
    <footer className="w-full bg-[#0a0a0a] font-['Inter',ui-sans-serif,system-ui,sans-serif] text-white antialiased">
      {/* Fonts: Inter for UI text, Instrument Serif for the wordmark */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500&family=Instrument+Serif&display=swap');
      `}</style>

      <div className="mx-auto max-w-7xl px-6 pt-12 sm:px-8 lg:px-8.75">
        {/* Top: link grid */}
        <div className="grid grid-cols-2 gap-x-8 gap-y-10 md:grid-cols-4 lg:grid-cols-[244px_313px_repeat(4,minmax(0,1fr))] lg:gap-x-0 lg:px-8.75">
          {/* Brand */}
          <div className="col-span-2 md:col-span-4 lg:col-span-1 lg:pr-6">
            <a
              href="/"
              aria-label="Qelvian AI home"
              className="inline-block rounded-sm focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-white/70"
            >
              <span
                className="block leading-[0.95] tracking-[-0.02em] text-white text-[42px] font-serif sm:text-6xl lg:text-[56px] xl:text-[62px]"
              >
                Qelvian
              </span>
            </a>
            <p className="mt-6 max-w-44 text-[13.5px] leading-4.5 text-[#8c9bb0] lg:mt-5">
              Scale your team’s work without scaling headcount.
            </p>
          </div>

          {/* Models (two sub-columns) */}
          <nav
            aria-label="Models"
            className="col-span-2 md:col-span-4 lg:col-span-1"
          >
            <h2 className={headingClass}>Models</h2>
            <ul className="mt-3.75 grid max-w-[20rem] grid-cols-[156px_1fr] gap-y-4 lg:max-w-none">
              {MODELS.map((name, i) => (
                <li
                  key={name}
                  className={i % 2 === 1 ? "max-w-30" : undefined}
                >
                  <p
                    className={`${linkClass} block text-balance`}
                  >
                    {name}
                  </p>
                </li>
              ))}
            </ul>
          </nav>

          {/* Company / Resources / Legal / Connect */}
          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h2 className={headingClass}>{col.title}</h2>
              <ul className="mt-3.75 flex flex-col gap-4">
                {col.links.map((link) => (
                  <li key={link.label}>
                    <a href={link.href} className={linkClass}>
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      {/* Bottom bar */}
      <div className="mx-auto mt-14.5 max-w-7xl px-4 sm:px-6 lg:px-0">
        <div className="border-t border-[#1f1f1f]" />
      </div>
      <div className="mx-auto max-w-7xl px-6 pb-10 pt-8.5 sm:px-8 lg:px-8.75 lg:pb-7.5">
        <p className="text-[12.5px] leading-4.5 text-[#9a9a9a] lg:px-8.75">
          © 2026{" "}
          <a
            href="/"
            className="border-b border-[#9a9a9a]/40 text-[#8c9bb0] transition-colors hover:border-white hover:text-white focus-visible:outline focus-visible:outline-offset-4 focus-visible:outline-white/70"
          >
            Qelvian AI
          </a>{" "}
          All rights reserved.
        </p>
      </div>
    </footer>
  );
}