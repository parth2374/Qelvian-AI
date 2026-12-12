// "use client";

// import { useRef, useState } from "react";
// import { motion } from "framer-motion";
// import {
//     Activity,
//     Clock3,
//     Cpu,
//     GitBranch
// } from "lucide-react";

// import AppShell from "@/components/AppShell";
// import RepositoryForm from "@/components/RepositoryForm";
// import AgentTerminal from "@/components/AgentTerminal";
// import FileChanges from "@/components/FileChanges";
// import AgentPipeline from "@/components/AgentPipeline";

// import { executeTask, stopJob } from "@/lib/api";
// import { useRouter } from "next/navigation";

// import { getWorkspaceStatus } from "@/lib/workspace";

// const API_URL = (
//     process.env.NEXT_PUBLIC_API_URL ||
//     "http://localhost:8000"
// ).replace(/\/$/, "");

// type ReviewHunk = {
//     id: string | number;
//     file_path?: string;
//     header?: string;
//     content?: string;
//     [key: string]: unknown;
// };

// export default function Feature() {
//     const router = useRouter();

//     const [loading, setLoading] = useState(false);

//     const [result, setResult] = useState<string | null>(null);
//     const [error, setError] = useState<string | null>(null);
//     const [model, setModel] = useState<string | null>(null);
//     const [status, setStatus] = useState<string | null>(null);
//     const [diff, setDiff] = useState<string | null>(null);
//     const [events, setEvents] = useState<any[]>([]);
//     const [changedFiles, setChangedFiles] = useState<any[]>([]);
//     const [stopping, setStopping] = useState(false);

//     // Keep the job ID available after executeTask finishes.
//     // Hunk review happens after execution pauses for approval.
//     const jobIdRef = useRef<string | null>(null);
//     const [activeJobId, setActiveJobId] = useState<string | null>(null);

//     const stopRequestedRef = useRef(false);

//     const [hunks, setHunks] = useState<ReviewHunk[]>([]);

//     const [acceptedHunks, setAcceptedHunks] =
//         useState<Set<string | number>>(() => new Set());

//     const [applyingHunks, setApplyingHunks] = useState(false);

//     const latestEvent = events[events.length - 1];
//     const activeStage = getPipelineStage(latestEvent);

//     function toggleHunk(hunkId: string | number) {
//         setAcceptedHunks((previous) => {
//             const next = new Set(previous);

//             if (next.has(hunkId)) {
//                 next.delete(hunkId);
//             } else {
//                 next.add(hunkId);
//             }

//             return next;
//         });
//     }

//     function acceptAllHunks() {
//         setAcceptedHunks(new Set(hunks.map((hunk) => hunk.id)));
//     }

//     function rejectAllHunks() {
//         setAcceptedHunks(new Set());
//     }

//     /**
//      * Load the hunks produced by the backend for the active job.
//      * Call this when the job enters awaiting_hunk_review,
//      * not on every render or polling update.
//      */
//     async function loadHunks(currentJobId: string) {
//         const response = await fetch(
//             `${API_URL}/api/run/${encodeURIComponent(currentJobId)}/hunks`,
//             {
//                 method: "GET",
//                 headers: {
//                     Accept: "application/json",
//                 },
//                 cache: "no-store",
//             }
//         );

//         const data = await response.json().catch(() => ({}));

//         if (!response.ok) {
//             throw new Error(
//                 data.detail ||
//                 data.error ||
//                 "Failed to load review hunks."
//             );
//         }

//         if (!Array.isArray(data.hunks)) {
//             throw new Error(
//                 "The backend returned an invalid hunk response."
//             );
//         }

//         // Normalize IDs to strings so they match the API's list[str].
//         const nextHunks: ReviewHunk[] = data.hunks.map(
//             (hunk: any) => ({
//                 ...hunk,
//                 id: String(hunk.id ?? ""),
//             })
//         );

//         const ids = nextHunks.map((hunk) => hunk.id);

//         if (
//             nextHunks.some((hunk) => !String(hunk.id).trim()) ||
//             new Set(ids).size !== ids.length
//         ) {
//             throw new Error(
//                 "Review hunks contain missing or duplicate IDs."
//             );
//         }

//         setHunks(nextHunks);
//         setAcceptedHunks(new Set());
//     }

