// "use client";

// import { useState } from "react";
// import { motion } from "framer-motion";
// import {
//     Activity,
//     ArrowUpRight,
//     Square,
//     Sparkles,
//     Terminal,
//     WandSparkles,
//     GitPullRequest
// } from "lucide-react";

// export default function RepositoryForm({
//     onExecute,
//     loading,
//     onOpenIDE,
//     onStop,
//     stopping
// }) {

//     const [repositoryUrl, setRepositoryUrl] =
//         useState("");

//     const [task, setTask] =
//         useState("");

//     const [githubIssueUrl, setGithubIssueUrl] = useState("");

//     function submit(event) {
//         event.preventDefault();

//         const cleanRepositoryUrl = repositoryUrl.trim();
//         const cleanTask = task.trim();
//         const cleanIssueUrl = githubIssueUrl.trim();

//         if (
//             !cleanRepositoryUrl ||
//             (!cleanTask && !cleanIssueUrl)
//         ) {
//             return;
//         }

//         onExecute({
//             repositoryUrl: cleanRepositoryUrl,
//             task: cleanTask,
//             githubIssueUrl: cleanIssueUrl,
//         });
//     }

//     return (

//         <motion.form
//             onSubmit={submit}

//             initial={{
//                 opacity: 0,
//                 y: 30
//             }}

//             animate={{
//                 opacity: 1,
//                 y: 0
//             }}

//             transition={{
//                 delay: 0.15,
//                 duration: 0.7
//             }}

//             className="
//                 relative
//                 overflow-hidden
//                 rounded-3xl
//                 border
//                 border-white/[0.09]
//                 bg-white/[0.025]
//                 shadow-[0_30px_100px_rgba(0,0,0,0.5)]
//                 backdrop-blur-2xl
//             "
//         >

//             {/* Top glow */}

//             <div className="
//                 pointer-events-none
//                 absolute
//                 -top-32
//                 left-1/2
//                 h-64
//                 w-96
//                 -translate-x-1/2
//                 rounded-full
//                 bg-indigo-500/[0.08]
//                 blur-3xl
//             " />

//             <div className="relative p-7 md:p-9">

//                 {/* Header */}

//                 <div className="
//                     mb-8
//                     flex
//                     items-center
//                     gap-3
//                 ">

//                     <div className="
//                         flex
//                         h-10
//                         w-10
//                         items-center
//                         justify-center
//                         rounded-xl
//                         border
//                         border-white/10
//                         bg-white/[0.05]
//                     ">

//                         <WandSparkles
//                             size={17}
//                         />

//                     </div>

//                     <div>

//                         <div className="
//                             text-sm
//                             font-medium
//                             text-white
//                         ">
//                             New engineering task
//                         </div>

//                         <div className="
//                             text-xs
//                             text-zinc-600
//                         ">
//                             Give the agent a repository and intent
//                         </div>

//                     </div>

//                 </div>

//                 {/* Repository */}

//                 <label className="
//                     mb-2
//                     block
//                     text-xs
//                     font-medium
//                     uppercase
//                     tracking-wider
//                     text-zinc-600
//                 ">
//                     Repository
//                 </label>

//                 <div className="
//                     group
//                     flex
//                     items-center
//                     gap-3
//                     rounded-xl
//                     border
//                     border-white/[0.07]
//                     bg-black/30
//                     px-4
//                     transition
//                     focus-within:border-white/20
//                 ">

//                     <Activity
//                         size={17}
//                         className="
//                             shrink-0
//                             text-zinc-600
//                             transition
//                             group-focus-within:text-white
//                         "
//                     />

//                     <input
//                         value={repositoryUrl}
//                         onChange={(e) =>
//                             setRepositoryUrl(e.target.value)
//                         }

//                         placeholder="https://github.com/username/repository"

//                         className="
//                             h-14
//                             w-full
//                             bg-transparent
//                             text-sm
//                             text-white
//                             outline-none
//                             placeholder:text-zinc-700
//                         "
//                     />

//                 </div>

//                 {/* Task */}

//                 <label className="
//                     mb-2
//                     mt-7
//                     block
//                     text-xs
//                     font-medium
//                     uppercase
//                     tracking-wider
//                     text-zinc-600
//                 ">
//                     What should the agent build?
//                 </label>

//                 <textarea
//                     value={task}
//                     onChange={(e) =>
//                         setTask(e.target.value)
//                     }

//                     placeholder="
// Describe the outcome you want. The agent will determine the implementation...
// "

//                     rows={7}

