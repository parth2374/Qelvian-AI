// "use client";

// import { motion } from "framer-motion";
// import {
//     FileCode2,
//     FilePlus2,
//     FileDiff
// } from "lucide-react";


// export default function FileChanges({
//     diff,
//     files = []
// }) {


//     return (

//         <section className="
//             rounded-2xl
//             border
//             border-white/[0.08]
//             bg-white/[0.02]
//         ">

//             <div className="
//                 flex
//                 items-center
//                 justify-between
//                 border-b
//                 border-white/[0.06]
//                 px-5
//                 py-4
//             ">

//                 <div>

//                     <h2 className="
//                         text-xs
//                         font-medium
//                         uppercase
//                         tracking-wider
//                         text-zinc-400
//                     ">
//                         Changed files
//                     </h2>

//                     <p className="
//                         mt-1
//                         text-[10px]
//                         text-zinc-700
//                     ">
//                         Workspace modifications
//                     </p>

//                 </div>


//                 <FileDiff
//                     size={15}
//                     className="text-zinc-700"
//                 />

//             </div>


//             <div className="divide-y divide-white/[0.04]">

//                 {files.map((file, index) => {

//                     const type =
//                         file.status === "??" ||
//                         file.status === "A"
//                             ? "added"
//                             : file.status === "D"
//                                 ? "deleted"
//                                 : "modified";

//                     return (

//                         <motion.div
//                             key={`${file.path}-${index}`}

//                             initial={{
//                                 opacity: 0,
//                                 x: -10
//                             }}

//                             animate={{
//                                 opacity: 1,
//                                 x: 0
//                             }}

//                             transition={{
//                                 delay: index * 0.05
//                             }}

//                             className="
//                                 flex
//                                 items-center
//                                 gap-3
//                                 px-5
//                                 py-4
//                             "
//                         >

//                             {type === "added" ? (

//                                 <FilePlus2
//                                     size={15}
//                                     className="text-emerald-500"
//                                 />

//                             ) : (

//                                 <FileCode2
//                                     size={15}
//                                     className="text-amber-500"
//                                 />

//                             )}

//                             <span className="
//                                 flex-1
//                                 font-mono
//                                 text-xs
//                                 text-zinc-400
//                             ">
//                                 {file.path}
//                             </span>

//                             <span className={`
//                                 text-[10px]
//                                 uppercase
//                                 ${
//                                     type === "added"
//                                         ? "text-emerald-600"
//                                         : type === "deleted"
//                                             ? "text-red-600"
//                                             : "text-amber-600"
//                                 }
//                             `}>
//                                 {type}
//                             </span>

//                         </motion.div>

//                     );

//                 })}

//             </div>


//             {diff && (

//                 <details className="
//                     border-t
//                     border-white/[0.06]
//                     p-5
//                 ">

//                     <summary className="
//                         cursor-pointer
//                         text-xs
//                         text-zinc-500
//                         hover:text-white
//                     ">
//                         View raw git diff
//                     </summary>


//                     <pre className="
//                         mt-4
//                         max-h-[400px]
//                         overflow-auto
//                         whitespace-pre-wrap
//                         rounded-lg
//                         bg-black
//                         p-4
//                         font-mono
//                         text-[11px]
//                         leading-5
//                         text-zinc-500
//                     ">
//                         {diff}
//                     </pre>

//                 </details>

//             )}

//         </section>

//     );

// }

"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import {
    FileCode2,
    FilePlus2,
    FileDiff,
    GitPullRequest,
} from "lucide-react";

import HunkReview from "./ide/HunkReview";

export default function FileChanges({
    diff,
    files = [],
    hunks = [],
    acceptedHunks = new Set(),
    onToggle,
    onAcceptAll,
    onRejectAll,
    onApply,
    applying = false,
}) {
    const [reviewOpen, setReviewOpen] = useState(false);

    return (
        <section className="
            overflow-hidden
            rounded-2xl
            border border-white/[0.08]
            bg-white/[0.02]
        ">
            {/* Header */}
            <div className="
                flex flex-wrap items-center
                justify-between gap-4
                border-b border-white/[0.06]
                px-5 py-4
            ">
                <div>
                    <h2 className="
                        text-xs font-medium uppercase
                        tracking-wider text-zinc-400
                    ">
                        Changed files
                    </h2>

                    <p className="mt-1 text-[10px] text-zinc-600">
                        Workspace modifications
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <FileDiff
                        size={15}
                        className="text-zinc-700"
                    />

                    <button
                        type="button"
                        onClick={() => setReviewOpen((open) => !open)}
                        className="
                            flex items-center gap-2
                            rounded-lg border
                            border-emerald-500/20
                            bg-emerald-500/[0.07]
                            px-3 py-2
                            text-xs text-emerald-300
                            transition hover:bg-emerald-500/[0.14]
                        "
                    >
                        <GitPullRequest size={14} />

                        {reviewOpen
                            ? "Close review"
                            : "Review changes"}
                    </button>
                </div>
            </div>

            {/* Existing changed-files list */}
            <div className="divide-y divide-white/[0.04]">
                {files.length === 0 ? (
                    <p className="px-5 py-6 text-xs text-zinc-600">
                        No changed files to display.
                    </p>
                ) : (
                    files.map((file, index) => {
                        const type =
                            file.status === "??" ||
                            file.status === "A"
                                ? "added"
                                : file.status === "D"
                                    ? "deleted"
                                    : "modified";

                        return (
                            <motion.div
                                key={`${file.path}-${index}`}
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: index * 0.05 }}
                                className="
                                    flex items-center gap-3
                                    px-5 py-4
                                "
                            >
                                {type === "added" ? (
                                    <FilePlus2
                                        size={15}
                                        className="text-emerald-500"
                                    />
                                ) : (
                                    <FileCode2
                                        size={15}
                                        className={
                                            type === "deleted"
                                                ? "text-red-500"
                                                : "text-amber-500"
                                        }
                                    />
                                )}

                                <span className="
                                    flex-1 break-all font-mono
                                    text-xs text-zinc-400
                                ">
                                    {file.path}
                                </span>

                                <span className={`
                                    text-[10px] uppercase
                                    ${
                                        type === "added"
                                            ? "text-emerald-600"
                                            : type === "deleted"
                                                ? "text-red-600"
                                                : "text-amber-600"
                                    }
                                `}>
                                    {type}
                                </span>
                            </motion.div>
                        );
                    })
                )}
            </div>

            {/* New hunk review section */}
            {reviewOpen && (
                <div className="
                    border-t border-white/[0.06]
                    p-4
                ">
                    <HunkReview
                        hunks={hunks}
                        acceptedHunks={acceptedHunks}
                        onToggle={onToggle}
                        onAcceptAll={onAcceptAll}
                        onRejectAll={onRejectAll}
                        onApply={onApply}
                        applying={applying}
                    />
                </div>
            )}

            {/* Preserve access to the original raw diff */}
            {diff && (
                <details className="
                    border-t border-white/[0.06]
                    p-5
                ">
                    <summary className="
                        cursor-pointer text-xs
                        text-zinc-500 hover:text-white
                    ">
                        View raw git diff
                    </summary>

                    <pre className="
                        mt-4 max-h-[400px]
                        overflow-auto whitespace-pre-wrap
                        rounded-lg bg-black p-4
                        font-mono text-[11px]
                        leading-5 text-zinc-500
                    ">
                        {diff}
                    </pre>
                </details>
            )}
        </section>
    );
}