//     /**
//      * Submit only the selected hunks to FastAPI.
//      * The backend should validate these IDs against the saved review patch.
//      */
//     async function applySelectedHunks() {
//         if (applyingHunks) {
//             return;
//         }

//         if (acceptedHunks.size === 0) {
//             setError("Please accept at least one hunk to apply.");
//             return;
//         }

//         const jobId = activeJobId || jobIdRef.current;

//         if (!jobId) {
//             setError(
//                 "No active job found. Please run the task again."
//             );
//             return;
//         }

//         setApplyingHunks(true);
//         setError(null);

//         try {
//             const response = await fetch(
//                 `${API_URL}/api/run/${encodeURIComponent(jobId)}/apply-hunks`,
//                 {
//                     method: "POST",
//                     headers: {
//                         "Content-Type": "application/json",
//                         Accept: "application/json",
//                     },
//                     body: JSON.stringify({
//                         accepted_hunks: Array.from(acceptedHunks).map(
//                             (id) => String(id)
//                         ),
//                     }),
//                 }
//             );

//             const data = await response.json().catch(() => ({}));

//             if (!response.ok) {
//                 throw new Error(
//                     data.detail ||
//                     data.error ||
//                     "Failed to apply the selected hunks."
//                 );
//             }

//             if (data.success === false) {
//                 throw new Error(
//                     data.error ||
//                     data.message ||
//                     "The backend could not apply the selected hunks."
//                 );
//             }

//             // Refresh the visible execution details from the response
//             // when the backend includes them.
//             if (typeof data.diff === "string") {
//                 setDiff(data.diff);
//             }

//             if (Array.isArray(data.changed_files)) {
//                 setChangedFiles(data.changed_files);
//             } else if (Array.isArray(data.changedFiles)) {
//                 setChangedFiles(data.changedFiles);
//             }

//             if (data.model) {
//                 setModel(data.model);
//             }

//             const nextStatus = data.status || "completed";
//             setStatus(nextStatus);

//             if (nextStatus === "completed") {
//                 const prUrl = data.pr_url;

//                 const successMessage = prUrl
//                     ? `Selected changes applied successfully. Pull request: ${prUrl}`
//                     : data.message ||
//                       "Selected changes applied and final verification completed.";

//                 setResult(successMessage);
//                 setHunks([]);
//                 setAcceptedHunks(new Set());
//             } else {
//                 setResult(
//                     data.message ||
//                     "The selected hunks were submitted for processing."
//                 );
//             }
//         } catch (error: unknown) {
//             const message =
//                 error instanceof Error
//                     ? error.message
//                     : "Failed to apply the selected hunks.";

//             setError(message);
//         } finally {
//             setApplyingHunks(false);
//         }
//     }

//     async function handleOpenIDE(repositoryUrl: string) {
//         try {
//             setError(null);

//             const response = await fetch(
//                 `${API_URL}/api/workspaces`,
//                 {
//                     method: "POST",
//                     headers: {
//                         "Content-Type": "application/json",
//                     },
//                     body: JSON.stringify({
//                         repositoryUrl,
//                     }),
//                 }
//             );

//             const data = await response.json().catch(() => ({}));

//             if (!response.ok) {
//                 throw new Error(
//                     data.detail ||
//                     data.error ||
//                     "Failed to create workspace."
//                 );
//             }

//             const workspaceId = data.workspace_id;

//             if (!workspaceId) {
//                 throw new Error(
//                     "The backend did not return a workspace ID."
//                 );
//             }

//             router.push(`/workspace/${workspaceId}`);
//         } catch (error: any) {
//             setError(
//                 error?.message ||
//                 "Failed to open IDE."
//             );
//         }
//     }

//     async function handleExecute(
//         repositoryUrl: string,
//         task: string,
//         githubIssueUrl: string
//     ) {
//         setLoading(true);
//         setError(null);

//         setEvents([]);
//         setResult(null);
//         setDiff(null);
//         setModel(null);
//         setStatus("queued");
//         setChangedFiles([]);

//         setHunks([]);
//         setAcceptedHunks(new Set());
//         setApplyingHunks(false);

//         jobIdRef.current = null;
//         setActiveJobId(null);

//         stopRequestedRef.current = false;
//         setStopping(false);

//         try {
//             const data: any = await executeTask(
//                 repositoryUrl,
//                 task,
//                 (event: any) => {
//                     setEvents((previous) => [
//                         ...previous,
//                         event,
//                     ]);

