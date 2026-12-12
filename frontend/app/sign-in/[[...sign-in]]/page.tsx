"use client";

import { useEffect, useId, useState, type CSSProperties } from "react";
import { SignIn } from "@clerk/nextjs";
import Image from "next/image";

const BRAND = "Qelvian AI";
const SERIF = "'Playfair Display', Georgia, serif";

/* animated ribbons */

type Point = { x: number; y: number };

function smooth(pts: Point[]): string {
  const [p0, ...rest] = pts;
  return rest
    .map((p, i) => {
      const prev = i === 0 ? p0 : rest[i - 1];
      const dx = Math.sign(p.x - prev.x) * 130;
      return i === 0
        ? `C${p0.x + dx} ${p0.y} ${p.x - dx} ${p.y} ${p.x} ${p.y}`
        : `S${p.x - dx} ${p.y} ${p.x} ${p.y}`;
    })
    .join("");
}

function ribbon(y: number, amp: number, thick: number, phase: number): string {
  const xs = [-120, 140, 400, 660, 920];
  const wave = (offset: number): Point[] =>
    xs.map((x, i) => ({
      x,
      y: y + offset + amp * Math.sin(phase + i * 1.35) * (i % 2 ? 1 : -0.8),
    }));
  const top = wave(0);
  const bottom = wave(thick).reverse();
  return `M${top[0].x} ${top[0].y}${smooth(top)}L${bottom[0].x} ${bottom[0].y}${smooth(bottom)}Z`;
}

const BANDS = [
  { y: 60, amp: 70, thick: 90, fill: 0, dur: 17, speed: 1.0 },
  { y: 150, amp: 80, thick: 70, fill: 1, dur: 13, speed: 1.4 },
  { y: 230, amp: 60, thick: 110, fill: 2, dur: 19, speed: 0.8 },
  { y: 320, amp: 90, thick: 60, fill: 3, dur: 15, speed: 1.2 },
  { y: 400, amp: 70, thick: 100, fill: 4, dur: 21, speed: 0.9 },
  { y: 470, amp: 60, thick: 80, fill: 2, dur: 16, speed: 1.3 },
];

const GRADIENTS = [
  ["#ff2bd6", "#ff3d7f", "#7b2cff"],
  ["#ff4fa3", "#c026d3", "#3b82f6"],
  ["#6d28d9", "#3b5bff", "#22b8ff"],
  ["#ff2bd6", "#8b5cf6", "#2563eb"],
  ["#4338ca", "#2f6bff", "#38bdf8"],
];

const KEY_SPLINES = "0.45 0 0.55 1;0.45 0 0.55 1;0.45 0 0.55 1";

function Ribbons({ animate = true, dim = false }: { animate?: boolean; dim?: boolean }) {
  const uid = useId().replace(/:/g, "");

  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 800 600"
      preserveAspectRatio="xMidYMid slice"
      className={`pointer-events-none absolute inset-0 h-full w-full ${dim ? "opacity-70" : ""}`}
    >
      <defs>
        {GRADIENTS.map((stops, i) => (
          <linearGradient key={i} id={`${uid}-g${i}`} x1="0" y1="0" x2="1" y2="0.4">
            {stops.map((c, j) => (
              <stop key={j} offset={j / (stops.length - 1)} stopColor={c} />
            ))}
          </linearGradient>
        ))}
        <filter id={`${uid}-blur`} x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
      </defs>

      <rect width="800" height="600" fill="#05030c" />

      <g
        filter={`url(#${uid}-blur)`}
        style={{ mixBlendMode: "screen" }}
        className="origin-center animate-[sway_22s_ease-in-out_infinite] motion-reduce:animate-none"
      >
        {BANDS.map((b, i) => {
          const phases = [0, 1.6, 3.2].map((p) => p * b.speed + i);
          const d = phases.map((p) => ribbon(b.y, b.amp, b.thick, p));
          return (
            <path key={i} d={d[0]} fill={`url(#${uid}-g${b.fill})`} opacity={0.85}>
              {animate && (
                <animate
                  attributeName="d"
                  dur={`${b.dur}s`}
                  repeatCount="indefinite"
                  calcMode="spline"
                  keyTimes="0;0.33;0.66;1"
                  keySplines={KEY_SPLINES}
                  values={`${d[0]};${d[1]};${d[2]};${d[0]}`}
                />
              )}
            </path>
          );
        })}
      </g>
    </svg>
  );
}

/* helpers */

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return reduced;
}

function Logo() {
  return (
    <a href="/" className="inline-flex items-center gap-2 text-neutral-900">
      <Image
        src="/Qelvian Logo.png"
        alt="Qelvian AI"
        width={32}
        height={32}
        priority
        className="h-8 w-8 object-contain"
      />

      <span className="text-[17px] font-semibold tracking-tight">
        Qelvian AI
      </span>
    </a>
  );
}

const rise = (delay: number): CSSProperties => ({ animationDelay: `${delay}ms` });
const riseCls = "animate-[rise_.8s_cubic-bezier(.2,.7,.2,1)_both] motion-reduce:animate-none";

/* page */

