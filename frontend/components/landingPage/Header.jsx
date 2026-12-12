"use client";

import Image from "next/image";
import { useState } from "react";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from "framer-motion";
import {
  Show,
  UserButton,
} from "@clerk/nextjs";

const PIVOT = "50% 24px";

const SPARKS = [
  { left: "16%", size: 3, delay: 0, dur: 3.6 },
  { left: "42%", size: 2, delay: 1.2, dur: 4.4 },
  { left: "68%", size: 3, delay: 2.1, dur: 3.9 },
  { left: "86%", size: 2, delay: 0.7, dur: 4.8 },
];

function LogoPendant() {
  const reduce = useReducedMotion();

  // Scroll speed makes the tab swing like a pendulum
  const { scrollY } = useScroll();
  const velocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(velocity, {
    stiffness: 90,
    damping: 14,
    mass: 0.7,
  });
  const scrollSwing = useTransform(smoothVelocity, [-2500, 0, 2500], [-8, 0, 8]);

  return (
    <a
      href="/"
      aria-label="Qelvian AI home"
      className="group relative -mt-px flex shrink-0 self-start"
      style={{ clipPath: "inset(0px -28px -64px -28px)" }}
    >
      {/* 1. Entry: drops out of the header and swings to rest */}
      <motion.div
        className="-mt-6"
        style={{ transformOrigin: PIVOT }}
        initial={reduce ? false : { y: -130, rotate: -9 }}
        animate={{ y: 0, rotate: 0 }}
        transition={{
          y: { type: "spring", stiffness: 110, damping: 11, mass: 1, delay: 0.15 },
          rotate: { type: "spring", stiffness: 38, damping: 4.5, mass: 1, delay: 0.15 },
        }}
        whileHover={{ y: 6 }}
        whileTap={{ scale: 0.95 }}
      >
        {/* 2. Scroll-velocity swing */}
        <motion.div style={{ transformOrigin: PIVOT, rotate: reduce ? 0 : scrollSwing }}>
          {/* 3. Idle sway */}
          <motion.div
            style={{ transformOrigin: PIVOT }}
            animate={reduce ? undefined : { rotate: [-1.6, 1.6], y: [0, 1.5] }}
            transition={{ duration: 3.4, repeat: Infinity, repeatType: "reverse", ease: "easeInOut" }}
          >
            <div className="relative flex flex-col items-center rounded-b-[22px] px-3.5 pb-3 pt-9 sm:px-5">
              {/* Pulsing glow under the tab */}
              <motion.span
                aria-hidden
                className="pointer-events-none absolute -bottom-3 left-1/2 h-6 w-3/4 rounded-full bg-orange-500/40 blur-xl"
                style={{ x: "-50%" }}
                animate={reduce ? undefined : { opacity: [0.35, 0.8, 0.35], scaleX: [0.85, 1.15, 0.85] }}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              />

              {/* Light beams running around the border */}
              <span aria-hidden className="absolute inset-0 overflow-hidden rounded-b-[22px] bg-white/10">
                <motion.span
                  className="absolute left-1/2 top-1/2 h-80 w-[320px]"
                  style={{
                    x: "-50%",
                    y: "-50%",
                    background:
                      "conic-gradient(from 0deg, transparent 0deg, #fb923c 40deg, #f472b6 75deg, transparent 110deg, transparent 180deg, #a855f7 220deg, #fbbf24 255deg, transparent 290deg, transparent 360deg)",
                  }}
                  animate={reduce ? undefined : { rotate: 360 }}
                  transition={{ duration: 4.5, repeat: Infinity, ease: "linear" }}
                />
              </span>

              {/* Dark surface (keeps the dark theme) */}
              <span
                aria-hidden
                className="absolute inset-[1.5px] overflow-hidden rounded-b-[20.5px] bg-linear-to-b from-[#211628] via-[#120f18] to-[#09090b]"
              >
                {/* Rising sparks */}
                {!reduce &&
                  SPARKS.map((s) => (
                    <motion.span
                      key={s.left}
                      className="absolute bottom-0 rounded-full bg-orange-200/80"
                      style={{ left: s.left, width: s.size, height: s.size }}
                      animate={{ y: [0, -72], x: [0, 5, -5, 0], opacity: [0, 0.9, 0] }}
                      transition={{ duration: s.dur, delay: s.delay, repeat: Infinity, ease: "easeOut" }}
                    />
                  ))}

                {/* Glass glint sweep */}
                {!reduce && (
                  <motion.span
                    className="absolute inset-y-0 left-0 w-1/3 bg-linear-to-r from-transparent via-white/15 to-transparent"
                    style={{ skewX: -12 }}
                    initial={{ x: "-150%" }}
                    animate={{ x: "450%" }}
                    transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 4.5, ease: "easeInOut" }}
                  />
                )}
              </span>

              {/* Logo + name */}
              <div className="relative z-10 flex flex-col items-center gap-1">
                <div className="relative h-8 w-8 transition-transform duration-300 group-hover:scale-[1.18] sm:h-10 sm:w-10">
                  <motion.span
                    aria-hidden
                    className="absolute inset-0 rounded-full bg-orange-400/40 blur-lg"
                    animate={reduce ? undefined : { scale: [0.8, 1.35, 0.8], opacity: [0.25, 0.7, 0.25] }}
                    transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
                  />
                  <motion.div
                    className="relative h-full w-full"
                    animate={reduce ? undefined : { y: [0, -2.5, 0], rotate: 360 }}
                    transition={{
                      y: { duration: 3, repeat: Infinity, ease: "easeInOut" },
                      rotate: { duration: 16, repeat: Infinity, ease: "linear" },
                    }}
                  >
                    <Image
                      src="/Qelvian Logo.png"
                      alt=""
                      width={40}
                      height={40}
                      priority
                      className="h-full w-full object-contain"
                    />
                  </motion.div>
                </div>

                <span className="whitespace-nowrap text-[15px] font-bold tracking-[-0.6px] sm:text-lg sm:tracking-[-0.9px]">
                  <motion.span
                    className="bg-clip-text text-transparent"
                    style={{
                      backgroundImage:
                        "linear-gradient(110deg,#fff 0%,#fff 38%,#fdba74 50%,#fff 62%,#fff 100%)",
                      backgroundSize: "250% 100%",
                      backgroundPosition: "100% 0%",
                    }}
                    animate={reduce ? undefined : { backgroundPosition: ["100% 0%", "0% 0%"] }}
                    transition={{ duration: 2.8, repeat: Infinity, repeatDelay: 2.2, ease: "linear" }}
                  >
                    Qelvian
                  </motion.span>
                  <span className="ml-1 font-medium text-orange-200">AI</span>
                </span>
              </div>
            </div>
          </motion.div>
        </motion.div>
      </motion.div>
    </a>
  );
}

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);

  const navLinks = [
    { name: "Product", href: "#product", dropdown: true },
    { name: "Models", href: "#models", dropdown: true },
    { name: "Pricing", href: "#pricing" },
    { name: "FAQs", href: "#faqs" },
    { name: "Blog", href: "#blog" },
    { name: "Careers", href: "#careers" },
    { name: "Contact", href: "#contact" },
  ];

  return (
    <header className="fixed top-4 left-4 right-4 z-50 mx-auto max-w-7xl">
      <div className="rounded-full border border-white/15 bg-white/8 shadow-lg shadow-black/5 backdrop-blur-xl">

        <div className="mx-auto flex h-15 items-center justify-between px-8 md:px-10">

          {/* Logo: hanging animated tab */}
          <LogoPendant />

          {/* Desktop Navigation */}
          <nav className="hidden lg:flex items-center gap-8">
            {navLinks.map((link, index) => (
              <a
                key={link.name}
                href={link.href}
                className={`flex items-center gap-1 text-[13px] font-semibold transition hover:text-white ${
                  index === 0 ? "text-white" : "text-white/55"
                }`}
              >
                {link.name}

                {link.dropdown && (
                  <svg viewBox="0 0 20 20" className="h-3 w-3" fill="none">
                    <path
                      d="M5 7L10 12L15 7"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                )}
              </a>
            ))}

            {/* Language */}
            <button
              aria-label="Change language"
              className="text-white/80"
            >
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
              >
                <path d="M4 5h12M10 3v2m3 0c0 5-3 8-8 10" />
                <path d="M6 9c2 3 5 5 8 6M15 21l4-10 4 10m-6-3h5" />
              </svg>
            </button>

            {/* Sign in */}
            <>
              <Show when={"signed-out"}>
                <a
                  href="/sign-in"
                  className="rounded-full bg-white/10 px-5 py-2 text-[13px] font-semibold text-white transition hover:bg-white/20"
                >
                  Sign in
                </a>
              </Show>

              <Show when={'signed-in'}>
                <a
                  href="/dashboard"
                  className="rounded-full bg-white/10 px-5 py-2 text-[13px] font-semibold text-white transition hover:bg-white/20"
                >
                  Open workspace
                </a>

                <UserButton />
              </Show>
            </>
          </nav>

          {/* Mobile Menu Toggle */}
          <button
            onClick={() => setMenuOpen(!menuOpen)}
            className="lg:hidden flex h-10 w-10 items-center justify-center rounded-full border border-white/20 text-white"
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
          >
            {menuOpen ? (
              <span className="text-2xl">×</span>
            ) : (
              <span className="text-2xl">☰</span>
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation */}
      {menuOpen && (
        <nav className="relative z-10 mt-7 rounded-2xl border border-white/15 bg-[#51200f]/70 px-6 py-6 shadow-lg backdrop-blur-xl sm:mt-9 lg:hidden">
          <div className="flex flex-col gap-5">
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="flex justify-between text-sm font-medium text-white/85 transition hover:text-white"
              >
                {link.name}
                {link.dropdown && <span>⌄</span>}
              </a>
            ))}

            <>
              <Show when={'signed-out'}>
                <a
                  href="/sign-in"
                  onClick={() => setMenuOpen(false)}
                  className="mt-2 w-fit rounded-full bg-white/10 px-5 py-2 text-[13px] font-semibold text-white transition hover:bg-white/20"
                >
                  Sign in
                </a>
              </Show>

              <Show when={'signed-in'}>
                <a
                  href="/dashboard"
                  onClick={() => setMenuOpen(false)}
                  className="mt-2 w-fit rounded-full bg-white/10 px-6 py-2.5 text-sm font-semibold text-white"
                >
                  Open workspace
                </a>

                <UserButton />
              </Show>
            </>
          </div>
        </nav>
      )}
    </header>
  );
}