//                     setStatus(event.stage);
//                 },
//                 (jobId: string) => {
//                     jobIdRef.current = jobId;
//                     setActiveJobId(jobId);

//                     // Stop was clicked before the job ID arrived.
//                     if (stopRequestedRef.current) {
//                         stopJob(jobId).catch(() => {});
//                     }
//                 },
//                 githubIssueUrl
//             );

//             if (data.cancelled) {
//                 setStatus("cancelled");
//                 setResult("Execution stopped by user.");
//                 return;
//             }

//             setResult(
//                 typeof data.result === "string"
//                     ? data.result
//                     : data.message || null
//             );

//             setModel(data.model || null);
//             setStatus(data.status || "completed");
//             setDiff(data.diff ?? null);

//             setChangedFiles(
//                 Array.isArray(data.changedFiles)
//                     ? data.changedFiles
//                     : Array.isArray(data.changed_files)
//                       ? data.changed_files
//                       : []
//             );

//             // The backend pauses here so the user can review each hunk.
//             // Preserve the job ID for the subsequent apply-hunks request.
//             if (data.status === "awaiting_hunk_review") {
//                 const currentJobId =
//                     jobIdRef.current ||
//                     data.job_id ||
//                     data.jobId;

//                 if (!currentJobId) {
//                     throw new Error(
//                         "The job is waiting for hunk review, but no job ID was returned."
//                     );
//                 }

//                 setActiveJobId(currentJobId);

//                 try {
//                     await loadHunks(currentJobId);
//                 } catch (hunkError: unknown) {
//                     const message =
//                         hunkError instanceof Error
//                             ? hunkError.message
//                             : "Failed to load review hunks.";

//                     setError(message);
//                 }
//             }
//         } catch (error: any) {
//             setError(
//                 error?.message ||
//                 "Something went wrong."
//             );
//         } finally {
//             setLoading(false);
//             setStopping(false);

//             // Do not clear activeJobId here. It is required when the
//             // user reviews hunks after the execution request returns.
//             jobIdRef.current = null;
//             stopRequestedRef.current = false;
//         }
//     }

//     async function handleStop() {
//         if (!loading) {
//             return;
//         }

//         stopRequestedRef.current = true;
//         setStopping(true);

//         const jobId = jobIdRef.current;

//         // Job ID not known yet: onJobCreated will stop it.
//         if (!jobId) {
//             return;
//         }

//         try {
//             await stopJob(jobId);
//         } catch (error: any) {
//             stopRequestedRef.current = false;
//             setStopping(false);

//             setError(
//                 error?.message ||
//                 "Failed to stop execution."
//             );
//         }
//     }

//     return (
//         <AppShell>
//             <div className="
//                 relative
//                 min-h-[calc(100vh-64px)]
//                 overflow-hidden
//             ">
//                 {/* Background grid */}
//                 <div className="
//                     pointer-events-none
//                     absolute
//                     inset-0
//                     bg-[linear-gradient(rgba(255,255,255,.018)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.018)_1px,transparent_1px)]
//                     bg-[size:64px_64px]
//                     opacity-40
//                     [mask-image:linear-gradient(to_bottom,black,transparent_90%)]
//                 " />

//                 <div className="relative z-10">
//                     {/* Workspace heading */}
//                     <section className="
//                         border-b
//                         border-white/[0.06]
//                         px-5
//                         py-8
//                         lg:px-8
//                     ">
//                         <div className="mx-auto max-w-[1500px]">
//                             <div className="
//                                 flex
//                                 flex-col
//                                 justify-between
//                                 gap-5
//                                 md:flex-row
//                                 md:items-end
//                             ">
//                                 <div>
//                                     <div className="
//                                         flex
//                                         items-center
//                                         gap-2
//                                         text-[10px]
//                                         uppercase
//                                         tracking-[0.2em]
//                                         text-zinc-600
//                                     ">
//                                         <Activity size={11} />
//                                         Workspace
//                                     </div>

//                                     <h1 className="
//                                         mt-2
//                                         text-2xl
//                                         font-medium
//                                         tracking-tight
//                                         text-zinc-100
//                                     ">
//                                         Autonomous engineering
//                                     </h1>

//                                     <p className="
//                                         mt-1.5
//                                         max-w-xl
//                                         text-sm
//                                         leading-6
//                                         text-zinc-600
//                                     ">
//                                         Give the agent a repository and
//                                         an engineering objective.
//                                     </p>
//                                 </div>

