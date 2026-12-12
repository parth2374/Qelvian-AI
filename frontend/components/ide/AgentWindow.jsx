"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeftFromLine, Bot, Check, Square, Trash2, Undo2 } from "lucide-react";

import Markdown from "./Markdown";
import PromptBar from "./PromptBar";
import { useAgentRun } from "@/hooks/use-agent-run";
import { useFloatingWindow } from "@/hooks/use-floating-window";
import { useIdeStore } from "@/lib/ide-store";

const EDGES = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];
const SPRING = { type: "spring", stiffness: 320, damping: 30 };
const rise = { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, exit: { opacity: 0, y: -8 } };

function Typed({ text }) {
    const [length, setLength] = useState(0);

    useEffect(() => {
        setLength(0);

        const timer = setInterval(() => setLength(value => value >= text.length ? value : value + 2), 20);

        return () => clearInterval(timer);
    }, [text]);

    return <span className="qv-caret">{text.slice(0, length)}</span>;
}

function Reply({ title, initial, rows, action, busy, onSend }) {
    const [text, setText] = useState(initial);

    return (
        <motion.div {...rise} className="rounded-xl border border-amber-400/25 bg-amber-400/5 p-3">
            <p className="mb-2 text-xs text-amber-200">{title}</p>
            <textarea value={text} onChange={event => setText(event.target.value)} rows={rows} className="qv-scroll w-full resize-y rounded-lg border border-(--qv-line) bg-black/25 p-2 font-mono text-[11px] leading-5 outline-none" />
            <button type="button" onClick={() => onSend(text.trim())} disabled={busy || !text.trim()} className="qv-send mt-2 flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-medium text-black disabled:opacity-40"><Check size={13} />{action}</button>
        </motion.div>
    );
}

