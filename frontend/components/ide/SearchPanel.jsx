"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
    ChevronRight,
    ChevronsDownUp,
    RefreshCw,
    Search,
    X,
} from "lucide-react";

import { searchWorkspace } from "@/lib/workspace";
import { useIdeStore } from "@/lib/ide-store";
import { fileIcon } from "./FileExplorer";

function escapeRegex(text) {
    return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildMatcher(query, caseSensitive, regex) {
    if (!query) return null;

    try {
        return new RegExp(
            regex ? query : escapeRegex(query),
            caseSensitive ? "g" : "gi"
        );
    } catch {
        return null;
    }
}

function highlight(text, matcher) {
    if (!matcher) return text;

    const parts = [];
    let last = 0;

    matcher.lastIndex = 0;

    let found = matcher.exec(text);

    while (found && parts.length < 40) {
        if (found[0] === "") {
            matcher.lastIndex += 1;
            found = matcher.exec(text);
            continue;
        }

        if (found.index > last) {
            parts.push(text.slice(last, found.index));
        }

        parts.push(
            <mark
                key={found.index}
                className="rounded-sm bg-amber-400/25 text-amber-200"
            >
                {found[0]}
            </mark>
        );

        last = found.index + found[0].length;
        found = matcher.exec(text);
    }

    if (last < text.length) parts.push(text.slice(last));

    return parts;
}

function splitPath(path) {
    const index = path.lastIndexOf("/");

    return {
        name: index === -1 ? path : path.slice(index + 1),
        dir: index === -1 ? "" : path.slice(0, index),
    };
}

export default function SearchPanel({ workspaceId }) {
    const fsVersion = useIdeStore(state => state.fsVersion);
    const searchFocus = useIdeStore(state => state.searchFocus);
    const openFile = useIdeStore(state => state.openFile);

    const [query, setQuery] = useState("");
    const [caseSensitive, setCaseSensitive] = useState(false);
    const [regex, setRegex] = useState(false);
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [collapsed, setCollapsed] = useState({});

    const inputRef = useRef(null);

    useEffect(() => {
        if (!searchFocus) return;

        const timer = setTimeout(() => {
            inputRef.current?.focus();
            inputRef.current?.select();
        }, 60);

        return () => clearTimeout(timer);
    }, [searchFocus]);

    useEffect(() => {
        if (!workspaceId) return;

        if (!query.trim()) {
            setData(null);
            setError(null);
            setLoading(false);
            return;
        }

        const controller = new AbortController();

        const timer = setTimeout(async () => {
            setLoading(true);

            try {
                const result = await searchWorkspace(workspaceId, query, {
                    caseSensitive,
                    regex,
                    signal: controller.signal,
                });

                setData(result);
                setError(null);
            } catch (failure) {
                if (failure?.name === "AbortError") return;

                setError(failure?.message || "Search failed.");
            } finally {
                if (!controller.signal.aborted) setLoading(false);
            }
        }, 300);

        return () => {
            clearTimeout(timer);
            controller.abort();
        };
    }, [workspaceId, query, caseSensitive, regex, fsVersion]);

    const matcher = useMemo(
        () => buildMatcher(query, caseSensitive, regex),
        [query, caseSensitive, regex]
    );

    const results = data?.results || [];
    const allCollapsed = results.length > 0 && results.every(item => collapsed[item.path]);

    function toggleAll() {
        setCollapsed(
            allCollapsed
                ? {}
                : Object.fromEntries(results.map(item => [item.path, true]))
        );
    }

    return (
        <div className="qv-panel flex h-full flex-col">

            <div className="qv-explorer-head justify-between">
                <span className="px-1.5 font-semibold">
                    Search
                </span>

                <div className="flex items-center gap-0.5">
                    <IconButton label="Refresh" onClick={() => useIdeStore.getState().refreshFiles()} disabled={!query.trim()}>
                        <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
                    </IconButton>
                    <IconButton label="Collapse all results" onClick={toggleAll} disabled={!results.length}>
                        <ChevronsDownUp size={13} />
                    </IconButton>
                    <IconButton label="Clear" onClick={() => setQuery("")} disabled={!query}>
                        <X size={13} />
                    </IconButton>
                </div>
            </div>

            <div className="px-3 pb-2">
                <div className="qv-field focus-within:border-sky-500/60">
                    <Search size={12} className="shrink-0 text-zinc-600" />

                    <input
                        ref={inputRef}
                        value={query}
                        onChange={event => setQuery(event.target.value)}
                        onKeyDown={event => event.key === "Escape" && setQuery("")}
                        placeholder="Search in files"
                        spellCheck={false}
                        className="qv-field-input"
                    />

                    <Toggle label="Match case" active={caseSensitive} onClick={() => setCaseSensitive(value => !value)}>
                        Aa
                    </Toggle>

                    <Toggle label="Use regular expression" active={regex} onClick={() => setRegex(value => !value)}>
                        .*
                    </Toggle>
                </div>

                <div className="mt-1.5 min-h-4 truncate text-(length:--ide-ui-sm) text-(--qv-muted)">
                    {error && <span className="text-red-400">{error}</span>}

                    {!error && data && query.trim() && (
                        <span>
                            {data.total} {data.total === 1 ? "result" : "results"} in {results.length} {results.length === 1 ? "file" : "files"}
                            {data.truncated ? " (limited)" : ""}
                        </span>
                    )}
                </div>
            </div>

            <div className="qv-scroll min-h-0 flex-1 overflow-y-auto pb-3">

                {!query.trim() && (
                    <EmptyHint title="Search the workspace" text="Type to search every file. Use Aa for case and .* for regex." />
                )}

                {query.trim() && data && !results.length && !error && !loading && (
                    <EmptyHint title="No results" text={`Nothing matched "${query}".`} />
                )}

                {results.map((file, index) => {
                    const { name, dir } = splitPath(file.path);
                    const [Icon, color] = fileIcon(name);
                    const isClosed = Boolean(collapsed[file.path]);

                    return (
                        <div key={file.path} className="qv-row" style={{ "--i": Math.min(index, 12) }}>

                            <button
                                type="button"
                                onClick={() => setCollapsed(value => ({ ...value, [file.path]: !value[file.path] }))}
                                className="group qv-tree-row pl-2 text-left hover:bg-(--qv-row-hover)"
                            >
                                <ChevronRight
                                    size={12}
                                    className={`shrink-0 text-zinc-500 transition-transform duration-150 ${isClosed ? "" : "rotate-90"}`}
                                />
                                <Icon size={13} className={`shrink-0 ${color}`} />
                                <span className="truncate">{name}</span>
                                <span className="qv-narrow-hide truncate text-(length:--ide-ui-sm) text-(--qv-text-dim)">{dir}</span>
                                <span className="ml-auto shrink-0 rounded-full bg-white/8 px-1.5 text-[10px] text-zinc-400">
                                    {file.matches.length}
                                </span>
                            </button>

                            <AnimatePresence initial={false}>
                                {!isClosed && (
                                    <motion.div
                                        initial={{ height: 0, opacity: 0 }}
                                        animate={{ height: "auto", opacity: 1 }}
                                        exit={{ height: 0, opacity: 0 }}
                                        transition={{ duration: 0.18, ease: "easeOut" }}
                                        className="overflow-hidden"
                                    >
                                        {file.matches.map(match => (
                                            <button
                                                key={`${match.line}:${match.column}`}
                                                type="button"
                                                onClick={() => openFile(file.path, { line: match.line, column: match.column })}
                                                className="qv-tree-row pl-8 text-left hover:bg-(--qv-row-selected)"
                                            >
                                                <span className="w-7 shrink-0 text-right font-mono text-(length:--ide-ui-sm) text-(--qv-text-dim)">
                                                    {match.line}
                                                </span>
                                                <span className="truncate font-mono text-(length:--ide-ui-sm) text-(--qv-muted)">
                                                    {highlight(match.text, matcher)}
                                                </span>
                                            </button>
                                        ))}
                                    </motion.div>
                                )}
                            </AnimatePresence>

                        </div>
                    );
                })}

            </div>
        </div>
    );
}

function IconButton({ label, onClick, disabled, children }) {
    return (
        <motion.button
            type="button"
            whileTap={{ scale: 0.88 }}
            onClick={onClick}
            disabled={disabled}
            title={label}
            aria-label={label}
            className="qv-btn qv-head-btn"
        >
            {children}
        </motion.button>
    );
}

function Toggle({ label, active, onClick, children }) {
    return (
        <button
            type="button"
            onClick={onClick}
            title={label}
            aria-label={label}
            aria-pressed={active}
            className={`h-5 shrink-0 rounded px-1 font-mono text-[10px] transition-colors ${active ? "bg-sky-500/25 text-sky-300" : "text-zinc-500 hover:bg-white/8 hover:text-zinc-300"}`}
        >
            {children}
        </button>
    );
}

function EmptyHint({ title, text }) {
    return (
        <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center gap-1 px-6 pt-10 text-center"
        >
            <Search size={22} className="text-zinc-700" />
            <p className="text-xs font-medium text-zinc-400">{title}</p>
            <p className="text-[11px] leading-4 text-zinc-600">{text}</p>
        </motion.div>
    );
}