//                                 {/* Metrics */}
//                                 <div className="flex items-center gap-5">
//                                     <Metric
//                                         icon={<Cpu size={13} />}
//                                         label="Model"
//                                         value={model || "Not selected"}
//                                     />

//                                     <Metric
//                                         icon={<GitBranch size={13} />}
//                                         label="Run"
//                                         value={status || "Idle"}
//                                     />

//                                     <Metric
//                                         icon={<Clock3 size={13} />}
//                                         label="Status"
//                                         value={loading ? "Running" : "Ready"}
//                                     />
//                                 </div>
//                             </div>
//                         </div>
//                     </section>

//                     {/* Task composer */}
//                     <section className="px-5 py-8 lg:px-8">
//                         <div className="mx-auto max-w-[1100px]">
//                             <RepositoryForm
//                                 onExecute={handleExecute}
//                                 onOpenIDE={handleOpenIDE}
//                                 loading={loading}
//                                 onStop={handleStop}
//                                 stopping={stopping}
//                             />

//                             {error && (
//                                 <motion.div
//                                     initial={{ opacity: 0, y: 8 }}
//                                     animate={{ opacity: 1, y: 0 }}
//                                     className="
//                                         mt-4
//                                         rounded-xl
//                                         border
//                                         border-red-500/20
//                                         bg-red-500/[0.05]
//                                         px-4
//                                         py-3
//                                         text-xs
//                                         text-red-400
//                                     "
//                                 >
//                                     {error}
//                                 </motion.div>
//                             )}
//                         </div>
//                     </section>

//                     {/* Execution workspace */}
//                     <section className="
//                         border-t
//                         border-white/[0.06]
//                         px-5
//                         py-8
//                         lg:px-8
//                     ">
//                         <div className="mx-auto max-w-[1500px]">
//                             <div className="
//                                 mb-4
//                                 flex
//                                 items-center
//                                 justify-between
//                             ">
//                                 <div>
//                                     <div className="
//                                         text-xs
//                                         font-medium
//                                         text-zinc-300
//                                     ">
//                                         Agent execution
//                                     </div>

//                                     <div className="
//                                         mt-1
//                                         text-[10px]
//                                         text-zinc-700
//                                     ">
//                                         Live engineering workspace
//                                     </div>
//                                 </div>
//                             </div>

//                             <AgentPipeline
//                                 activeStage={activeStage}
//                             />

//                             <div className="
//                                 mt-4
//                                 grid
//                                 gap-4
//                                 lg:grid-cols-[minmax(0,1fr)_380px]
//                             ">
//                                 <AgentTerminal
//                                     result={result}
//                                     loading={loading}
//                                     events={events as never[]}
//                                 />

//                                 <FileChanges
//                                     diff={diff}
//                                     files={changedFiles as never[]}
//                                     hunks={hunks as never[]}
//                                     acceptedHunks={acceptedHunks}
//                                     onToggle={toggleHunk}
//                                     onAcceptAll={acceptAllHunks}
//                                     onRejectAll={rejectAllHunks}
//                                     onApply={applySelectedHunks}
//                                     applying={applyingHunks}
//                                 />
//                             </div>
//                         </div>
//                     </section>
//                 </div>
//             </div>
//         </AppShell>
//     );
// }

// function getPipelineStage(event: any) {
//     if (!event) {
//         return "analyze";
//     }

//     if (
//         event.stage === "repository" ||
//         event.stage === "analysis"
//     ) {
//         return "analyze";
//     }

//     if (event.stage === "implementation") {
//         return "build";
//     }

//     if (event.stage === "verification") {
//         return "test";
//     }

//     if (
//         event.stage === "review" ||
//         event.stage === "execution"
//     ) {
//         return "ship";
//     }

//     return "analyze";
// }

// function Metric({
//     icon,
//     label,
//     value
// }: {
//     icon: React.ReactNode;
//     label: string;
//     value: string;
// }) {
//     return (
//         <div className="
//             hidden
//             items-center
//             gap-2
//             sm:flex
//         ">
//             <div className="text-zinc-700">
//                 {icon}
//             </div>

//             <div>
//                 <div className="
//                     text-[8px]
//                     uppercase
//                     tracking-wider
//                     text-zinc-700
//                 ">
//                     {label}
//                 </div>

