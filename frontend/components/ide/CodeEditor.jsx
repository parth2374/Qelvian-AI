"use client";

import Editor, { useMonaco } from "@monaco-editor/react";
import { AnimatePresence, motion, Reorder } from "framer-motion";
import { Bot, Check, ChevronDown, FileCode, GitBranch, LayoutDashboard, Maximize2, Plus, RefreshCw, Save, SquareTerminal, TriangleAlert, X, AlignLeft, MessageSquarePlus, Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";

import FileIcon from "./FileIcon";
import { showSidebarView } from "./ActivityBar";
import { LAYOUT_PRESETS, useIdeStore } from "@/lib/ide-store";

const LAYOUT_ICONS = { default: LayoutDashboard, focus: Maximize2, terminal: SquareTerminal, review: GitBranch, agent: Bot };

const THEME = "qelvian-dark";

const FALLBACK_MONO = "ui-monospace, Menlo, Consolas, monospace";

function readMonoFont() {
    if (typeof document === "undefined") return FALLBACK_MONO;

    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-ide-mono").trim();

    return family ? `${family}, ${FALLBACK_MONO}` : FALLBACK_MONO;
}

const LANGUAGES = {
    js: "javascript",
    mjs: "javascript",
    cjs: "javascript",
    jsx: "javascript",
    ts: "typescript",
    tsx: "typescript",
    json: "json",
    css: "css",
    scss: "scss",
    less: "less",
    html: "html",
    xml: "xml",
    svg: "xml",
    py: "python",
    java: "java",
    kt: "kotlin",
    go: "go",
    rs: "rust",
    rb: "ruby",
    php: "php",
    swift: "swift",
    cpp: "cpp",
    c: "c",
    h: "cpp",
    cs: "csharp",
    md: "markdown",
    mdx: "markdown",
    sql: "sql",
    sh: "shell",
    bash: "shell",
    yml: "yaml",
    yaml: "yaml",
    toml: "ini",
    ini: "ini",
    graphql: "graphql",
};

function getLanguage(path) {
    const name = path.split("/").pop().toLowerCase();

    if (name === "dockerfile") return "dockerfile";

    const extension = name.includes(".") ? name.split(".").pop() : "";

    return LANGUAGES[extension] || "plaintext";
}

function configureMonaco(monaco) {
    monaco.editor.defineTheme(THEME, {
        base: "vs-dark",
        inherit: true,
        rules: [],
        colors: {
            "editor.background": "#282629",
            "editorGutter.background": "#282629",
            "minimap.background": "#282629",
            "editor.lineHighlightBackground": "#ffffff0a",
            "editorLineNumber.foreground": "#6b6569",
            "editorLineNumber.activeForeground": "#bdb7ba",
            "editorCursor.foreground": "#e4e1e3",
            "editor.selectionBackground": "#2b60b455",
            "editorIndentGuide.background1": "#ffffff0d",
            "editorIndentGuide.activeBackground1": "#ffffff26",
            "scrollbarSlider.background": "#ffffff14",
            "scrollbarSlider.hoverBackground": "#ffffff26",
        },
    });

    const typescript = monaco.languages.typescript;

    if (!typescript) return;

    const compilerOptions = {
        target: typescript.ScriptTarget.ESNext,
        allowNonTsExtensions: true,
        allowJs: true,
        jsx: typescript.JsxEmit.Preserve,
        moduleResolution: typescript.ModuleResolutionKind.NodeJs,
    };

    const diagnostics = {
        noSemanticValidation: true,
        noSyntaxValidation: false,
    };

    for (const defaults of [
        typescript.javascriptDefaults,
        typescript.typescriptDefaults,
    ]) {
        defaults.setCompilerOptions(compilerOptions);
        defaults.setDiagnosticsOptions(diagnostics);
    }
}

function useCompact() {
    const [compact, setCompact] = useState(false);

    useEffect(() => {
        const query = window.matchMedia("(max-width: 1023px)");

        const update = () => setCompact(query.matches);

        update();
        query.addEventListener("change", update);

        return () => query.removeEventListener("change", update);
    }, []);

    return compact;
}

export default function CodeEditor() {
    const tabs = useIdeStore(state => state.tabs);
    const activePath = useIdeStore(state => state.activePath);
    const reveal = useIdeStore(state => state.reveal);
    const zoom = useIdeStore(state => state.zoom);

    const compact = useCompact();
    const monaco = useMonaco();

    const editorRef = useRef(null);
    const handledReveal = useRef(null);
    const lastProblems = useRef("");
    const problemTimer = useRef(null);
    const tabListRef = useRef(null);

    const [editorVersion, setEditorVersion] = useState(0);
    const [prompt, setPrompt] = useState(null);
    const [menu, setMenu] = useState(null);

    const activeTab = tabs.find(tab => tab.path === activePath) || null;
    const dirtyCount = tabs.filter(tab => tab.dirty).length;
    const hasDirty = dirtyCount > 0;
    const pathsKey = tabs.map(tab => tab.path).join("\n");

    const options = useMemo(
        () => ({
            fontSize: Math.round((compact ? 12 : 13) * zoom) / 100,
            lineHeight: Math.round(((compact ? 12 : 13) * 1.7 * zoom) / 100),
            fontFamily: readMonoFont(),
            fontLigatures: true,
            minimap: { enabled: !compact },
            padding: { top: 12, bottom: 12 },
            automaticLayout: true,
            scrollBeyondLastLine: false,
            smoothScrolling: true,
            cursorBlinking: "smooth",
            cursorSmoothCaretAnimation: "on",
            renderWhitespace: "selection",
            renderLineHighlight: "all",
            bracketPairColorization: { enabled: true },
            guides: { bracketPairs: true, indentation: true },
            stickyScroll: { enabled: !compact },
            wordWrap: compact ? "on" : "off",
            lineNumbersMinChars: compact ? 2 : 3,
            glyphMargin: false,
            folding: !compact,
            tabSize: 2,
            detectIndentation: true,
            formatOnPaste: true,
            mouseWheelZoom: false,
        }),
        [compact, zoom]
    );

    useEffect(() => {
        if (!monaco || !document.fonts) return;

        document.fonts.load(`13px ${readMonoFont()}`).then(() => monaco.editor.remeasureFonts());
    }, [monaco]);

    useEffect(() => {
        function handleKeyDown(event) {
            if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
            if (event.code !== "KeyS") return;

            event.preventDefault();

            const state = useIdeStore.getState();

            if (event.shiftKey) {
                state.saveAll();
            } else if (state.activePath) {
                state.saveFile(state.activePath);
            }
        }

        window.addEventListener("keydown", handleKeyDown, true);

        return () => window.removeEventListener("keydown", handleKeyDown, true);
    }, []);

    useEffect(() => {
        if (!hasDirty) return;

        function handleBeforeUnload(event) {
            event.preventDefault();
            event.returnValue = "";
        }

        window.addEventListener("beforeunload", handleBeforeUnload);

        return () => {
            window.removeEventListener("beforeunload", handleBeforeUnload);
        };
    }, [hasDirty]);

    useEffect(() => {
        if (!monaco) return;

        const open = new Map(
            pathsKey
                ? pathsKey
                    .split("\n")
                    .map(path => [monaco.Uri.parse(path).toString(), path])
                : []
        );

        monaco.editor.getModels().forEach(model => {
            if (!open.has(model.uri.toString())) model.dispose();
        });

        function collectProblems() {
            const problems = [];

            for (const marker of monaco.editor.getModelMarkers({})) {
                const path = open.get(marker.resource.toString());

                if (!path || marker.severity < 2) continue;

                const code =
                    typeof marker.code === "object"
                        ? marker.code?.value
                        : marker.code;

                problems.push({
                    id: `${path}:${marker.startLineNumber}:${marker.startColumn}:${problems.length}`,
                    path,
                    severity: marker.severity,
                    message: marker.message,
                    line: marker.startLineNumber,
                    column: marker.startColumn,
                    endLine: marker.endLineNumber,
                    endColumn: marker.endColumn,
                    source: marker.source || "",
                    code: code ? String(code) : "",
                });
            }

            problems.sort(
                (a, b) =>
                    a.path.localeCompare(b.path) ||
                    a.line - b.line ||
                    a.column - b.column
            );

            const signature = JSON.stringify(problems);

            if (signature === lastProblems.current) return;

            lastProblems.current = signature;
            useIdeStore.getState().setProblems(problems);
        }

        function scheduleCollect() {
            clearTimeout(problemTimer.current);
            problemTimer.current = setTimeout(collectProblems, 150);
        }

        collectProblems();

        const subscription = monaco.editor.onDidChangeMarkers(scheduleCollect);

        return () => {
            clearTimeout(problemTimer.current);
            subscription.dispose();
        };
    }, [monaco, pathsKey]);

    useEffect(() => {
        return () => {
            lastProblems.current = "";
            useIdeStore.getState().setProblems([]);
        };
    }, []);

    useEffect(() => {
        if (!activePath || !tabListRef.current) return;
        if (typeof CSS === "undefined" || !CSS.escape) return;

        const element = tabListRef.current.querySelector(
            `[data-tab="${CSS.escape(activePath)}"]`
        );

        element?.scrollIntoView({ inline: "nearest", block: "nearest" });
    }, [activePath, tabs.length]);

    useEffect(() => {
        const editor = editorRef.current;
        const position = editor?.getPosition();

        useIdeStore.getState().setCursor(
            position
                ? { line: position.lineNumber, column: position.column }
                : { line: 1, column: 1 }
        );
    }, [activePath, activeTab?.status, editorVersion]);

    useEffect(() => {
        if (!reveal || reveal.path !== activePath) return;
        if (handledReveal.current === reveal.nonce) return;

        const editor = editorRef.current;

        if (!editor || activeTab?.status !== "ready") return;

        handledReveal.current = reveal.nonce;

        const position = {
            lineNumber: reveal.line,
            column: reveal.column || 1,
        };

        editor.setPosition(position);
        editor.revealPositionInCenter(position, 0);
        editor.focus();
    }, [reveal, activePath, activeTab?.status, editorVersion]);

    useEffect(() => {
        function act(event) {
            editorRef.current?.focus();
            editorRef.current?.trigger("menu", event.detail, null);
        }

        window.addEventListener("ide:editor-action", act);

        return () => window.removeEventListener("ide:editor-action", act);
    }, []);

    function handleMount(editor) {
        editorRef.current = editor;

        editor.onDidChangeCursorPosition(event => {
            useIdeStore.getState().setCursor({
                line: event.position.lineNumber,
                column: event.position.column,
            });
        });

        setEditorVersion(version => version + 1);
    }

    function handleChange(value) {
        if (!activePath) return;

        useIdeStore.getState().setContent(activePath, value ?? "");
    }

    function selectTab(path) {
        useIdeStore.getState().setActive(path);

        if (!compact) {
            requestAnimationFrame(() => editorRef.current?.focus());
        }
    }

    function requestClose(paths) {
        const state = useIdeStore.getState();

        const dirty = state.tabs.filter(
            tab => paths.includes(tab.path) && tab.dirty
        );

        if (dirty.length === 0) {
            state.closeTabs(paths);
            return;
        }

        setPrompt({
            paths,
            dirtyPaths: dirty.map(tab => tab.path),
            names: dirty.map(tab => tab.name),
        });
    }

    async function resolvePrompt(action) {
        const current = prompt;

        setPrompt(null);

        if (!current || action === "cancel") return;

        const state = useIdeStore.getState();

        if (action === "discard") {
            state.closeTabs(current.paths);
            return;
        }

        const results = await Promise.all(
            current.dirtyPaths.map(path => state.saveFile(path))
        );

        if (results.every(Boolean)) {
            useIdeStore.getState().closeTabs(current.paths);
        }
    }

    function openTabMenu(event, path) {
        event.preventDefault();

        setMenu({ x: event.clientX, y: event.clientY, path });
    }

    async function copyPath(path) {
        try {
            await navigator.clipboard.writeText(path);
            useIdeStore.getState().notify("success", `Copied ${path}`);
        } catch {
            useIdeStore.getState().notify(
                "error",
                "Clipboard is not available in this browser."
            );
        }
    }

    const menuItems = menu
        ? [
            {
                id: "close",
                label: "Close",
                onClick: () => requestClose([menu.path]),
            },
            {
                id: "others",
                label: "Close Others",
                disabled: tabs.length < 2,
                onClick: () =>
                    requestClose(
                        tabs
                            .filter(tab => tab.path !== menu.path)
                            .map(tab => tab.path)
                    ),
            },
            {
                id: "all",
                label: "Close All",
                onClick: () => requestClose(tabs.map(tab => tab.path)),
            },
            {
                id: "copy",
                label: "Copy Path",
                onClick: () => copyPath(menu.path),
            },
        ]
        : [];

    return (
        <div className="flex h-full min-h-0 flex-col bg-(--qv-editor)">
            <div className="qv-tabbar">
                <div
                    ref={tabListRef}
                    onWheel={event => { if (event.deltaY !== 0) event.currentTarget.scrollLeft += event.deltaY; }}
                    className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto scrollbar-none [&::-webkit-scrollbar]:hidden"
                >
                    <Reorder.Group as="div" role="tablist" axis="x" values={tabs.map(tab => tab.path)} onReorder={paths => useIdeStore.getState().reorderTabs(paths)} className="flex items-center gap-1">
                        <AnimatePresence initial={false}>
                            {tabs.map(tab => (
                                <EditorTab
                                    key={tab.path}
                                    tab={tab}
                                    active={tab.path === activePath}
                                    draggable={!compact}
                                    onSelect={() => selectTab(tab.path)}
                                    onClose={() => requestClose([tab.path])}
                                    onMenu={event => openTabMenu(event, tab.path)}
                                />
                            ))}
                        </AnimatePresence>
                    </Reorder.Group>

                    <NewTabButton />
                </div>

                <AnimatePresence>
                    {activeTab?.dirty && (
                        <motion.div key="save" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 12 }} className="flex shrink-0 items-center gap-1">
                            {dirtyCount > 1 && <ToolbarButton label="Save All" onClick={() => useIdeStore.getState().saveAll()} />}
                            <ToolbarButton label="Save" icon={Save} busy={activeTab.saving} disabled={activeTab.saving || activeTab.status !== "ready"} onClick={() => useIdeStore.getState().saveFile(activeTab.path)} />
                        </motion.div>
                    )}
                </AnimatePresence>

                <LayoutMenu />
            </div>

            {activeTab?.externalChange && (
                <Banner
                    tone="warning"
                    message={`${activeTab.name} changed on disk and you have unsaved edits.`}
                >
                    <BannerButton
                        onClick={() =>
                            useIdeStore.getState().reloadFromDisk(activeTab.path)
                        }
                    >
                        Reload
                    </BannerButton>
                    <BannerButton
                        onClick={() =>
                            useIdeStore.getState().keepMine(activeTab.path)
                        }
                    >
                        Keep Mine
                    </BannerButton>
                </Banner>
            )}

            {activeTab?.deleted && (
                <Banner
                    tone="danger"
                    message={`${activeTab.name} was deleted on disk.`}
                >
                    <BannerButton
                        onClick={() =>
                            useIdeStore.getState().saveFile(activeTab.path)
                        }
                    >
                        Save to Recreate
                    </BannerButton>
                    <BannerButton
                        onClick={() =>
                            useIdeStore.getState().closeTabs([activeTab.path])
                        }
                    >
                        Close
                    </BannerButton>
                </Banner>
            )}

            <div className="relative min-h-0 flex-1">
                {!activeTab && <EmptyState />}

                {activeTab?.status === "loading" && (
                    <StatusScreen>
                        <RefreshCw
                            size={18}
                            className="animate-spin text-zinc-500"
                        />
                        <span className="text-[12px] text-zinc-500">
                            Opening {activeTab.name}
                        </span>
                    </StatusScreen>
                )}

                {activeTab?.status === "error" && (
                    <StatusScreen>
                        <TriangleAlert size={20} className="text-red-400" />
                        <span className="max-w-xs text-center text-[12px] leading-5 text-red-300/80">
                            {activeTab.error}
                        </span>
                        <div className="flex gap-2">
                            <BannerButton
                                onClick={() => {
                                    const state = useIdeStore.getState();

                                    state.closeTabs([activeTab.path]);
                                    state.openFile(activeTab.path);
                                }}
                            >
                                Retry
                            </BannerButton>
                            <BannerButton
                                onClick={() =>
                                    useIdeStore
                                        .getState()
                                        .closeTabs([activeTab.path])
                                }
                            >
                                Close
                            </BannerButton>
                        </div>
                    </StatusScreen>
                )}

                {activeTab?.status === "ready" && (
                    <Editor
                        height="100%"
                        theme={THEME}
                        path={activeTab.path}
                        language={getLanguage(activeTab.path)}
                        value={activeTab.content}
                        onChange={handleChange}
                        beforeMount={configureMonaco}
                        onMount={handleMount}
                        loading={<EditorLoading />}
                        options={options}
                    />
                )}
            </div>

            {menu && (
                <TabMenu
                    x={menu.x}
                    y={menu.y}
                    items={menuItems}
                    onClose={() => setMenu(null)}
                />
            )}

            {prompt && (
                <UnsavedDialog
                    names={prompt.names}
                    onResolve={resolvePrompt}
                />
            )}
        </div>
    );
}

