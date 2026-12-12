"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import {
  ArrowUp,
  Code2,
  FlaskConical,
  Mic,
  Plus,
  ScanEye,
  ScanSearch,
} from "lucide-react";

/* Same four agents + colours used in the dashboard (agent-theme.ts) */
const AGENTS = [
  {
    key: "researcher",
    icon: ScanSearch,
    bg: "bg-blue-600",
    status: "Researcher is mapping your repository",
  },
  {
    key: "developer",
    icon: Code2,
    bg: "bg-violet-600",
    status: "Developer is implementing the change",
  },
  {
    key: "tester",
    icon: FlaskConical,
    bg: "bg-emerald-600",
    status: "Tester is running your test suite",
  },
  {
    key: "reviewer",
    icon: ScanEye,
    bg: "bg-orange-500",
    status: "Reviewer is checking the diff",
  },
];

const IDLE_STATUS = "Qelvian agents are ready when you are";
const STEP_MS = 3200;
const AVATAR_PITCH = 20; // 28px avatar - 8px overlap

const PLACEHOLDERS = [
  "Fix the login bug in my repo and open a PR…",
  "Add unit tests for the payments module…",
  "Review my latest pull request…",
  "Refactor the API to use async handlers…",
];

const QUICK_PROMPTS = [
  "Fix a bug in my GitHub repository",
  "Add unit tests for an existing module",
  "Review my latest pull request",
  "Refactor a service and keep all tests passing",
];

const statusFor = (step) => (step > 0 ? AGENTS[step - 1].status : IDLE_STATUS);