export default function AgentWindow({ workspaceId, boundsRef, docked = false }) {
    const run = useAgentRun(workspaceId);
    const expanded = useIdeStore(state => state.agentExpanded);
    const setExpanded = useIdeStore(state => state.setAgentExpanded);
    const vibe = useIdeStore(state => state.uiMode === "vibe");
    const openFile = useIdeStore(state => state.openFile);

    const [review, setReview] = useState(false);
    const [node, setNode] = useState(null);
    const [height, setHeight] = useState(0);
    const scrollRef = useRef(null);

    const wide = run.plan !== null || Boolean(run.hunks && review);
    const float = useFloatingWindow(boundsRef, { contentHeight: height + 210, wide });
    const open = docked || vibe || expanded;
    const full = vibe && !docked;

    useEffect(() => {
        if (!node) return;

        const observer = new ResizeObserver(() => setHeight(node.scrollHeight));

        observer.observe(node);

        return () => observer.disconnect();
    }, [node]);

    useEffect(() => {
        scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
    }, [run.messages.length, run.events.length, run.plan, run.question, open]);

    const title = [...run.messages].reverse().find(message => message.role === "user")?.content.split("\n")[0] || "New request";
    const latest = run.events[run.events.length - 1]?.message || "Starting the agent";
    const bounds = boundsRef?.current;
    const fullWidth = Math.min(820, (bounds?.clientWidth || 820) - 24);
    const target = full ? { x: ((bounds?.clientWidth || 820) - fullWidth) / 2, y: 12, width: fullWidth, height: (bounds?.clientHeight || 600) - 24 } : float.rect;
    const barProps = { workspaceId, running: run.loading, disabled: Boolean(run.hunks), onSubmit: run.send, onStop: run.stop };

    const body = (
        <>
            <header {...(docked || full ? {} : float.dragProps)} className={`flex h-11 shrink-0 items-center gap-2.5 px-3 ${docked || full ? "" : "qv-drag"}`}>
                {run.loading ? <span className="qv-spinner" /> : <Bot size={15} className="qv-bob shrink-0" />}
                <h2 className="min-w-0 flex-1 truncate text-[13px] font-medium">{title}</h2>
                <button type="button" onClick={() => window.dispatchEvent(new CustomEvent("ide:clear-chat"))} disabled={run.loading} title="Clear chat" aria-label="Clear chat" className="qv-btn h-7 w-7"><Trash2 size={13} /></button>
                {!docked && !full && <button type="button" onClick={() => setExpanded(false)} title="Collapse" aria-label="Collapse agent window" className="qv-btn h-7 w-7 border border-(--qv-line)"><ArrowLeftFromLine size={14} /></button>}
            </header>

            <div className={run.loading ? "qv-progress shrink-0" : "h-px shrink-0 bg-(--qv-line)"} />

            <div ref={scrollRef} className="qv-scroll min-h-0 flex-1 overflow-y-auto p-3">
                <div ref={setNode} className="space-y-3 text-xs leading-5">
                    {run.messages.length === 0 && <p className="py-6 text-center text-(--qv-muted)">Describe a change and the agent will plan, build and test it.</p>}

                    {run.messages.map((message, index) => (
                        <motion.div key={index} {...rise} className={`min-w-0 wrap-break-word ${message.role === "user" ? "rounded-xl border border-(--qv-line) bg-white/5 p-3 text-[13px] whitespace-pre-wrap" : message.error ? "text-red-300" : "text-(--qv-muted)"}`}>
                            {message.role === "assistant" && !message.error ? <Markdown>{message.content}</Markdown> : message.content}
                        </motion.div>
                    ))}

                    {run.loading && <p className="flex items-center gap-2"><span className="qv-live-text min-w-0 truncate">{latest}</span><span className="qv-dots text-(--qv-muted)"><i /><i /><i /></span></p>}

                    {(run.files.length > 0 || run.canUndo) && (
                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-(--qv-muted)">
                            <span>Edited {run.files.length} {run.files.length === 1 ? "file" : "files"}</span>
                            {run.files.length > 0 && <button type="button" onClick={() => setReview(!review)} aria-expanded={review} className="underline underline-offset-2 hover:text-white">Review</button>}
                            {run.canUndo && <button type="button" onClick={run.undo} className="qv-btn ml-auto px-2 py-1 text-red-300!"><Undo2 size={12} />{run.undoing ? "Undoing" : "Undo Changes"}</button>}
                        </div>
                    )}

                    <AnimatePresence>
                        {review && !run.hunks && run.files.map((path, index) => (
                            <motion.button key={path} {...rise} type="button" onClick={() => openFile(path)} className="qv-btn qv-row w-full justify-start! px-2 py-1 font-mono text-[11px]" style={{ "--i": index }}><span className="truncate">{path}</span></motion.button>
                        ))}

                        {review && run.hunks?.map(hunk => (
                            <motion.label key={hunk.id} {...rise} className="block cursor-pointer rounded-xl border border-(--qv-line) p-2">
                                <span className="flex items-center gap-2"><input type="checkbox" checked={run.accepted.has(hunk.id)} onChange={() => run.toggleHunk(hunk.id)} disabled={run.applying} className="accent-emerald-500" /><span className="min-w-0 break-all">{hunk.file_path}</span></span>
                                <pre className="qv-scroll mt-2 max-h-44 overflow-auto rounded-lg bg-black/30 p-2 font-mono text-[10px]">{hunk.content.split("\n").map((line, index) => <div key={index} className={line.startsWith("+") ? "text-emerald-300" : line.startsWith("-") ? "text-red-300" : "text-(--qv-muted)"}>{line || " "}</div>)}</pre>
                            </motion.label>
                        ))}
                    </AnimatePresence>

                    {run.hunks && <button type="button" onClick={run.apply} disabled={run.applying || !run.accepted.size} className="qv-send flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-400 py-2 font-medium text-black disabled:opacity-40">{run.applying ? <span className="qv-spinner" /> : <Check size={13} />}{run.applying ? "Verifying and creating PR" : `Apply ${run.accepted.size} of ${run.hunks.length} changes and create PR`}</button>}

                    {run.plan !== null && <Reply title="Review the plan before the agent edits files." initial={run.plan} rows={10} action="Approve plan" busy={run.approving} onSend={run.approve} />}
                    {run.question && <Reply title={run.question} initial="" rows={3} action="Send answer" busy={false} onSend={run.answer} />}

                    {run.loading && (
                        <motion.div {...rise} className="flex items-center gap-2 rounded-xl border border-(--qv-line) bg-white/5 p-3">
                            <p className="min-w-0 flex-1 wrap-break-word font-mono text-[11px]"><Typed text={latest} /></p>
                            <motion.button type="button" whileTap={{ scale: 0.8 }} onClick={run.stop} disabled={run.stopping} title="Stop agent" aria-label="Stop agent" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white text-black disabled:opacity-40"><Square size={10} className="fill-current" /></motion.button>
                        </motion.div>
                    )}

                    {run.queue.map((task, index) => (
                        <motion.button key={`${index}-${task}`} {...rise} type="button" onClick={() => run.unqueue(index)} title="Remove from queue" className="qv-btn w-full justify-start! border border-dashed border-(--qv-line) px-2 py-1.5"><span className="truncate">Queued: {task}</span></motion.button>
                    ))}
                </div>
            </div>

            <div className="shrink-0 p-2"><PromptBar {...barProps} compact placeholder="Enter new request" /></div>
        </>
    );

    if (docked) return <section className="flex h-full min-h-0 flex-col bg-(--qv-float)">{body}</section>;

    return (
        <div className="pointer-events-none absolute inset-0 z-40 overflow-hidden">
            <AnimatePresence>
                {float.ready && open && (
                    <motion.section key="window" aria-label="Agent" initial={{ ...target, y: target.y + 80, opacity: 0, scale: 0.7 }} animate={{ ...target, opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.7, y: target.y + 80 }} transition={float.interacting ? { duration: 0 } : SPRING} style={{ transformOrigin: "bottom right" }} className="qv-float pointer-events-auto absolute left-0 top-0 flex flex-col">
                        {body}
                        {!full && EDGES.map(edge => <div key={edge} {...float.resizeProps(edge)} />)}
                    </motion.section>
                )}

                {float.ready && !open && (
                    <motion.div key="bar" {...rise} className="pointer-events-auto absolute bottom-4 right-4 w-[min(390px,calc(100%-32px))]">
                        <PromptBar {...barProps} onExpand={() => setExpanded(true)} />
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}