//                     className="
//                         w-full
//                         resize-none
//                         rounded-xl
//                         border
//                         border-white/[0.07]
//                         bg-black/30
//                         p-4
//                         text-sm
//                         leading-6
//                         text-white
//                         outline-none
//                         transition
//                         placeholder:text-zinc-700
//                         focus:border-white/20
//                     "
//                 />

//                 <div className="my-7 flex items-center gap-4">
//                     <div className="h-px flex-1 bg-white/[0.08]" />

//                     <span className="
//                         text-[10px] font-medium
//                         uppercase tracking-[0.2em]
//                         text-zinc-600
//                     ">
//                         OR
//                     </span>

//                     <div className="h-px flex-1 bg-white/[0.08]" />
//                 </div>

//                 {/* GitHub Issue */}
//                 <label
//                     htmlFor="github-issue-url"
//                     className="
//                         mb-2 block text-xs
//                         font-medium uppercase
//                         tracking-wider text-zinc-600
//                     "
//                 >
//                     GitHub Issue
//                     <span className="ml-2 normal-case tracking-normal text-zinc-700">
//                         (Optional)
//                     </span>
//                 </label>

//                 <div className="
//                     group flex items-center gap-3
//                     rounded-xl border border-white/[0.07]
//                     bg-black/30 px-4 transition
//                     focus-within:border-white/20
//                 ">
//                     <GitPullRequest
//                         size={17}
//                         className="
//                             shrink-0 text-zinc-600
//                             transition
//                             group-focus-within:text-white
//                         "
//                     />

//                     <input
//                         id="github-issue-url"
//                         type="url"
//                         value={githubIssueUrl}
//                         onChange={(e) => setGithubIssueUrl(e.target.value)}
//                         placeholder="https://github.com/owner/repo/issues/123"
//                         className="
//                             h-14 w-full bg-transparent
//                             text-sm text-white outline-none
//                             placeholder:text-zinc-700
//                         "
//                     />
//                 </div>

//                 <p className="mt-2 text-[11px] leading-5 text-zinc-600">
//                     Provide a GitHub issue instead of writing a task.
//                     The agent will use the issue details to understand the work.
//                 </p>

//                 {/* Footer */}

//                 <div className="
//                     mt-6
//                     flex
//                     items-center
//                     justify-between
//                     gap-4
//                 ">

//                     <div className="
//                         hidden
//                         items-center
//                         gap-2
//                         text-xs
//                         text-zinc-600
//                         sm:flex
//                     ">

//                         <Sparkles size={13} />

//                         Autonomous execution

//                     </div>

//                     <motion.button

//                         type="submit"

//                         disabled={
//                             loading ||
//                             !repositoryUrl.trim() ||
//                             (!task.trim() && !githubIssueUrl.trim())
//                         }

//                         whileHover={{
//                             scale: loading ? 1 : 1.02
//                         }}

//                         whileTap={{
//                             scale: loading ? 1 : 0.98
//                         }}

//                         className="
//                             group
//                             ml-auto
//                             flex
//                             items-center
//                             gap-3
//                             rounded-xl
//                             bg-white
//                             px-5
//                             py-3
//                             text-sm
//                             font-medium
//                             text-black
//                             shadow-[0_10px_40px_rgba(255,255,255,0.08)]
//                             transition
//                             hover:bg-zinc-200
//                             disabled:cursor-not-allowed
//                             disabled:opacity-50
//                         "
//                     >

//                         {loading
//                             ? "Agent working..."
//                             : "Deploy agent"
//                         }

//                         {!loading && (
//                             <ArrowUpRight
//                                 size={16}
//                                 className="
//                                     transition
//                                     group-hover:translate-x-0.5
//                                     group-hover:-translate-y-0.5
//                                 "
//                             />
//                         )}

//                     </motion.button>

//                     {loading && onStop && (

//                         <button
//                             type="button"
//                             onClick={onStop}
//                             disabled={stopping}
//                             className="
//                                 flex
//                                 items-center
//                                 gap-2
//                                 rounded-xl
//                                 border
//                                 border-red-500/30
//                                 bg-red-500/10
//                                 px-5
//                                 py-3
//                                 text-sm
//                                 font-medium
//                                 text-red-400
//                                 transition
//                                 hover:bg-red-500/20
//                                 hover:text-red-300
//                                 disabled:cursor-not-allowed
//                                 disabled:opacity-50
//                             "
//                         >
//                             <Square
//                                 size={14}
//                                 className="fill-current"
//                             />

//                             {stopping ? "Stopping..." : "Stop"}
//                         </button>