//                 <div className="
//                     mt-0.5
//                     max-w-[130px]
//                     truncate
//                     text-[10px]
//                     text-zinc-500
//                 ">
//                     {value}
//                 </div>
//             </div>
//         </div>
//     );
// }

"use client";

import { useRef, useState } from "react";
import { motion } from "framer-motion";
import { Activity, Clock3, Cpu, GitBranch } from "lucide-react";

import AppShell from "@/components/AppShell";
import RepositoryForm from "@/components/RepositoryForm";
import AgentTerminal from "@/components/AgentTerminal";
import FileChanges from "@/components/FileChanges";
import AgentPipeline from "@/components/AgentPipeline";

import { executeWorkspaceTask, stopJob } from "@/lib/api";
import { useRouter } from "next/navigation";

import { getWorkspaceStatus } from "@/lib/workspace";

import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { useEffect } from "react";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
).replace(/\/$/, "");

type ReviewHunk = {
  id: string | number;
  file_path?: string;
  header?: string;
  content?: string;
  [key: string]: unknown;
};

export default function Feature() {
  const router = useRouter();

  const activeWorkspace = useQuery(api.workspaces.getActiveWorkspace);

  useEffect(() => {
    if (activeWorkspace === null) {
      router.replace("/workspaces/new");
    }
  }, [activeWorkspace, router]);

  const [loading, setLoading] = useState(false);

  const [result, setResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [model, setModel] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [diff, setDiff] = useState<string | null>(null);
  const [events, setEvents] = useState<any[]>([]);
  const [changedFiles, setChangedFiles] = useState<any[]>([]);
  const [stopping, setStopping] = useState(false);

  // Keep the job ID available after executeTask finishes.
  // Hunk review happens after execution pauses for approval.
  const jobIdRef = useRef<string | null>(null);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);

  const stopRequestedRef = useRef(false);

  const [hunks, setHunks] = useState<ReviewHunk[]>([]);

  const [acceptedHunks, setAcceptedHunks] = useState<Set<string | number>>(
    () => new Set(),
  );

  const [applyingHunks, setApplyingHunks] = useState(false);

  const latestEvent = events[events.length - 1];
  const activeStage = getPipelineStage(latestEvent);

  function toggleHunk(hunkId: string | number) {
    setAcceptedHunks((previous) => {
      const next = new Set(previous);

      if (next.has(hunkId)) {
        next.delete(hunkId);
      } else {
        next.add(hunkId);
      }

      return next;
    });
  }

  function acceptAllHunks() {
    setAcceptedHunks(new Set(hunks.map((hunk) => hunk.id)));
  }

  function rejectAllHunks() {
    setAcceptedHunks(new Set());
  }

  /**
   * Load the hunks produced by the backend for the active job.
   * Call this when the job enters awaiting_hunk_review,
   * not on every render or polling update.
   */
  async function loadHunks(currentJobId: string) {
    const response = await fetch(
      `${API_URL}/api/run/${encodeURIComponent(currentJobId)}/hunks`,
      {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
        cache: "no-store",
      },
    );

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        data.detail || data.error || "Failed to load review hunks.",
      );
    }

    if (!Array.isArray(data.hunks)) {
      throw new Error("The backend returned an invalid hunk response.");
    }

    // Normalize IDs to strings so they match the API's list[str].
    const nextHunks: ReviewHunk[] = data.hunks.map((hunk: any) => ({
      ...hunk,
      id: String(hunk.id ?? ""),
    }));

    const ids = nextHunks.map((hunk) => hunk.id);

    if (
      nextHunks.some((hunk) => !String(hunk.id).trim()) ||
      new Set(ids).size !== ids.length
    ) {
      throw new Error("Review hunks contain missing or duplicate IDs.");
    }

    setHunks(nextHunks);
    setAcceptedHunks(new Set());
  }

  /**
   * Submit only the selected hunks to FastAPI.
   * The backend should validate these IDs against the saved review patch.
   */
  async function applySelectedHunks() {
    if (applyingHunks) {
      return;
    }

    if (acceptedHunks.size === 0) {
      setError("Please accept at least one hunk to apply.");
      return;
    }

    const jobId = activeJobId || jobIdRef.current;

    if (!jobId) {
      setError("No active job found. Please run the task again.");
      return;
    }

    setApplyingHunks(true);
    setError(null);

    try {
      const response = await fetch(
        `${API_URL}/api/run/${encodeURIComponent(jobId)}/apply-hunks`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({
            accepted_hunks: Array.from(acceptedHunks).map((id) => String(id)),
          }),
        },
      );

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          data.detail || data.error || "Failed to apply the selected hunks.",
        );
      }

      if (data.success === false) {
        throw new Error(
          data.error ||
            data.message ||
            "The backend could not apply the selected hunks.",
        );
      }

      // Refresh the visible execution details from the response
      // when the backend includes them.
      if (typeof data.diff === "string") {
        setDiff(data.diff);
      }

      if (Array.isArray(data.changed_files)) {
        setChangedFiles(data.changed_files);
      } else if (Array.isArray(data.changedFiles)) {
        setChangedFiles(data.changedFiles);
      }

      if (data.model) {
        setModel(data.model);
      }

      const nextStatus = data.status || "completed";
      setStatus(nextStatus);

      if (nextStatus === "completed") {
        const prUrl = data.pr_url;

        const successMessage = prUrl
          ? `Selected changes applied successfully. Pull request: ${prUrl}`
          : data.message ||
            "Selected changes applied and final verification completed.";

        setResult(successMessage);
        setHunks([]);
        setAcceptedHunks(new Set());
      } else {
        setResult(
          data.message || "The selected hunks were submitted for processing.",
        );
      }
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Failed to apply the selected hunks.";

      setError(message);
    } finally {
      setApplyingHunks(false);
    }
  }

  async function handleOpenIDE() {
    if (!activeWorkspace?.backendWorkspaceId) {
      setError("No active workspace is available.");
      return;
    }

    if (activeWorkspace.status !== "ready") {
      setError("Your workspace is still being prepared.");
      return;
    }

    router.push(`/workspace/${activeWorkspace.backendWorkspaceId}`);
  }

  async function handleExecute({
    task,
    githubIssueUrl,
  }: {
    repositoryUrl: string;
    task: string;
    githubIssueUrl: string;
  }) {
    if (
      !activeWorkspace?.backendWorkspaceId ||
      activeWorkspace.status !== "ready"
    ) {
      setError("Your workspace is not ready yet.");
      return;
    }

    if (!task.trim() && !githubIssueUrl.trim()) {
      setError("Please enter a task or GitHub issue.");
      return;
    }

    setLoading(true);
    setError(null);

    setEvents([]);
    setResult(null);
    setDiff(null);
    setModel(null);
    setStatus("queued");
    setChangedFiles([]);

    setHunks([]);
    setAcceptedHunks(new Set());
    setApplyingHunks(false);

    jobIdRef.current = null;
    setActiveJobId(null);

    stopRequestedRef.current = false;
    setStopping(false);

    const fullTask = [
      task.trim(),
      githubIssueUrl.trim()
        ? `GitHub issue to investigate: ${githubIssueUrl.trim()}`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    try {
      const data: any = await executeWorkspaceTask(
        activeWorkspace.backendWorkspaceId,
        fullTask,

        (event: any) => {
          setEvents((previous) => [...previous, event]);

          setStatus(event.stage);
        },

        (jobId: string) => {
          jobIdRef.current = jobId;
          setActiveJobId(jobId);

          if (stopRequestedRef.current) {
            stopJob(jobId).catch(() => {});
          }
        },
      );

      if (data.cancelled) {
        setStatus("cancelled");
        setResult("Execution stopped by user.");
        return;
      }

      setResult(
        typeof data.result === "string" ? data.result : data.message || null,
      );

      setModel(data.model || null);
      setStatus(data.status || "completed");
      setDiff(data.diff ?? null);

      setChangedFiles(
        Array.isArray(data.changedFiles) ? data.changedFiles : [],
      );

      if (data.status === "awaiting_hunk_review") {
        const currentJobId = data.jobId || jobIdRef.current;

        if (currentJobId) {
          await loadHunks(currentJobId);
        }
      }
    } catch (error: unknown) {
      setError(
        error instanceof Error ? error.message : "Autonomous execution failed.",
      );

      setStatus("failed");
    } finally {
      setLoading(false);
    }
  }

  async function handleStop() {
    if (!loading) {
      return;
    }

    stopRequestedRef.current = true;
    setStopping(true);

    const jobId = jobIdRef.current;

    // Job ID not known yet: onJobCreated will stop it.
    if (!jobId) {
      return;
    }

    try {
      await stopJob(jobId);
    } catch (error: any) {
      stopRequestedRef.current = false;
      setStopping(false);

      setError(error?.message || "Failed to stop execution.");
    }
  }

  if (activeWorkspace === undefined) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#050505] text-zinc-100">
  {/* Ambient background */}
  <div className="pointer-events-none absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-500/[0.07] blur-[120px]" />

  <motion.div
    initial={{ opacity: 0, y: 15 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5 }}
    className="relative flex flex-col items-center"
  >
    {/* Loader */}
    <div className="relative mb-8 flex h-14 w-14 items-center justify-center">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{
          duration: 1.8,
          repeat: Infinity,
          ease: "linear",
        }}
        className="absolute inset-0 rounded-full border-[2px] border-zinc-800 border-t-emerald-400 border-r-emerald-400/30"
      />

      <motion.div
        animate={{ scale: [0.85, 1.15, 0.85], opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 2, repeat: Infinity }}
        className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.8)]"
      />
    </div>

    {/* Loading text */}
    <motion.p
      animate={{ opacity: [0.55, 1, 0.55] }}
      transition={{ duration: 2, repeat: Infinity }}
      className="text-sm font-medium tracking-wide text-zinc-200"
    >
      Preparing your workspace
    </motion.p>

    <p className="mt-2 text-xs text-zinc-500">
      Getting everything ready for you
    </p>

    {/* Progress animation */}
    <div className="mt-6 h-[2px] w-36 overflow-hidden rounded-full bg-zinc-800">
      <motion.div
        animate={{ x: ["-100%", "250%"] }}
        transition={{
          duration: 1.5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="h-full w-1/3 rounded-full bg-emerald-400"
      />
    </div>
  </motion.div>
</div>
    );
  }

  if (activeWorkspace && activeWorkspace.status !== "ready") {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#050505] text-zinc-100">
  {/* Ambient background */}
  <div className="pointer-events-none absolute left-1/2 top-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-500/[0.07] blur-[120px]" />

  <motion.div
    initial={{ opacity: 0, y: 15 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.5 }}
    className="relative flex flex-col items-center"
  >
    {/* Loader */}
    <div className="relative mb-8 flex h-14 w-14 items-center justify-center">
      <motion.div
        animate={{ rotate: 360 }}
        transition={{
          duration: 1.8,
          repeat: Infinity,
          ease: "linear",
        }}
        className="absolute inset-0 rounded-full border-[2px] border-zinc-800 border-t-emerald-400 border-r-emerald-400/30"
      />

      <motion.div
        animate={{ scale: [0.85, 1.15, 0.85], opacity: [0.5, 1, 0.5] }}
        transition={{ duration: 2, repeat: Infinity }}
        className="h-2.5 w-2.5 rounded-full bg-emerald-400 shadow-[0_0_18px_rgba(52,211,153,0.8)]"
      />
    </div>

    {/* Loading text */}
    <motion.p
      animate={{ opacity: [0.55, 1, 0.55] }}
      transition={{ duration: 2, repeat: Infinity }}
      className="text-sm font-medium tracking-wide text-zinc-200"
    >
      Preparing your workspace
    </motion.p>

    <p className="mt-2 text-xs text-zinc-500">
      Getting everything ready for you
    </p>

    {/* Progress animation */}
    <div className="mt-6 h-[2px] w-36 overflow-hidden rounded-full bg-zinc-800">
      <motion.div
        animate={{ x: ["-100%", "250%"] }}
        transition={{
          duration: 1.5,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="h-full w-1/3 rounded-full bg-emerald-400"
      />
    </div>
  </motion.div>
</div>
    );
  }

  if (!activeWorkspace) {
    return null;
  }

  return (
    <AppShell>
      <div
        className="
                relative
                min-h-[calc(100vh-64px)]
                overflow-hidden
            "
      >
        {/* Background grid */}
        <div
          className="
                    pointer-events-none
                    absolute
                    inset-0
                    bg-[linear-gradient(rgba(255,255,255,.018)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.018)_1px,transparent_1px)]
                    bg-size-[64px_64px]
                    opacity-40
                    mask-[linear-gradient(to_bottom,black,transparent_90%)]
                "
        />

        <div className="relative z-10">
          {/* Workspace heading */}
          <section
            className="
                        border-b
                        border-white/6
                        px-5
                        py-8
                        lg:px-8
                    "
          >
            <div className="mx-auto max-w-375">
              <div
                className="
                                flex
                                flex-col
                                justify-between
                                gap-5
                                md:flex-row
                                md:items-end
                            "
              >
                <div>
                  <div
                    className="
                                        flex
                                        items-center
                                        gap-2
                                        text-[10px]
                                        uppercase
                                        tracking-[0.2em]
                                        text-zinc-600
                                    "
                  >
                    <Activity size={11} />
                    Workspace
                  </div>

                  <h1
                    className="
                                        mt-2
                                        text-2xl
                                        font-medium
                                        tracking-tight
                                        text-zinc-100
                                    "
                  >
                    Autonomous engineering
                  </h1>

                  <p
                    className="
                                        mt-1.5
                                        max-w-xl
                                        text-sm
                                        leading-6
                                        text-zinc-600
                                    "
                  >
                    Give the agent a repository and an engineering objective.
                  </p>
                </div>

                {/* Metrics */}
                <div className="flex items-center gap-5">
                  <Metric
                    icon={<Cpu size={13} />}
                    label="Model"
                    value={model || "Not selected"}
                  />

                  <Metric
                    icon={<GitBranch size={13} />}
                    label="Run"
                    value={status || "Idle"}
                  />

                  <Metric
                    icon={<Clock3 size={13} />}
                    label="Status"
                    value={loading ? "Running" : "Ready"}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Task composer */}
          <section className="px-5 py-8 lg:px-8">
            <div className="mx-auto max-w-275">
              <RepositoryForm
                repositoryUrl={activeWorkspace?.repository?.htmlUrl || ""}
                onExecute={handleExecute}
                onOpenIDE={handleOpenIDE}
                loading={loading}
                onStop={handleStop}
                stopping={stopping}
              />

              {error && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="
                                        mt-4
                                        rounded-xl
                                        border
                                        border-red-500/20
                                        bg-red-500/5
                                        px-4
                                        py-3
                                        text-xs
                                        text-red-400
                                    "
                >
                  {error}
                </motion.div>
              )}
            </div>
          </section>

          {/* Execution workspace */}
          <section
            className="
                        border-t
                        border-white/6
                        px-5
                        py-8
                        lg:px-8
                    "
          >
            <div className="mx-auto max-w-375">
              <div
                className="
                                mb-4
                                flex
                                items-center
                                justify-between
                            "
              >
                <div>
                  <div
                    className="
                                        text-xs
                                        font-medium
                                        text-zinc-300
                                    "
                  >
                    Agent execution
                  </div>

                  <div
                    className="
                                        mt-1
                                        text-[10px]
                                        text-zinc-700
                                    "
                  >
                    Live engineering workspace
                  </div>
                </div>
              </div>

              <AgentPipeline activeStage={activeStage} />

              <div
                className="
                                mt-4
                                grid
                                gap-4
                                lg:grid-cols-[minmax(0,1fr)_380px]
                            "
              >
                <AgentTerminal
                  result={result}
                  loading={loading}
                  events={events as never[]}
                />

                <FileChanges
                  diff={diff}
                  files={changedFiles as never[]}
                  hunks={hunks as never[]}
                  acceptedHunks={acceptedHunks}
                  onToggle={toggleHunk}
                  onAcceptAll={acceptAllHunks}
                  onRejectAll={rejectAllHunks}
                  onApply={applySelectedHunks}
                  applying={applyingHunks}
                />
              </div>
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}

function getPipelineStage(event: any) {
  if (!event) {
    return "analyze";
  }

  if (event.stage === "repository" || event.stage === "analysis") {
    return "analyze";
  }

  if (event.stage === "implementation") {
    return "build";
  }

  if (event.stage === "verification") {
    return "test";
  }

  if (event.stage === "review" || event.stage === "execution") {
    return "ship";
  }

  return "analyze";
}

function Metric({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div
      className="
            hidden
            items-center
            gap-2
            sm:flex
        "
    >
      <div className="text-zinc-700">{icon}</div>

      <div>
        <div
          className="
                    text-[8px]
                    uppercase
                    tracking-wider
                    text-zinc-700
                "
        >
          {label}
        </div>

        <div
          className="
                    mt-0.5
                    max-w-32.5
                    truncate
                    text-[10px]
                    text-zinc-500
                "
        >
          {value}
        </div>
      </div>
    </div>
  );
}