export default function SignInPage() {
  const reduced = usePrefersReducedMotion();

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-black p-3 sm:p-6">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Playfair+Display:wght@400;500&display=swap');
        @keyframes sway {
          0%, 100% { transform: translate3d(-2%, 0, 0) scale(1.04) rotate(-1deg); }
          50%      { transform: translate3d(2%, -2%, 0) scale(1.1) rotate(1.2deg); }
        }
        @keyframes rise {
          from { opacity: 0; transform: translateY(22px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes sheen {
          from { transform: translateX(-120%) skewX(-18deg); }
          to   { transform: translateX(320%) skewX(-18deg); }
        }
      `}</style>

      {/* page-wide moving ribbons */}
      <div className="absolute inset-0">
        <Ribbons animate={!reduced} dim />
      </div>

      <div
        className={`relative grid w-full max-w-6xl overflow-hidden rounded-[1.75rem] bg-white p-1.5 shadow-2xl shadow-black/60 sm:rounded-[2rem] lg:min-h-[min(46rem,calc(100vh-3rem))] lg:grid-cols-2 lg:gap-1.5 ${riseCls}`}
        style={{ fontFamily: "Inter, ui-sans-serif, system-ui, sans-serif" }}
      >
        {/* left: quote panel */}
        <section className="relative hidden overflow-hidden rounded-[1.35rem] bg-black text-white lg:flex lg:flex-col lg:justify-between lg:rounded-[1.6rem]">
          <Ribbons animate={!reduced} />
          <div className="pointer-events-none absolute inset-0 bg-linear-to-t from-black/85 via-black/20 to-transparent" />
          <div className="pointer-events-none absolute inset-y-0 left-0 w-1/4 overflow-hidden motion-reduce:hidden">
            <div className="h-full w-full animate-[sheen_9s_ease-in-out_infinite] bg-linear-to-r from-transparent via-white/10 to-transparent" />
          </div>

          <div className="relative flex items-center gap-4 px-8 pt-8 text-[11px] font-medium tracking-[0.2em]">
            <span className="whitespace-nowrap">AUTONOMOUS SOFTWARE ENGINEERING</span>
            <span className="h-px flex-1 bg-white/40" />
          </div>

          <div className="relative px-8 pb-8">
            <h2
              className={`text-[clamp(2.6rem,4.4vw,4rem)] font-normal leading-[1.02] tracking-tight ${riseCls}`}
              style={{ fontFamily: SERIF, ...rise(250) }}
            >
              From Issue
              <br />
              To Pull
              <br />
              Request
            </h2>
            <p className={`mt-5 max-w-xs text-sm leading-relaxed text-white/80 ${riseCls}`} style={rise(450)}>
              Give Qelvian a repository and an engineering task. It understands your codebase, plans and implements changes, runs tests, and prepares a pull request for your review.
            </p>
          </div>
        </section>

        {/* ---------- right: Clerk form panel ---------- */}
        <section className="relative flex flex-col items-center rounded-[1.35rem] bg-white px-4 py-8 sm:px-8 sm:py-10 lg:rounded-[1.6rem] lg:px-10">
          <Logo />

          <div
            className={`flex w-full flex-1 items-center justify-center py-8 lg:py-0 ${riseCls}`}
            style={rise(250)}
          >
            <SignIn
              routing="path"
              path="/sign-in"
              signUpUrl="/sign-up"
              fallbackRedirectUrl="/workspaces/new"
              appearance={{
                variables: {},
                elements: {
                  rootBox: { width: "100%", maxWidth: "24rem" },
                  cardBox: { width: "100%", boxShadow: "none", border: "none", background: "transparent" },
                  card: { boxShadow: "none", border: "none", background: "transparent", padding: 0, gap: "1.5rem" },
                  headerTitle: {
                    fontFamily: SERIF,
                    fontWeight: 500,
                    fontSize: "2.5rem",
                    letterSpacing: "-0.02em",
                    textAlign: "center",
                  },
                  headerSubtitle: { fontSize: "0.8rem", textAlign: "center" },
                  formFieldLabel: { fontSize: "0.75rem", fontWeight: 500 },
                  formFieldInput: {
                    height: "2.75rem",
                    border: "1px solid transparent",
                    boxShadow: "none",
                    fontSize: "0.875rem",
                  },
                  formButtonPrimary: {
                    height: "2.75rem",
                    backgroundColor: "#000",
                    boxShadow: "none",
                    fontSize: "0.875rem",
                    "&:hover, &:focus, &:active": { backgroundColor: "#262626" },
                  },
                  socialButtonsBlockButton: {
                    height: "2.75rem",
                    border: "1px solid #e5e5e5",
                    boxShadow: "none",
                    backgroundColor: "#fff",
                  },
                  socialButtonsBlockButtonText: { fontSize: "0.875rem", fontWeight: 500 },
                  footer: { background: "transparent" },
                  footerActionText: { fontSize: "0.75rem" },
                  footerActionLink: { fontSize: "0.75rem", fontWeight: 500, color: "#0a0a0a" },
                },
              }}
            />
          </div>
        </section>
      </div>
    </main>
  );
}