//                     )}

//                     {repositoryUrl.trim() && onOpenIDE && (

//                         <button
//                             type="button"
//                             disabled={loading}
//                             onClick={() =>
//                                 onOpenIDE(
//                                     repositoryUrl
//                                 )
//                             }
//                             className="
//                                 flex
//                                 items-center
//                                 gap-2
//                                 rounded-xl
//                                 border
//                                 border-white/[0.08]
//                                 bg-white/[0.03]
//                                 px-5
//                                 py-3
//                                 text-sm
//                                 font-medium
//                                 text-zinc-300
//                                 transition
//                                 hover:bg-white/[0.07]
//                                 hover:text-white
//                                 disabled:cursor-not-allowed
//                                 disabled:opacity-40
//                             "
//                         >

//                             <Terminal
//                                 size={15}
//                             />

//                             Open IDE

//                         </button>

//                     )}

//                 </div>

//             </div>

//         </motion.form>

//     );

// }

"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  ArrowUpRight,
  Square,
  Sparkles,
  Terminal,
  WandSparkles,
  GitPullRequest,
} from "lucide-react";

export default function RepositoryForm({
  repositoryUrl,
  onExecute,
  loading,
  onOpenIDE,
  onStop,
  stopping,
}) {
  const [task, setTask] = useState("");

  const [githubIssueUrl, setGithubIssueUrl] = useState("");

  function submit(event) {
    event.preventDefault();

    const cleanTask = task.trim();
    const cleanIssueUrl = githubIssueUrl.trim();

    if (!cleanTask && !cleanIssueUrl) {
      return;
    }

    onExecute({
      repositoryUrl,
      task: cleanTask,
      githubIssueUrl: cleanIssueUrl,
    });
  }

  return (
    <motion.form
      onSubmit={submit}

      initial={{
        opacity: 0,
        y: 30,
      }}

      animate={{
        opacity: 1,
        y: 0,
      }}

      transition={{
        delay: 0.15,
        duration: 0.7,
      }}

      className="
                relative
                overflow-hidden
                rounded-3xl
                border
                border-white/[0.09]
                bg-white/[0.025]
                shadow-[0_30px_100px_rgba(0,0,0,0.5)]
                backdrop-blur-2xl
            "
    >
      {/* Top glow */}

      <div
        className="
                pointer-events-none
                absolute
                -top-32
                left-1/2
                h-64
                w-96
                -translate-x-1/2
                rounded-full
                bg-indigo-500/[0.08]
                blur-3xl
            "
      />

      <div className="relative p-7 md:p-9">
        {/* Header */}

        <div
          className="
                    mb-8
                    flex
                    items-center
                    gap-3
                "
        >
          <div
            className="
                        flex
                        h-10
                        w-10
                        items-center
                        justify-center
                        rounded-xl
                        border
                        border-white/10
                        bg-white/[0.05]
                    "
          >
            <WandSparkles size={17} />
          </div>

          <div>
            <div
              className="
                            text-sm
                            font-medium
                            text-white
                        "
            >
              New engineering task
            </div>

            <div
              className="
                            text-xs
                            text-zinc-600
                        "
            >
              Give the agent a repository and intent
            </div>
          </div>
        </div>

        {/* Repository */}

        <label
          className="
                    mb-2
                    block
                    text-xs
                    font-medium
                    uppercase
                    tracking-wider
                    text-zinc-600
                "
        >
          Repository
        </label>

        <div
          className="
                    group
                    flex
                    items-center
                    gap-3
                    rounded-xl
                    border
                    border-white/[0.07]
                    bg-black/30
                    px-4
                    transition
                    focus-within:border-white/20
                "
        >
          <Activity
            size={17}
            className="
                            shrink-0
                            text-zinc-600
                            transition
                            group-focus-within:text-white
                        "
          />

          <input
            value={repositoryUrl || ""}

            placeholder="Your selected GitHub repository"

            className="
                            h-14
                            w-full
                            bg-transparent
                            text-sm
                            text-white
                            outline-none
                            placeholder:text-zinc-700
                        "
          />
        </div>

        {/* Task */}

        <label
          className="
                    mb-2
                    mt-7
                    block
                    text-xs
                    font-medium
                    uppercase
                    tracking-wider
                    text-zinc-600
                "
        >
          What should the agent build?
        </label>

        <textarea
          value={task}
          onChange={(e) => setTask(e.target.value)}

          placeholder="
Describe the outcome you want. The agent will determine the implementation...
"

          rows={7}

          className="
                        w-full
                        resize-none
                        rounded-xl
                        border
                        border-white/[0.07]
                        bg-black/30
                        p-4
                        text-sm
                        leading-6
                        text-white
                        outline-none
                        transition
                        placeholder:text-zinc-700
                        focus:border-white/20
                    "
        />

        <div className="my-7 flex items-center gap-4">
          <div className="h-px flex-1 bg-white/[0.08]" />

          <span
            className="
                        text-[10px] font-medium
                        uppercase tracking-[0.2em]
                        text-zinc-600
                    "
          >
            OR
          </span>

          <div className="h-px flex-1 bg-white/[0.08]" />
        </div>

        {/* GitHub Issue */}
        <label
          htmlFor="github-issue-url"
          className="
                        mb-2 block text-xs
                        font-medium uppercase
                        tracking-wider text-zinc-600
                    "
        >
          GitHub Issue
          <span className="ml-2 normal-case tracking-normal text-zinc-700">
            (Optional)
          </span>
        </label>

        <div
          className="
                    group flex items-center gap-3
                    rounded-xl border border-white/[0.07]
                    bg-black/30 px-4 transition
                    focus-within:border-white/20
                "
        >
          <GitPullRequest
            size={17}
            className="
                            shrink-0 text-zinc-600
                            transition
                            group-focus-within:text-white
                        "
          />

          <input
            id="github-issue-url"
            type="url"
            value={githubIssueUrl}
            onChange={(e) => setGithubIssueUrl(e.target.value)}
            placeholder="https://github.com/owner/repo/issues/123"
            className="
                            h-14 w-full bg-transparent
                            text-sm text-white outline-none
                            placeholder:text-zinc-700
                        "
          />
        </div>

        <p className="mt-2 text-[11px] leading-5 text-zinc-600">
          Provide a GitHub issue instead of writing a task. The agent will use
          the issue details to understand the work.
        </p>

        {/* Footer */}

        <div
          className="
                    mt-6
                    flex
                    items-center
                    justify-between
                    gap-4
                "
        >
          <div
            className="
                        hidden
                        items-center
                        gap-2
                        text-xs
                        text-zinc-600
                        sm:flex
                    "
          >
            <Sparkles size={13} />
            Autonomous execution
          </div>

          <motion.button
            type="submit"

            disabled={
              loading ||
              !repositoryUrl.trim() ||
              (!task.trim() && !githubIssueUrl.trim())
            }

            whileHover={{
              scale: loading ? 1 : 1.02,
            }}

            whileTap={{
              scale: loading ? 1 : 0.98,
            }}

            className="
                            group
                            ml-auto
                            flex
                            items-center
                            gap-3
                            rounded-xl
                            bg-white
                            px-5
                            py-3
                            text-sm
                            font-medium
                            text-black
                            shadow-[0_10px_40px_rgba(255,255,255,0.08)]
                            transition
                            hover:bg-zinc-200
                            disabled:cursor-not-allowed
                            disabled:opacity-50
                        "
          >
            {loading ? "Agent working..." : "Deploy agent"}

            {!loading && (
              <ArrowUpRight
                size={16}
                className="
                                    transition
                                    group-hover:translate-x-0.5
                                    group-hover:-translate-y-0.5
                                "
              />
            )}
          </motion.button>

          {loading && onStop && (
            <button
              type="button"
              onClick={onStop}
              disabled={stopping}
              className="
                                flex
                                items-center
                                gap-2
                                rounded-xl
                                border
                                border-red-500/30
                                bg-red-500/10
                                px-5
                                py-3
                                text-sm
                                font-medium
                                text-red-400
                                transition
                                hover:bg-red-500/20
                                hover:text-red-300
                                disabled:cursor-not-allowed
                                disabled:opacity-50
                            "
            >
              <Square size={14} className="fill-current" />

              {stopping ? "Stopping..." : "Stop"}
            </button>
          )}

          {repositoryUrl.trim() && onOpenIDE && (
            <button
              type="button"
              disabled={loading}
              onClick={() => onOpenIDE()}
              className="
                                flex
                                items-center
                                gap-2
                                rounded-xl
                                border
                                border-white/[0.08]
                                bg-white/[0.03]
                                px-5
                                py-3
                                text-sm
                                font-medium
                                text-zinc-300
                                transition
                                hover:bg-white/[0.07]
                                hover:text-white
                                disabled:cursor-not-allowed
                                disabled:opacity-40
                            "
            >
              <Terminal size={15} />
              Open IDE
            </button>
          )}
        </div>
      </div>
    </motion.form>
  );
}