export default function FloatingChatBar() {
  const router = useRouter();
  const { isSignedIn } = useAuth();

  const [value, setValue] = useState("");
  const [step, setStep] = useState(0); // 0 = idle, 1..4 = agent index + 1
  const [prevStep, setPrevStep] = useState(null); // text that is rolling out
  const [placeholderIndex, setPlaceholderIndex] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [canListen, setCanListen] = useState(false);
  const [listening, setListening] = useState(false);
  const [sending, setSending] = useState(false);
  const [visible, setVisible] = useState(false);

  const inputRef = useRef(null);
  const menuRef = useRef(null);
  const recognitionRef = useRef(null);
  const stepRef = useRef(0);
  const sendTimerRef = useRef(null);

  /* Show the bar only after the hero section has scrolled past.
     Scrolling back up into the hero hides it again. */
  useEffect(() => {
    let ticking = false;

    const update = () => {
      ticking = false;
      const hero = document.getElementById("product");
      // Bottom edge of the hero relative to the viewport top
      const heroBottom = hero
        ? hero.getBoundingClientRect().bottom
        : window.innerHeight; // fallback: treat hero as one screen tall
      const pastHero = heroBottom <= 0;
      setVisible(pastHero);
      if (!pastHero) setMenuOpen(false); // don't leave the "+" menu open while hidden
    };

    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };

    update(); // run once on mount, in case the page loads already scrolled
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  /* Cycle the status line + agent ring: idle -> researcher -> ... */
  useEffect(() => {
    const id = setInterval(() => {
      const old = stepRef.current;
      const next = (old + 1) % (AGENTS.length + 1);
      stepRef.current = next;
      setPrevStep(old);
      setStep(next);
    }, STEP_MS);
    return () => clearInterval(id);
  }, []);

  /* Cycle the placeholder example */
  useEffect(() => {
    const id = setInterval(() => {
      setPlaceholderIndex((i) => (i + 1) % PLACEHOLDERS.length);
    }, 4000);
    return () => clearInterval(id);
  }, []);

  /* Voice input only where the browser supports it */
  useEffect(() => {
    setCanListen(
      Boolean(window.SpeechRecognition || window.webkitSpeechRecognition)
    );
    return () => {
      recognitionRef.current?.stop();
      clearTimeout(sendTimerRef.current);
    };
  }, []);

  /* Close the "+" menu on outside click / Escape */
  useEffect(() => {
    if (!menuOpen) return;

    const onPointerDown = (e) => {
      if (!menuRef.current?.contains(e.target)) setMenuOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setMenuOpen(false);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen]);

  function toggleMic() {
    if (listening) {
      recognitionRef.current?.stop();
      return;
    }

    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    const recognition = new SpeechRecognition();
    recognition.lang = "en-US";
    recognition.interimResults = false;
    recognition.continuous = false;

    recognition.onresult = (event) => {
      const transcript = Array.from(event.results)
        .map((result) => result[0].transcript)
        .join(" ")
        .trim();
      if (transcript) {
        setValue((current) => (current ? `${current} ${transcript}` : transcript));
      }
    };
    recognition.onend = () => setListening(false);
    recognition.onerror = () => setListening(false);

    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  }

  function pickPrompt(prompt) {
    setValue(prompt);
    setMenuOpen(false);
    inputRef.current?.focus();
  }

  function handleSubmit(e) {
    e.preventDefault();
    const task = value.trim();
    if (!task || sending) return;

    // Keep the text so it isn't lost across the sign-in redirect
    try {
      sessionStorage.setItem("qelvian:pendingTask", task);
    } catch {}

    // Let the arrow fly out before navigating
    setSending(true);
    sendTimerRef.current = setTimeout(() => {
      router.push(isSignedIn ? "/dashboard/board" : "/sign-in");
    }, 550);
  }

  const working = step > 0;

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4 sm:pb-[max(1rem,env(safe-area-inset-bottom))]">
      <style>{`
        @keyframes qb-enter {
          from { opacity: 0; transform: translateY(140%) scale(.94); }
          to   { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes qb-bob {
          0%, 100% { transform: translateY(0); }
          50%      { transform: translateY(-3px); }
        }
        @keyframes qb-roll-in {
          from { opacity: 0; transform: translateY(110%); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes qb-roll-out {
          from { opacity: 1; transform: translateY(0); }
          to   { opacity: 0; transform: translateY(-110%); }
        }
        @keyframes qb-progress {
          from { transform: scaleX(0); }
          to   { transform: scaleX(1); }
        }
        @keyframes qb-dot {
          0%, 60%, 100% { transform: translateY(0); opacity: .5; }
          30%           { transform: translateY(-4px); opacity: 1; }
        }
        @keyframes qb-eq {
          0%, 100% { transform: scaleY(.25); }
          50%      { transform: scaleY(1); }
        }
        @keyframes qb-ph {
          from { opacity: 0; transform: translateY(12px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes qb-item {
          from { opacity: 0; transform: translateY(10px); }
          to   { opacity: 1; transform: translateY(0); }
        }
        @keyframes qb-fly {
          0%   { transform: translateY(0); opacity: 1; }
          45%  { transform: translateY(-150%); opacity: 0; }
          46%  { transform: translateY(150%); opacity: 0; }
          100% { transform: translateY(0); opacity: 1; }
        }

        .qb-enter    { animation: qb-enter .8s cubic-bezier(.2,.9,.25,1.15) .5s both; }
        .qb-bob      { animation: qb-bob 2.4s ease-in-out infinite; }
        .qb-roll-in  { animation: qb-roll-in .5s cubic-bezier(.2,.8,.2,1) both; }
        .qb-roll-out { animation: qb-roll-out .5s cubic-bezier(.4,0,.8,.4) both; }
        .qb-progress { animation: qb-progress ${STEP_MS}ms linear both; transform-origin: left; }
        .qb-dot      { animation: qb-dot 1s ease-in-out infinite; }
        .qb-eq       { animation: qb-eq .9s ease-in-out infinite; transform-origin: bottom; }
        .qb-ph       { animation: qb-ph .5s cubic-bezier(.2,.8,.2,1) both; }
        .qb-item     { animation: qb-item .35s cubic-bezier(.2,.8,.2,1) both; }
        .qb-fly      { animation: qb-fly .55s ease-in-out both; }
        .qb-glass {
          background: rgba(255, 255, 255, 0.08);
          border: 1px solid rgba(255, 255, 255, 0.15);
          -webkit-backdrop-filter: blur(24px) saturate(1.3);
          backdrop-filter: blur(24px) saturate(1.3);
          box-shadow: 0 8px 32px rgba(0, 0, 0, 0.2),
                      inset 0 1px 1px rgba(255, 255, 255, 0.12);
        }
        .qb-glass:focus-within {
          border-color: rgba(255, 255, 255, 0.35);
        }

        /* ---- Show / hide on scroll ---- */
        .qb-wrap {
          visibility: hidden;
          pointer-events: auto;
          /* wait for the exit animation to finish, then hide (keeps it out of tab order) */
          transition: visibility 0s linear .55s;
        }
        .qb-wrap[data-visible="true"] {
          visibility: visible;
          transition-delay: 0s;
        }

        .qb-reveal-pill,
        .qb-reveal-form {
          opacity: 0;
          transform-origin: 50% 100%;
          /* EXIT: quick and clean */
          transition:
            transform .4s cubic-bezier(.5, 0, .75, 0),
            opacity   .3s ease-in;
        }
        .qb-reveal-pill { transform: translateY(40px) scale(.9);  transition-delay: 0s,   0s;   }
        .qb-reveal-form { transform: translateY(90px) scale(.94); transition-delay: .06s, .06s; }

        .qb-wrap[data-visible="true"] .qb-reveal-pill,
        .qb-wrap[data-visible="true"] .qb-reveal-form {
          opacity: 1;
          transform: translateY(0) scale(1);
          /* ENTER: soft spring with a little overshoot */
          transition:
            transform .85s cubic-bezier(.34, 1.45, .5, 1),
            opacity   .5s  ease-out;
        }
        .qb-wrap[data-visible="true"] .qb-reveal-form { transition-delay: 0s,   0s;   }
        .qb-wrap[data-visible="true"] .qb-reveal-pill { transition-delay: .12s, .12s; }

        @media (prefers-reduced-motion: reduce) {
          .qb-enter, .qb-bob, .qb-roll-in, .qb-progress, .qb-dot,
          .qb-eq, .qb-ph, .qb-item, .qb-fly { animation: none; }
          .qb-roll-out { display: none; }
          .qb-progress { display: none; }
          .qb-reveal-pill, .qb-reveal-form { transform: none !important; transition: opacity .2s linear !important; }
        }
      `}</style>

      <div
        data-visible={visible}
        aria-hidden={!visible}
        className="qb-wrap mx-auto w-full max-w-2xl"
      >
        {/* Animated agent status */}
        <div className="qb-glass qb-reveal-pill relative mx-auto mb-2 flex w-fit max-w-full items-center gap-2.5 overflow-hidden rounded-full py-1.5 pl-1.5 pr-4">
          {/* Agents: each one bobs; a ring slides to whoever is working */}
          <div className="relative flex shrink-0" aria-hidden="true">
            {AGENTS.map((agent, i) => {
              const Icon = agent.icon;
              const active = step === i + 1;
              return (
                <span
                  key={agent.key}
                  className={`qb-bob ${i > 0 ? "-ml-2" : ""} ${active ? "z-10" : ""}`}
                  style={{ animationDelay: `${i * 0.3}s` }}
                >
                  <span
                    className={`grid h-7 w-7 place-items-center rounded-full border-2 border-[#2a110a] text-white transition-transform duration-500 ease-[cubic-bezier(.3,1.5,.5,1)] ${agent.bg} ${
                      active ? "-translate-y-1 scale-115" : "scale-100 opacity-90"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                </span>
              );
            })}
          </div>

          {/* Ping dot when idle, bouncing dots while an agent works */}
          {working ? (
            <span className="flex shrink-0 items-end gap-0.5" aria-hidden="true">
              {[0, 1, 2].map((d) => (
                <span
                  key={d}
                  className="qb-dot h-1 w-1 rounded-full bg-white/80"
                  style={{ animationDelay: `${d * 0.15}s` }}
                />
              ))}
            </span>
          ) : (
            <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400/70 motion-reduce:animate-none" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            </span>
          )}

          {/* Status text: old line rolls up and out, new one rolls in */}
          <div className="grid min-w-0 overflow-hidden">
            {prevStep !== null && prevStep !== step && (
              <p
                key={`out-${prevStep}-${step}`}
                onAnimationEnd={() => setPrevStep(null)}
                className="qb-roll-out col-start-1 row-start-1 truncate text-[12px] font-medium text-white/85 sm:text-[13px]"
              >
                {statusFor(prevStep)}
              </p>
            )}
            <p
              key={step}
              className="qb-roll-in col-start-1 row-start-1 truncate text-[12px] font-medium text-white/85 sm:text-[13px]"
            >
              {statusFor(step)}
            </p>
          </div>
        </div>

        {/* Chat input */}
        <form
          onSubmit={handleSubmit}
          className="qb-glass qb-reveal-form relative flex items-center gap-1.5 rounded-full p-1.5 transition"
        >
          {/* "+" quick prompts */}
          <div ref={menuRef} className="relative shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen((open) => !open)}
              aria-label="Show example tasks"
              aria-expanded={menuOpen}
              className="grid h-10 w-10 place-items-center rounded-full border border-white/15 text-white/80 transition hover:bg-white/10 hover:text-white active:scale-90"
            >
              <Plus
                className={`h-5 w-5 transition-transform duration-300 ease-[cubic-bezier(.3,1.5,.5,1)] ${
                  menuOpen ? "rotate-135" : ""
                }`}
              />
            </button>

            {menuOpen && (
              <div className="absolute bottom-full left-0 mb-3 w-72 max-w-[calc(100vw-1.5rem)] origin-bottom-left rounded-2xl border border-white/15 p-1.5 shadow-black/40 duration-200 animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-2 motion-reduce:animate-none bg-[#2a110a]/95 shadow-[0_20px_60px_rgba(0,0,0,0.45)]">
                <p className="px-3 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-[1.5px] text-white/45">
                  Try asking
                </p>
                {QUICK_PROMPTS.map((prompt, i) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => pickPrompt(prompt)}
                    style={{ animationDelay: `${80 + i * 60}ms` }}
                    className="qb-item block w-full rounded-xl px-3 py-2 text-left text-[13px] text-white/85 transition hover:translate-x-1 hover:bg-white/10 hover:text-white"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Input with a sliding placeholder (a plain placeholder can't animate) */}
          <div className="relative min-w-0 flex-1">
            <label htmlFor="qelvian-chat-input" className="sr-only">
              Describe a software task for Qelvian AI
            </label>
            <input
              id="qelvian-chat-input"
              ref={inputRef}
              type="text"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              autoComplete="off"
              maxLength={500}
              disabled={sending}
              className="w-full bg-transparent px-1 text-base text-white focus:outline-none sm:text-[15px]"
            />
            {!value && (
              <span
                key={placeholderIndex}
                aria-hidden="true"
                className="qb-ph pointer-events-none absolute inset-y-0 left-1 right-1 flex items-center truncate text-base text-white/45 sm:text-[15px]"
              >
                <span className="truncate">{PLACEHOLDERS[placeholderIndex]}</span>
              </span>
            )}
          </div>

          {canListen && (
            <button
              type="button"
              onClick={toggleMic}
              aria-label={listening ? "Stop voice input" : "Start voice input"}
              aria-pressed={listening}
              className={`grid h-9 w-9 shrink-0 place-items-center rounded-full transition active:scale-90 ${
                listening
                  ? "bg-red-500/80 text-white"
                  : "text-white/70 hover:bg-white/10 hover:text-white"
              }`}
            >
              {listening ? (
                <span className="flex h-4 items-center gap-0.5" aria-hidden="true">
                  {[0, 1, 2, 3].map((b) => (
                    <span
                      key={b}
                      className="qb-eq h-full w-0.5 rounded-full bg-white"
                      style={{ animationDelay: `${b * 0.12}s` }}
                    />
                  ))}
                </span>
              ) : (
                <Mic className="h-4.5 w-4.5" />
              )}
            </button>
          )}

          <button
            type="submit"
            disabled={!value.trim() || sending}
            aria-label="Send task to Qelvian AI"
            className="group grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-full bg-white text-[#171717] transition hover:bg-gray-100 active:scale-90 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <span className="transition-transform duration-200 group-hover:-translate-y-0.5">
              <ArrowUp className={`h-5 w-5 ${sending ? "qb-fly" : ""}`} />
            </span>
          </button>
        </form>
      </div>
    </div>
  );
}