function EditorTab({ tab, active, draggable, onSelect, onClose, onMenu }) {
    const tone = tab.status === "error" || tab.deleted ? "text-red-400" : active ? "text-(--qv-text)" : "text-(--qv-muted)";

    return (
        <Reorder.Item
            as="div"
            value={tab.path}
            dragListener={draggable}
            role="tab"
            aria-selected={active}
            data-tab={tab.path}
            title={tab.path}
            initial={{ opacity: 0, y: -8, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8, width: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
            whileDrag={{ scale: 1.06, zIndex: 10, boxShadow: "0 10px 30px rgba(0, 0, 0, 0.45)" }}
            onClick={onSelect}
            onContextMenu={onMenu}
            onAuxClick={event => { if (event.button === 1) { event.preventDefault(); onClose(); } }}
            className="group qv-tab-item"
        >
            {active && <motion.span layoutId="qv-active-tab" transition={{ type: "spring", stiffness: 500, damping: 38 }} className="absolute inset-0 rounded-[10px] bg-(--qv-sidebar)" />}

            <span className={`qv-tab relative flex h-full min-w-0 flex-1 items-center gap-2 rounded-[10px] pl-3 pr-1.5 hover:bg-(--qv-hover) ${tone}`}>
                <FileIcon path={tab.path} className="h-(--ide-icon) w-(--ide-icon)" />
                <span className={`min-w-0 flex-1 truncate ${tab.deleted ? "line-through" : ""}`}>{tab.name}</span>

                {tab.dirty && !tab.saving && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} title="Unsaved changes" className="mx-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-sky-400 group-hover:hidden max-lg:hidden" />}

                <button
                    type="button"
                    aria-label={`Close ${tab.name}`}
                    onClick={event => { event.stopPropagation(); onClose(); }}
                    className={`h-5 w-5 shrink-0 items-center justify-center rounded transition duration-200 hover:rotate-90 hover:bg-white/10 hover:text-(--qv-text) max-lg:flex max-lg:h-7 max-lg:w-7 ${tab.dirty && !tab.saving ? "hidden group-hover:flex" : "flex"}`}
                >
                    {tab.saving ? <RefreshCw size={11} className="animate-spin" /> : <X size={12} />}
                </button>
            </span>
        </Reorder.Item>
    );
}

function NewTabButton() {
    return (
        <motion.button type="button" whileHover={{ rotate: 90, scale: 1.1 }} whileTap={{ scale: 0.85 }} onClick={() => useIdeStore.getState().openPalette("files")} title="Open file (Ctrl+P)" aria-label="Open file" className="qv-btn h-7 w-7 shrink-0">
            <Plus size={15} />
        </motion.button>
    );
}

function LayoutMenu() {
    const preset = useIdeStore(state => state.layoutPreset);
    const [open, setOpen] = useState(false);
    const rootRef = useRef(null);
    const current = LAYOUT_PRESETS[preset] || LAYOUT_PRESETS.default;

    useEffect(() => {
        if (!open) return;

        const close = event => !rootRef.current?.contains(event.target) && setOpen(false);
        const escape = event => event.key === "Escape" && setOpen(false);

        window.addEventListener("pointerdown", close);
        window.addEventListener("keydown", escape);

        return () => { window.removeEventListener("pointerdown", close); window.removeEventListener("keydown", escape); };
    }, [open]);

    return (
        <div ref={rootRef} className="relative hidden shrink-0 lg:block">
            <button type="button" onClick={() => setOpen(value => !value)} aria-haspopup="menu" aria-expanded={open} className="qv-btn h-8 min-w-28 justify-between! overflow-hidden rounded-lg border border-(--qv-line) bg-(--qv-panel) px-3 text-xs text-(--qv-text)!">
                <AnimatePresence mode="wait" initial={false}>
                    <motion.span key={preset} initial={{ y: 10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -10, opacity: 0 }} transition={{ duration: 0.18 }}>{current.label}</motion.span>
                </AnimatePresence>
                <motion.span animate={{ rotate: open ? 180 : 0 }} className="flex"><ChevronDown size={13} /></motion.span>
            </button>

            <AnimatePresence>
                {open && (
                    <motion.div role="menu" initial={{ opacity: 0, y: -8, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }} transition={{ type: "spring", stiffness: 420, damping: 30 }} className="qv-float absolute right-0 top-full z-50 mt-2 w-60 origin-top-right p-1">
                        {Object.entries(LAYOUT_PRESETS).map(([id, item], index) => {
                            const Icon = LAYOUT_ICONS[id] || LayoutDashboard;

                            return (
                                <button key={id} type="button" role="menuitemradio" aria-checked={id === preset} onClick={() => { useIdeStore.getState().applyLayout(id); setOpen(false); }} style={{ "--i": index }} className="qv-btn qv-row w-full justify-start! gap-2.5 px-2.5 py-2 text-left">
                                    <Icon size={14} />
                                    <span className="min-w-0 flex-1">
                                        <span className="block text-xs text-(--qv-text)">{item.label}</span>
                                        <span className="block truncate text-[10px]">{item.hint}</span>
                                    </span>
                                    {id === preset && <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} className="flex"><Check size={13} className="text-(--qv-green)" /></motion.span>}
                                </button>
                            );
                        })}
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}

function ToolbarButton({ label, icon: Icon, busy, disabled, onClick }) {
    return (
        <button
            type="button"
            onClick={onClick}
            disabled={disabled}
            className="flex items-center gap-1.5 rounded px-2 py-1 text-[11px] text-zinc-400 transition hover:bg-white/6 hover:text-zinc-100 active:scale-95 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent disabled:active:scale-100 max-lg:py-1.5"
        >
            {busy ? (
                <RefreshCw size={11} className="animate-spin" />
            ) : (
                Icon && <Icon size={11} />
            )}

            {label}
        </button>
    );
}

function Banner({ tone, message, children }) {
    const style =
        tone === "danger"
            ? "border-red-500/20 bg-red-500/[0.07] text-red-200"
            : "border-amber-500/20 bg-amber-500/[0.07] text-amber-200";

    return (
        <div
            className={`flex shrink-0 animate-in fade-in-0 slide-in-from-top-2 flex-wrap items-center gap-x-3 gap-y-1.5 border-b px-3 py-1.5 text-[11px] duration-200 ${style}`}
        >
            <TriangleAlert size={13} className="shrink-0" />
            <span className="min-w-0 flex-1">{message}</span>
            <div className="flex items-center gap-1.5">{children}</div>
        </div>
    );
}

function BannerButton({ onClick, children }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="rounded border border-white/15 px-2 py-0.5 text-[11px] text-zinc-200 transition hover:bg-white/10 active:scale-95 max-lg:py-1"
        >
            {children}
        </button>
    );
}

function StatusScreen({ children }) {
    return (
        <div className="absolute inset-0 flex animate-in fade-in-0 flex-col items-center justify-center gap-3 duration-200">
            {children}
        </div>
    );
}

function EditorLoading() {
    return (
        <div className="flex items-center gap-2 text-[12px] text-zinc-500">
            <RefreshCw size={14} className="animate-spin" />
            Loading editor
        </div>
    );
}

const EMPTY_ACTIONS = [
    { label: "Open Chat", keys: ["Ctrl", "Alt", "B"], icon: MessageSquarePlus, run: () => { useIdeStore.getState().setRightTab("agent"); useIdeStore.getState().setAgentExpanded(true); } },
    { label: "Show All Commands", keys: ["Ctrl", "Shift", "P"], icon: AlignLeft, run: () => useIdeStore.getState().openPalette("commands") },
    { label: "Find in Files", keys: ["Ctrl", "Shift", "F"], icon: Search, run: () => { showSidebarView("search"); useIdeStore.getState().requestSearchFocus(); } },
];

function EmptyState() {
    return (
        <div className="qv-empty">
            <div className="qv-watermark" role="img" aria-label="Qelvian AI" />
            <div className="flex w-full flex-col items-center gap-1">
                {EMPTY_ACTIONS.map((action, index) => (
                    <button key={action.label} type="button" onClick={action.run} className="qv-empty-row qv-row" style={{ "--i": index + 2 }}>
                        <action.icon className="h-(--ide-icon) w-(--ide-icon) text-(--qv-muted)" strokeWidth={1.6} />
                        <span>{action.label}</span>
                        <span className="qv-keys">{action.keys.map((key, position) => <span key={key} className="flex items-center gap-1">{position > 0 && "+"}<kbd>{key}</kbd></span>)}</span>
                    </button>
                ))}
            </div>
        </div>
    );
}

function TabMenu({ x, y, items, onClose }) {
    const left = Math.max(8, Math.min(x, window.innerWidth - 200));
    const top = Math.max(8, Math.min(y, window.innerHeight - 180));

    useEffect(() => {
        function handleKey(event) {
            if (event.key === "Escape") onClose();
        }

        window.addEventListener("keydown", handleKey);
        window.addEventListener("resize", onClose);

        return () => {
            window.removeEventListener("keydown", handleKey);
            window.removeEventListener("resize", onClose);
        };
    }, [onClose]);

    return createPortal(
        <div
            className="fixed inset-0 z-90"
            onMouseDown={onClose}
            onContextMenu={event => {
                event.preventDefault();
                onClose();
            }}
        >
            <div
                role="menu"
                onMouseDown={event => event.stopPropagation()}
                style={{ left, top }}
                className="qv-float fixed min-w-45 origin-top-left animate-in fade-in-0 zoom-in-95 p-1 duration-100"
            >
                {items.map(item => (
                    <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        disabled={item.disabled}
                        onClick={() => {
                            onClose();
                            item.onClick();
                        }}
                        className="flex w-full items-center rounded px-2.5 py-1.5 text-left text-[12px] text-zinc-300 outline-none transition-colors hover:bg-white/[0.07] focus:bg-white/[0.07] disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent max-lg:py-2.5 max-lg:text-[13px]"
                    >
                        {item.label}
                    </button>
                ))}
            </div>
        </div>,
        document.querySelector(".qv-ide") || document.body
    );
}

function UnsavedDialog({ names, onResolve }) {
    const saveRef = useRef(null);

    const shown = names.slice(0, 5);
    const extra = names.length - shown.length;

    useEffect(() => {
        saveRef.current?.focus();

        function handleKey(event) {
            if (event.key === "Escape") onResolve("cancel");
        }

        window.addEventListener("keydown", handleKey);

        return () => window.removeEventListener("keydown", handleKey);
    }, [onResolve]);

    return createPortal(
        <div
            className="fixed inset-0 z-95 flex animate-in fade-in-0 items-center justify-center bg-black/60 p-4 backdrop-blur-sm duration-150"
            onMouseDown={() => onResolve("cancel")}
        >
            <div
                role="alertdialog"
                aria-modal="true"
                onMouseDown={event => event.stopPropagation()}
                className="w-full max-w-sm animate-in zoom-in-95 slide-in-from-bottom-2 rounded-lg border border-white/10 bg-[#111113] p-4 shadow-2xl duration-200"
            >
                <div className="flex items-start gap-3">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-500/10 text-amber-400">
                        <TriangleAlert size={16} />
                    </div>

                    <div className="min-w-0">
                        <h3 className="text-[13px] font-medium text-zinc-100">
                            Save changes before closing?
                        </h3>

                        <ul className="mt-1.5 space-y-0.5 text-[12px] text-zinc-400">
                            {shown.map(name => (
                                <li key={name} className="truncate text-zinc-200">
                                    {name}
                                </li>
                            ))}

                            {extra > 0 && <li>and {extra} more</li>}
                        </ul>

                        <p className="mt-2 text-[12px] leading-5 text-zinc-500">
                            Your changes will be lost if you do not save them.
                        </p>
                    </div>
                </div>

                <div className="mt-4 flex flex-wrap justify-end gap-2">
                    <button
                        type="button"
                        onClick={() => onResolve("cancel")}
                        className="rounded-md border border-white/10 px-3 py-1.5 text-[12px] text-zinc-300 outline-none transition hover:bg-white/6 focus-visible:ring-1 focus-visible:ring-white/30"
                    >
                        Cancel
                    </button>

                    <button
                        type="button"
                        onClick={() => onResolve("discard")}
                        className="rounded-md border border-red-500/30 px-3 py-1.5 text-[12px] text-red-300 outline-none transition hover:bg-red-500/10 focus-visible:ring-1 focus-visible:ring-red-300"
                    >
                        Discard
                    </button>

                    <button
                        ref={saveRef}
                        type="button"
                        onClick={() => onResolve("save")}
                        className="rounded-md bg-[#c6f135] px-3 py-1.5 text-[12px] font-medium text-black outline-none transition hover:bg-[#d4ff4a] focus-visible:ring-1 focus-visible:ring-white active:scale-95"
                    >
                        Save
                    </button>
                </div>
            </div>
        </div>,
        document.querySelector(".qv-ide") || document.body
    );
}