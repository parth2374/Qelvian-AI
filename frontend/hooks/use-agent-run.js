"use client";

import { useEffect, useRef, useState } from "react";
import { useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";
import { useAgentChat } from "@/hooks/use-agent-chat";
import { useIdeStore } from "@/lib/ide-store";
import { answerClarification, applyHunks, approvePlan, executeWorkspaceTask, stopJob, undoJob } from "@/lib/api";

const announce = detail => window.dispatchEvent(new CustomEvent("ide:agent-completed", { detail }));
const paths = list => [...new Set((list || []).map(item => typeof item === "string" ? item : item.path || item.file_path).filter(Boolean))];
const report = error => useIdeStore.getState().notify("error", error?.message || "Something went wrong.");

export function useAgentRun(workspaceId) {
    const config = useQuery(api.agents.getRunConfig, workspaceId ? { backendWorkspaceId: workspaceId } : "skip");
    const { messages, setMessages } = useAgentChat(workspaceId);

    const [loading, setLoading] = useState(false);
    const [stopping, setStopping] = useState(false);
    const [undoing, setUndoing] = useState(false);
    const [applying, setApplying] = useState(false);
    const [approving, setApproving] = useState(false);
    const [events, setEvents] = useState([]);
    const [files, setFiles] = useState([]);
    const [queue, setQueue] = useState([]);
    const [plan, setPlan] = useState(null);
    const [question, setQuestion] = useState(null);
    const [hunks, setHunks] = useState(null);
    const [accepted, setAccepted] = useState(new Set());
    const [jobId, setJobId] = useState(null);

    const jobRef = useRef(null);
    const busyRef = useRef(false);
    const stopRef = useRef(false);
    const undoRef = useRef(false);

    const say = (content, meta = {}) => setMessages(previous => [...previous, { role: "assistant", content, ...meta }]);

    useEffect(() => {
        useIdeStore.getState().setAgentRunning(loading);

        return () => useIdeStore.getState().setAgentRunning(false);
    }, [loading]);

    useEffect(() => useIdeStore.subscribe((state, previous) => {
        const path = state.lastFsEvent?.path;

        if (busyRef.current && path && state.lastFsEvent !== previous.lastFsEvent) setFiles(list => paths([...list, path]));
    }), []);

    useEffect(() => {
        if (busyRef.current || hunks || !queue.length || config === undefined) return;

        const [next, ...rest] = queue;
        setQueue(rest);
        run(next);
    }, [loading, hunks, queue, config]);

    function handleEvent(event) {
        useIdeStore.getState().appendOutput("agent", event.message || event.event_type, event.event_type);
        setEvents(previous => [...previous.slice(-99), event]);

        if (event.event_type === "plan_ready") setPlan(event.metadata?.plan || "");
        if (event.event_type === "clarification_needed") setQuestion(event.metadata?.question || event.message);
    }

    function handleJob(id) {
        jobRef.current = id;
        setJobId(id);

        if (stopRef.current) stopJob(id).catch(report);
    }

    async function run(task) {
        busyRef.current = true;
        stopRef.current = false;
        undoRef.current = false;
        jobRef.current = null;

        setLoading(true);
        setJobId(null);
        setEvents([]);
        setFiles([]);
        setPlan(null);
        setQuestion(null);
        setMessages(previous => [...previous, { role: "user", content: task }]);

        const { agentMode, agentModel } = useIdeStore.getState();

        try {
            const result = await executeWorkspaceTask(workspaceId, task, handleEvent, handleJob, config ?? undefined, { startStage: agentMode, model: agentModel });

            if (undoRef.current) return;

            if (result.cancelled) {
                say("Execution stopped. Files the agent already changed were kept.", { stopped: true, jobId: result.jobId });
                announce(result);
                return;
            }

            if (result.status === "awaiting_hunk_review") {
                const list = result.hunks || [];
                const ids = list.map(hunk => hunk.id);

                setHunks(list);
                setAccepted(new Set(ids));
                setFiles(paths(list));
                say("Changes are ready. Creating a branch and a pull request.", { jobId: result.jobId, files: paths(list) });

                if (ids.length) await publish(result.jobId, ids);

                return;
            }

            setJobId(null);
            setFiles(paths(result.changedFiles));
            say(result.result || "Task completed.", { jobId: result.jobId, files: paths(result.changedFiles) });
            announce(result);
        } catch (error) {
            if (!undoRef.current) say(error?.message || "Agent execution failed.", { error: true });
        } finally {
            busyRef.current = false;
            setLoading(false);
            setStopping(false);
            setPlan(null);
            setQuestion(null);
        }
    }

    async function stop() {
        stopRef.current = true;
        setStopping(true);
        setQueue([]);

        try {
            if (jobRef.current) await stopJob(jobRef.current);
        } catch (error) {
            setStopping(false);
            report(error);
        }
    }

    async function undo() {
        if (!jobId || undoing || applying) return;

        undoRef.current = true;
        setUndoing(true);
        setQueue([]);

        try {
            const result = await undoJob(jobId);

            setHunks(null);
            setFiles([]);
            setJobId(null);
            say(`Undid the changes in ${result.files.length} file(s).`, { stopped: true });
            announce(result);
        } catch (error) {
            undoRef.current = false;
            report(error);
        } finally {
            setUndoing(false);
        }
    }

    async function approve(text) {
        setApproving(true);

        try {
            await approvePlan(jobRef.current, text);
            setPlan(null);
            say("Plan approved. Making the changes now.");
        } catch (error) {
            report(error);
        } finally {
            setApproving(false);
        }
    }

    async function answer(text) {
        try {
            await answerClarification(jobRef.current, text);
            setQuestion(null);
            setMessages(previous => [...previous, { role: "user", content: text }]);
        } catch (error) {
            report(error);
        }
    }

    async function publish(id, ids) {
        if (!id || !ids.length) return;

        setApplying(true);

        try {
            const result = await applyHunks(id, ids);
            const branch = result.branch_name || result.branch;
            const lines = ["Changes verified and submitted."];

            if (branch) lines.push(`Branch: ${branch}`);
            if (result.pr_url) lines.push(`Pull request: ${result.pr_url}`);

            setHunks(null);
            setJobId(null);
            say(result.pr_url ? lines.join("\n\n") : "Changes applied and verified.", { jobId: id, files: paths(result.changed_files) });
            announce({ ...result, jobId: id, prUrl: result.pr_url || null, changedFiles: result.changed_files || [] });
        } catch (error) {
            report(error);
            say(error?.message || "Could not create the pull request.", { error: true });
        } finally {
            setApplying(false);
        }
    }

    async function apply() {
        if (!accepted.size || applying) return;

        await publish(jobId, [...accepted]);
    }

    function toggleHunk(id) {
        setAccepted(previous => {
            const next = new Set(previous);

            if (!next.delete(id)) next.add(id);

            return next;
        });
    }

    return {
        messages, events, files, queue, plan, question, hunks, accepted, loading, stopping, undoing, applying, approving,
        canUndo: Boolean(jobId) && !applying && !undoing,
        send: task => { useIdeStore.getState().setAgentExpanded(true); setQueue(previous => [...previous, task]); },
        unqueue: index => setQueue(previous => previous.filter((_, position) => position !== index)),
        stop, undo, approve, answer, apply, toggleHunk,
    };
}