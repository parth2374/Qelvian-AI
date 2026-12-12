"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useQuery } from "convex/react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, CircleAlert, ExternalLink, FileText, GitMerge, GitPullRequest, LoaderCircle, X } from "lucide-react";

import { api } from "@/convex/_generated/api";
import { fetchPullRequestFiles, postPullRequestAction } from "@/components/pull-requests/pr-shared";
import { useIdeStore } from "@/lib/ide-store";

const lineClass = line => line.startsWith("+") ? "bg-emerald-500/10 text-emerald-300" : line.startsWith("-") ? "bg-red-500/10 text-red-300" : line.startsWith("@@") ? "text-sky-300" : "text-neutral-400";

function FileRow({ file }) {
    const [open, setOpen] = useState(false);

    return (
        <div className="rounded-lg border border-white/10 bg-black/30">
            <button type="button" onClick={() => setOpen(!open)} className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left font-mono text-[11px] text-neutral-200">
                <FileText size={12} className="shrink-0 text-sky-400" />
                <span className="min-w-0 flex-1 truncate">{file.path}</span>
                <span className="shrink-0 text-emerald-400">+{file.additions}</span>
                <span className="shrink-0 text-red-400">−{file.deletions}</span>
                <ChevronDown size={12} className={`shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
            </button>

            <AnimatePresence initial={false}>
                {open && (
                    <motion.pre initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.2 }} className="max-h-64 overflow-auto border-t border-white/10 p-2 font-mono text-[10px]">
                        {file.patch ? file.patch.split("\n").map((line, index) => <div key={index} className={lineClass(line)}>{line || " "}</div>) : <span className="text-neutral-500">No text changes to show.</span>}
                    </motion.pre>
                )}
            </AnimatePresence>
        </div>
    );
}

function StateIcon({ phase }) {
    if (phase === "merging") return <LoaderCircle size={15} className="animate-spin text-amber-300" />;
    if (phase === "merged") return <Check size={15} className="text-violet-300" />;
    if (phase === "failed") return <CircleAlert size={15} className="text-red-400" />;

    return <GitPullRequest size={15} className="text-emerald-400" />;
}

function PullRequestRow({ pr, state, files, expanded, onToggle }) {
    const phase = state?.phase;

    return (
        <motion.div layout initial={{ opacity: 0, y: 12 }} animate={{ opacity: phase === "merged" ? 0.6 : 1, y: 0 }} transition={{ duration: 0.25 }} className="rounded-xl border border-white/10 bg-white/3">
            <button type="button" onClick={onToggle} aria-expanded={expanded} className="flex w-full items-center gap-3 p-3 text-left">
                <StateIcon phase={phase} />

                <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium text-neutral-100">{pr.title} <span className="font-normal text-neutral-500">#{pr.number}</span></span>
                    <span className="mt-0.5 block truncate font-mono text-[11px] text-neutral-500">{pr.branch || "branch"} → {pr.baseBranch}</span>
                </span>

                <span className="hidden shrink-0 font-mono text-[11px] sm:block">
                    <span className="text-emerald-400">+{pr.additions}</span> <span className="text-red-400">−{pr.deletions}</span>
                </span>

                <ChevronDown size={14} className={`shrink-0 text-neutral-400 transition-transform ${expanded ? "rotate-180" : ""}`} />
            </button>

            {phase === "failed" && <p className="px-3 pb-2 text-[11px] text-red-300">{state.error}</p>}

            <AnimatePresence initial={false}>
                {expanded && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25 }} className="overflow-hidden">
                        <div className="space-y-1.5 border-t border-white/10 p-3">
                            {files?.loading && <p className="flex items-center gap-2 text-[11px] text-neutral-400"><LoaderCircle size={12} className="animate-spin" />Loading changes</p>}
                            {files?.error && <p className="text-[11px] text-red-300">{files.error}</p>}
                            {files?.items?.length === 0 && <p className="text-[11px] text-neutral-500">GitHub reports no changed files.</p>}
                            {files?.items?.map(file => <FileRow key={file.path} file={file} />)}
                            <a href={pr.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 pt-1 text-[11px] text-indigo-300 hover:text-indigo-200">View on GitHub<ExternalLink size={11} /></a>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}

export default function MergeAllDialog({ open, onClose }) {
    const workspaceId = useIdeStore(state => state.workspaceId);
    const live = useQuery(api.pullRequests.listOpenForWorkspace, open && workspaceId ? { backendWorkspaceId: workspaceId } : "skip");
    const [frozen, setFrozen] = useState(null);
    const [states, setStates] = useState({});
    const [files, setFiles] = useState({});
    const [expanded, setExpanded] = useState(null);
    const [running, setRunning] = useState(false);
    const requested = useRef(new Set());

    const list = frozen ?? live ?? [];
    const merged = list.filter(pr => states[pr._id]?.phase === "merged").length;
    const finished = !running && merged === list.length && list.length > 0 && frozen !== null;

    useEffect(() => {
        if (open) return;

        setFrozen(null);
        setStates({});
        setFiles({});
        setExpanded(null);
        requested.current = new Set();
    }, [open]);

    useEffect(() => {
        if (!open || !live) return;

        for (const pr of live) {
            if (requested.current.has(pr._id)) continue;

            requested.current.add(pr._id);
            setFiles(previous => ({ ...previous, [pr._id]: { loading: true } }));

            fetchPullRequestFiles(pr._id)
                .then(items => setFiles(previous => ({ ...previous, [pr._id]: { items } })))
                .catch(error => setFiles(previous => ({ ...previous, [pr._id]: { error: error.message } })));
        }
    }, [open, live]);

    useEffect(() => {
        if (!open) return;

        const onKey = event => {
            if (event.key === "Escape" && !running) onClose();
        };

        window.addEventListener("keydown", onKey);

        return () => window.removeEventListener("keydown", onKey);
    }, [open, running, onClose]);

    async function mergeAll() {
        if (running || !list.length) return;

        const queue = list;
        let count = 0;

        setRunning(true);
        setFrozen(queue);

        for (const pr of queue) {
            setStates(previous => ({ ...previous, [pr._id]: { phase: "merging" } }));

            try {
                await postPullRequestAction(pr._id, "merge");
                count += 1;
                setStates(previous => ({ ...previous, [pr._id]: { phase: "merged" } }));
            } catch (error) {
                setStates(previous => ({ ...previous, [pr._id]: { phase: "failed", error: error.message } }));
            }
        }

        setRunning(false);
        useIdeStore.getState().notify(count === queue.length ? "success" : "error", `${count} of ${queue.length} pull requests merged.`);
    }

    if (typeof document === "undefined") return null;

    return createPortal(
        <AnimatePresence>
            {open && (
                <motion.div key="merge-all" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-100 flex items-end justify-center bg-black/70 p-3 backdrop-blur-sm sm:items-center" onClick={() => !running && onClose()}>
                    <motion.div initial={{ y: 40, scale: 0.96, opacity: 0 }} animate={{ y: 0, scale: 1, opacity: 1 }} exit={{ y: 40, scale: 0.96, opacity: 0 }} transition={{ type: "spring", stiffness: 260, damping: 24 }} onClick={event => event.stopPropagation()} className="flex max-h-[85dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-neutral-950 text-neutral-100 shadow-2xl">
                        <header className="flex items-center gap-3 border-b border-white/10 px-4 py-3">
                            <GitMerge size={16} className="text-emerald-400" />
                            <h2 className="min-w-0 flex-1 truncate text-sm font-semibold">Merge all pull requests</h2>
                            <span className="rounded-full bg-white/10 px-2 py-0.5 text-[11px] text-neutral-300">{merged}/{list.length}</span>
                            <button type="button" onClick={onClose} disabled={running} aria-label="Close" className="flex size-7 items-center justify-center rounded-lg bg-white/10 text-neutral-300 hover:text-white disabled:opacity-40"><X size={14} /></button>
                        </header>

                        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-3">
                            {live === undefined && <p className="flex items-center gap-2 py-6 text-center text-xs text-neutral-400"><LoaderCircle size={14} className="animate-spin" />Loading pull requests</p>}
                            {live && list.length === 0 && <p className="py-8 text-center text-xs text-neutral-400">No open pull requests in this workspace.</p>}
                            {list.map(pr => <PullRequestRow key={pr._id} pr={pr} state={states[pr._id]} files={files[pr._id]} expanded={expanded === pr._id} onToggle={() => setExpanded(expanded === pr._id ? null : pr._id)} />)}
                        </div>

                        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-4 py-3">
                            <p className="text-[11px] text-neutral-500">Merged oldest first. Review the changes above before merging.</p>
                            <motion.button type="button" whileHover={{ scale: 1.03 }} whileTap={{ scale: 0.96 }} onClick={finished ? onClose : mergeAll} disabled={running || !list.length} className="inline-flex h-9 items-center gap-2 rounded-xl bg-emerald-500 px-4 text-sm font-semibold text-emerald-950 disabled:opacity-50">
                                {running ? <LoaderCircle size={14} className="animate-spin" /> : finished ? <Check size={14} /> : <GitMerge size={14} />}
                                {running ? "Merging" : finished ? "Done" : `Merge all (${list.length})`}
                            </motion.button>
                        </footer>
                    </motion.div>
                </motion.div>
            )}
        </AnimatePresence>,
        document.body
    );
}