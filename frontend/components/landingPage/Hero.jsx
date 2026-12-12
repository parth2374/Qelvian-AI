"use client";

import { useRef } from "react";
import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";

const EASE = [0.22, 1, 0.36, 1];
const POP = { type: "spring", stiffness: 240, damping: 17, mass: 0.8 };

const WORDS = ["Scale", "your", "team’s", "work", "without", "scaling", "headcount"];
const ACCENT_FROM = 4; // "without scaling headcount" gets the shimmer

const headlineVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.085, delayChildren: 0.25 } },
};

const wordVariants = {
  hidden: { y: "115%", rotate: 5, opacity: 0, filter: "blur(14px)" },
  show: {
    y: "0%",
    rotate: 0,
    opacity: 1,
    filter: "blur(0px)",
    transition: { duration: 1.1, ease: EASE },
  },
};

const buttonsVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.14, delayChildren: 1.15 } },
};

const buttonVariants = {
  hidden: { opacity: 0, y: 36, scale: 0.8 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { ...POP, opacity: { duration: 0.5 } },
  },
};

/* Magnetic wrapper: the button leans toward the cursor */

function Magnetic({ children, strength = 0.35 }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 220, damping: 16, mass: 0.4 });
  const sy = useSpring(y, { stiffness: 220, damping: 16, mass: 0.4 });

  function onMove(e) {
    if (reduce || e.pointerType !== "mouse" || !ref.current) return;
    const r = ref.current.getBoundingClientRect();
    x.set((e.clientX - (r.left + r.width / 2)) * strength);
    y.set((e.clientY - (r.top + r.height / 2)) * strength);
  }
  function reset() {
    x.set(0);
    y.set(0);
  }

  return (
    <motion.div
      ref={ref}
      style={{ x: sx, y: sy }}
      onPointerMove={onMove}
      onPointerLeave={reset}
      className="-m-3 p-3"
    >
      {children}
    </motion.div>
  );
}

/* Buttons */

function ArrowSwap() {
  // On hover the arrow exits right while a fresh one slides in from the left
  const base = "absolute inset-0 h-4 w-4 transition-transform duration-500 ease-[cubic-bezier(.22,1,.36,1)]";
  const icon = (
    <path d="M5 12h14m-6-6 6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
  );
  return (
    <span className="relative block h-4 w-4 overflow-hidden" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
        className={`${base} group-hover:translate-x-full`}>{icon}</svg>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
        className={`${base} -translate-x-full group-hover:translate-x-0`}>{icon}</svg>
    </span>
  );
}

function PrimaryButton() {
  const mx = useMotionValue(60);
  const my = useMotionValue(20);
  const spot = useMotionTemplate`radial-gradient(110px circle at ${mx}px ${my}px, rgba(255,140,80,0.4), transparent 70%)`;

  function onMove(e) {
    const r = e.currentTarget.getBoundingClientRect();
    mx.set(e.clientX - r.left);
    my.set(e.clientY - r.top);
  }

  return (
    <motion.a
      href="#signup"
      onPointerMove={onMove}
      whileHover={{ scale: 1.05 }}
      whileTap={{ scale: 0.94 }}
      transition={POP}
      className="group relative isolate flex items-center gap-2 overflow-hidden rounded-full bg-white px-7 py-3 text-sm font-semibold text-[#171717]"
    >
      {/* warm light that follows the cursor inside the button */}
      <motion.span
        aria-hidden="true"
        style={{ background: spot }}
        className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
      />
      {/* periodic light sweep */}
      <motion.span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 w-1/4 bg-linear-to-r from-transparent via-orange-300/60 to-transparent"
        initial={{ x: "-150%", skewX: -20 }}
        animate={{ x: "450%" }}
        transition={{ duration: 1.3, ease: "easeInOut", repeat: Infinity, repeatDelay: 4.5, delay: 2.8 }}
      />
      <span className="relative">Start for free</span>
      <span className="relative"><ArrowSwap /></span>
    </motion.a>
  );
}

function SecondaryButton() {
  return (
    <motion.a
      href="#contact"
      whileHover={{ scale: 1.05, backgroundColor: "rgba(255,255,255,0.26)" }}
      whileTap={{ scale: 0.94 }}
      transition={POP}
      className="block rounded-full bg-white/15 px-7 py-3 text-sm font-semibold text-white backdrop-blur-sm"
    >
      Talk to CEO
    </motion.a>
  );
}

/* Hero */

