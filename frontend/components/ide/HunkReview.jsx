"use client";

import { CheckCheck, Check, X, GitPullRequest, Loader2 } from "lucide-react";

function getFilePath(hunk) {
    return (
        hunk.file_path ||
        hunk.filePath ||
        hunk.path ||
        hunk.file?.path ||
        hunk.file ||
        "Unknown file"
    );
}

function getHunkHeader(hunk) {
    return (
        hunk.header ||
        hunk.hunk_header ||
        hunk.hunkHeader ||
        hunk.range ||
        (
            hunk.old_start !== undefined &&
            hunk.new_start !== undefined
                ? `@@ -${hunk.old_start},${hunk.old_count ?? 0} +${hunk.new_start},${hunk.new_count ?? 0} @@`
                : "Code changes"
        )
    );
}

function getHunkContent(hunk) {
    const content =
        hunk.diff ??
        hunk.patch ??
        hunk.content ??
        hunk.lines;

    if (Array.isArray(content)) {
        return content
            .map((line) => {
                if (typeof line === "string") return line;

                return (
                    line.content ??
                    line.text ??
                    line.value ??
                    ""
                );
            })
            .join("\n");
    }

    return typeof content === "string" ? content : "";
}

function getLineClass(line) {
    if (line.startsWith("+") && !line.startsWith("+++")) {
        return "bg-emerald-500/[0.08] text-emerald-300";
    }

    if (line.startsWith("-") && !line.startsWith("---")) {
        return "bg-red-500/[0.08] text-red-300";
    }

    if (line.startsWith("@@")) {
        return "text-sky-400";
    }

    return "text-zinc-400";
}