export default function Hero() {
  const reduce = useReducedMotion();
  const mainRef = useRef(null);
  const initial = reduce ? false : "hidden";

  /* Pointer position inside the hero, 0..1 (smoothed) */
  const nx = useMotionValue(0.5);
  const ny = useMotionValue(0.5);
  const glow = useMotionValue(0);
  const sx = useSpring(nx, { stiffness: 60, damping: 20, mass: 0.6 });
  const sy = useSpring(ny, { stiffness: 60, damping: 20, mass: 0.6 });
  const sglow = useSpring(glow, { stiffness: 80, damping: 20 });

  /* Scroll progress while the hero leaves the screen */
  const { scrollYProgress } = useScroll({
    target: mainRef,
    offset: ["start start", "end start"],
  });

  // Mouse parallax (video drifts opposite to the cursor, text drifts with it)
  const videoMouseX = useTransform(sx, [0, 1], [26, -26]);
  const videoMouseY = useTransform(sy, [0, 1], [16, -16]);
  const textMouseX = useTransform(sx, [0, 1], [-10, 10]);
  const textMouseY = useTransform(sy, [0, 1], [-6, 6]);

  // Scroll parallax (video slower + zooms, text lifts and fades)
  const videoScrollY = useTransform(scrollYProgress, [0, 1], ["0%", "14%"]);
  const videoScale = useTransform(scrollYProgress, [0, 1], [1.1, 1.3]);
  const textScrollY = useTransform(scrollYProgress, [0, 1], [0, -90]);
  const textOpacity = useTransform(scrollYProgress, [0, 0.55], [1, 0]);
  const cueOpacity = useTransform(scrollYProgress, [0, 0.12], [1, 0]);

  // Cursor spotlight
  const xPct = useTransform(sx, [0, 1], ["0%", "100%"]);
  const yPct = useTransform(sy, [0, 1], ["0%", "100%"]);
  // const spotlight = useMotionTemplate`radial-gradient(520px circle at ${xPct} ${yPct}, rgba(255,150,90,0.28), transparent 65%)`;

  function onPointerMove(e) {
    if (reduce || e.pointerType !== "mouse" || !mainRef.current) return;
    const r = mainRef.current.getBoundingClientRect();
    nx.set((e.clientX - r.left) / r.width);
    ny.set((e.clientY - r.top) / r.height);
    glow.set(1);
  }
  function onPointerLeave() {
    nx.set(0.5);
    ny.set(0.5);
    glow.set(0);
  }

  return (
    <main
      ref={mainRef}
      onPointerMove={onPointerMove}
      onPointerLeave={onPointerLeave}
      className="relative min-h-screen overflow-hidden bg-black text-white"
    >
      <style>{`
        @keyframes hero-shimmer {
          from { background-position: 0% 0; }
          to   { background-position: 200% 0; }
        }
        .hero-accent {
          background: linear-gradient(100deg, #fdba74 0%, #ffffff 50%, #fdba74 100%);
          background-size: 200% 100%;
          -webkit-background-clip: text;
          background-clip: text;
          color: transparent;
          animation: hero-shimmer 5s linear infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .hero-accent { animation: none; }
        }
      `}</style>

      {/* Background video: scroll layer > mouse layer */}
      <motion.div
        className="absolute inset-0 z-0"
        style={reduce ? undefined : { y: videoScrollY, scale: videoScale }}
      >
        <motion.div
          className="absolute inset-0"
          style={reduce ? undefined : { x: videoMouseX, y: videoMouseY }}
        >
          <video
            autoPlay
            muted
            loop
            playsInline
            preload="auto"
            className="absolute inset-0 h-full w-full object-cover"
          >
            <source src="/video.mp4" type="video/mp4" />
          </video>
        </motion.div>
      </motion.div>

      {/* Cursor-following spotlight */}
      {!reduce && (
        <motion.div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-1 mix-blend-screen"
          style={{ opacity: sglow }}
        />
      )}

      {/* Hero Content */}
      <section
        id="product"
        className="relative z-10 flex min-h-svh w-full items-end justify-center px-5 pt-24 pb-16 text-center sm:px-6 sm:pb-20 md:pb-24 lg:px-10 lg:pb-28"
      >
        <motion.div
          className="mx-auto w-full max-w-275"
          style={reduce ? undefined : { y: textScrollY, opacity: textOpacity }}
        >
          <motion.div
            className="flex flex-col items-center"
            style={reduce ? undefined : { x: textMouseX, y: textMouseY }}
          >
            {/* Headline: per-word masked reveal */}
            <motion.h1
              aria-label={WORDS.join(" ")}
              variants={headlineVariants}
              initial={initial}
              animate="show"
              className="font-serif text-[36px] font-normal leading-[1.12] tracking-tighter sm:text-[26px] md:text-[38px] lg:text-[50px]"
            >
              {WORDS.map((word, i) => (
                <span key={i} aria-hidden="true">
                  <span className="mx-[-0.05em] mb-[-0.15em] inline-block overflow-hidden px-[0.05em] pb-[0.15em] align-bottom">
                    <motion.span
                      variants={wordVariants}
                      style={{ transformOrigin: "0% 100%" }}
                      className={`inline-block ${i >= ACCENT_FROM ? "hero-accent italic" : ""}`}
                    >
                      {word}
                    </motion.span>
                  </span>{" "}
                </span>
              ))}
            </motion.h1>

            {/* Subtext */}
            <motion.p
              initial={reduce ? false : { opacity: 0, y: 24, filter: "blur(10px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              transition={{ duration: 1, ease: EASE, delay: 0.95 }}
              className="mt-1 max-w-117.5 text-[14px] leading-normal text-white/75 sm:text-[15px] md:text-[16px]"
            >
              Qelvian AI turns software tasks into tested, review-ready code using autonomous AI agents.
            </motion.p>

            {/* Buttons */}
            <motion.div
              variants={buttonsVariants}
              initial={initial}
              animate="show"
              className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-4"
            >
              <motion.div variants={buttonVariants}>
                <Magnetic><SecondaryButton /></Magnetic>
              </motion.div>

              <motion.div variants={buttonVariants}>
                <Magnetic><PrimaryButton /></Magnetic>
              </motion.div>
            </motion.div>
          </motion.div>
        </motion.div>

        {/* Scroll cue */}
        <motion.div
          aria-hidden="true"
          className="absolute bottom-5 left-1/2 hidden -translate-x-1/2 md:block"
          style={reduce ? undefined : { opacity: cueOpacity }}
        >
          <motion.div
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 2.4, duration: 0.8 }}
            className="relative h-10 w-px overflow-hidden bg-white/20"
          >
            <motion.span
              className="absolute left-0 top-0 h-1/2 w-full bg-white"
              animate={reduce ? undefined : { y: ["-100%", "200%"] }}
              transition={{ duration: 1.8, ease: "easeInOut", repeat: Infinity }}
            />
          </motion.div>
        </motion.div>
      </section>
    </main>
  );
}