export default function HunkReview({
    hunks = [],
    acceptedHunks = new Set(),
    onToggle,
    onAcceptAll,
    onRejectAll,
    onApply,
    applying = false,
}) {
    const acceptedCount = hunks.filter(
        (hunk) => acceptedHunks.has(hunk.id)
    ).length;

    const canApply =
        acceptedCount > 0 &&
        !applying;

    return (
        <section className="
            overflow-hidden
            rounded-2xl
            border
            border-white/8
            bg-[#0c0c0f]
            text-white
        ">
            {/* Header */}
            <div className="
                flex flex-wrap
                items-center
                justify-between
                gap-4
                border-b
                border-white/[0.07]
                px-5 py-4
            ">
                <div>
                    <h2 className="text-sm font-medium">
                        Review changes
                    </h2>

                    <p className="mt-1 text-xs text-zinc-500">
                        Changes require your approval before applying.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={onAcceptAll}
                        disabled={hunks.length === 0 || applying}
                        className="
                            flex items-center gap-2
                            rounded-lg border
                            border-emerald-500/20
                            bg-emerald-500/8
                            px-3 py-2
                            text-xs text-emerald-300
                            transition hover:bg-emerald-500/15
                            disabled:cursor-not-allowed
                            disabled:opacity-40
                        "
                    >
                        <CheckCheck size={14} />
                        Accept all
                    </button>

                    <button
                        type="button"
                        onClick={onRejectAll}
                        disabled={hunks.length === 0 || applying}
                        className="
                            flex items-center gap-2
                            rounded-lg border
                            border-white/8
                            bg-white/3
                            px-3 py-2
                            text-xs text-zinc-400
                            transition hover:bg-white/[0.07]
                            hover:text-white
                            disabled:cursor-not-allowed
                            disabled:opacity-40
                        "
                    >
                        <X size={14} />
                        Reject all
                    </button>
                </div>
            </div>

            {/* Hunk list */}
            <div className="space-y-4 p-4">
                {hunks.length === 0 ? (
                    <div className="
                        rounded-xl border border-dashed border-white/10 px-5 py-10 text-center
                    ">
                        <p className="text-sm text-zinc-400">
                            No reviewable changes found.
                        </p>

                        <p className="mx-auto mt-2 max-w-sm text-xs text-zinc-500">
                            The AI team did not leave any file changes to review, or the run is no longer on the server. Use Discard run below to send the task back to Todo, then add more detail and run it again.
                        </p>
                    </div>
                ) : (
                    hunks.map((hunk) => {
                        const accepted = acceptedHunks.has(hunk.id);
                        const content = getHunkContent(hunk);

                        return (
                            <article
                                key={hunk.id}
                                className={`
                                    overflow-hidden rounded-xl border
                                    ${
                                        accepted
                                            ? "border-emerald-500/25"
                                            : "border-white/8"
                                    }
                                    bg-black/20
                                `}
                            >
                                {/* File and approval status */}
                                <div className="
                                    flex flex-wrap
                                    items-center
                                    justify-between
                                    gap-3
                                    border-b border-white/6
                                    px-4 py-3
                                ">
                                    <div className="min-w-0">
                                        <div className="
                                            break-all font-mono
                                            text-xs text-zinc-300
                                        ">
                                            {getFilePath(hunk)}
                                        </div>

                                        <div className="
                                            mt-1 font-mono
                                            text-[11px] text-sky-400/80
                                        ">
                                            {getHunkHeader(hunk)}
                                        </div>
                                    </div>

                                    <span className={`
                                        rounded-md px-2 py-1
                                        text-[10px] uppercase tracking-wider
                                        ${
                                            accepted
                                                ? "bg-emerald-500/10 text-emerald-400"
                                                : "bg-zinc-500/10 text-zinc-500"
                                        }
                                    `}>
                                        {accepted ? "Accepted" : "Pending"}
                                    </span>
                                </div>

                                {/* Diff content */}
                                <pre className="
                                    max-h-90
                                    overflow-auto
                                    whitespace-pre
                                    font-mono
                                    text-[11px]
                                    leading-6
                                ">
                                    {content ? (
                                        content.split("\n").map(
                                            (line, index) => (
                                                <div
                                                    key={index}
                                                    className={`
                                                        min-h-6
                                                        px-4
                                                        ${getLineClass(line)}
                                                    `}
                                                >
                                                    {line || " "}
                                                </div>
                                            )
                                        )
                                    ) : (
                                        <div className="px-4 py-5 text-zinc-600">
                                            No diff content was provided for
                                            this hunk.
                                        </div>
                                    )}
                                </pre>

                                {/* Individual approval */}
                                <div className="
                                    flex justify-end
                                    border-t border-white/6
                                    px-4 py-3
                                ">
                                    <button
                                        type="button"
                                        onClick={() => onToggle(hunk.id)}
                                        disabled={applying}
                                        className={`
                                            flex items-center gap-2
                                            rounded-lg border
                                            px-3 py-2
                                            text-xs font-medium
                                            transition
                                            disabled:cursor-not-allowed
                                            disabled:opacity-40
                                            ${
                                                accepted
                                                    ? "border-red-500/20 bg-red-500/[0.07] text-red-300 hover:bg-red-500/[0.14]"
                                                    : "border-emerald-500/20 bg-emerald-500/8 text-emerald-300 hover:bg-emerald-500/15"
                                            }
                                        `}
                                    >
                                        {accepted ? (
                                            <>
                                                <X size={13} />
                                                Reject
                                            </>
                                        ) : (
                                            <>
                                                <Check size={13} />
                                                Accept
                                            </>
                                        )}
                                    </button>
                                </div>
                            </article>
                        );
                    })
                )}
            </div>

            {/* Footer and apply action */}
            <div className="
                flex flex-col gap-4
                border-t border-white/[0.07]
                bg-white/1.5
                px-5 py-4
                sm:flex-row sm:items-center sm:justify-between
            ">
                <div>
                    <p className="text-sm text-zinc-300">
                        {acceptedCount} of {hunks.length} hunks accepted
                    </p>

                    <p className="mt-1 text-xs text-zinc-600">
                        Only approved changes should be applied.
                    </p>
                </div>

                <button
                    type="button"
                    onClick={onApply}
                    disabled={!canApply}
                    className="
                        flex items-center justify-center gap-2
                        rounded-xl bg-white
                        px-4 py-3
                        text-xs font-semibold text-black
                        transition hover:bg-zinc-200
                        disabled:cursor-not-allowed
                        disabled:opacity-40
                    "
                >
                    {applying ? (
                        <Loader2
                            size={15}
                            className="animate-spin"
                        />
                    ) : (
                        <GitPullRequest size={15} />
                    )}

                    {applying
                        ? "Applying changes..."
                        : "Apply selected changes & create PR"}
                </button>
            </div>
        </section>
    );
}