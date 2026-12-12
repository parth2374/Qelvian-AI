"use client";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRightToLine, ArrowUp, ChevronDown, Paperclip, Settings, Sparkle, Square, X } from "lucide-react";

import { getModels } from "@/lib/api";
import { useIdeStore } from "@/lib/ide-store";
import { runInTerminal } from "@/lib/run-command";

const MODES = [{ value: "research", label: "build" }, { value: "development", label: "code" }, { value: "testing", label: "test" }, { value: "review", label: "review" }];
const MAX_FILE = 20000;

function Menu({ open, options, onPick, align = "left-0" }) {
    return (
        <AnimatePresence>
            {open && (
                <motion.ul initial={{ opacity: 0, y: 10, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 6, scale: 0.96 }} className={`qv-float qv-scroll absolute bottom-full z-20 mb-2 max-h-56 min-w-44 overflow-y-auto p-1 ${align}`}>
                    {options.map((option, index) => (
                        <li key={option.value} className="qv-row" style={{ "--i": index }}>
                            <button type="button" onClick={() => onPick(option.value)} className="qv-btn w-full justify-start! px-2.5 py-1.5 text-xs">{option.label}</button>
                        </li>
                    ))}
                </motion.ul>
            )}
        </AnimatePresence>
    );
}

export default function PromptBar({ workspaceId, running = false, disabled = false, onSubmit, onStop, onExpand, compact = false, placeholder = "Send a prompt or run a command..." }) {
    const mode = useIdeStore(state => state.agentMode);
    const model = useIdeStore(state => state.agentModel);
    const activePath = useIdeStore(state => state.activePath);
    const setPreference = useIdeStore(state => state.setPreference);

    const [value, setValue] = useState("");
    const [menu, setMenu] = useState(null);
    const [models, setModels] = useState([]);
    const [files, setFiles] = useState([]);
    const [settings, setSettings] = useState(false);

    const rootRef = useRef(null);
    const inputRef = useRef(null);
    const uploadRef = useRef(null);

    useEffect(() => {
        getModels().then(data => setModels(data.models || [])).catch(() => setModels([]));
    }, []);

    useEffect(() => {
        const close = event => !rootRef.current?.contains(event.target) && setMenu(null);

        window.addEventListener("pointerdown", close);

        return () => window.removeEventListener("pointerdown", close);
    }, []);

    useEffect(() => {
        const element = inputRef.current;

        if (!element) return;

        element.style.height = "auto";
        element.style.height = `${Math.min(element.scrollHeight, 140)}px`;
    }, [value]);

    const shortName = name => name.replace("gemini/", "");
    const modelOptions = [{ value: "", label: "auto" }, ...models.map(name => ({ value: name, label: shortName(name) }))];
    const attachOptions = [...(activePath ? [{ value: "current", label: "Attach current file" }] : []), { value: "upload", label: "Upload a text file" }];

    function addFile(file) {
        setFiles(previous => [...previous.filter(item => item.name !== file.name), file].slice(-5));
    }

    function attach(choice) {
        setMenu(null);

        if (choice === "current") addFile({ name: activePath, content: null });
        else uploadRef.current?.click();
    }

    async function upload(event) {
        const file = event.target.files?.[0];
        event.target.value = "";

        if (!file) return;

        const content = file.size <= 200000 ? await file.text() : null;

        if (content === null || content.includes("\0")) {
            useIdeStore.getState().notify("error", "Attach a text file smaller than 200 KB.");
            return;
        }

        addFile({ name: file.name, content: content.slice(0, MAX_FILE) });
    }

    function submit() {
        const text = value.trim();

        if (!text) return;

        if (text.startsWith("$")) {
            runInTerminal(workspaceId, text.slice(1));
            setValue("");
            return;
        }

        if (disabled) return;

        const extra = files.map(file => file.content === null ? `Related file: ${file.name}` : `Attached file ${file.name}:\n\`\`\`\n${file.content}\n\`\`\``);

        onSubmit([text, ...extra].join("\n\n"));
        setValue("");
        setFiles([]);
    }

    function handleKeyDown(event) {
        if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;

        event.preventDefault();
        submit();
    }

    const showStop = running && !value.trim();

    return (
        <div ref={rootRef} className={`qv-border relative rounded-2xl p-3 ${running ? "qv-border-busy" : ""}`}>
            <div className="flex items-start gap-2.5">
                {!compact && <Sparkle size={15} className="qv-spark mt-0.5 shrink-0 text-(--qv-muted)" />}
                <textarea ref={inputRef} rows={1} value={value} onChange={event => setValue(event.target.value)} onKeyDown={handleKeyDown} placeholder={placeholder} aria-label="Prompt" className="qv-scroll min-w-0 flex-1 resize-none bg-transparent text-[13px] leading-5 outline-none placeholder:text-(--qv-muted)" />
                {onExpand && <button type="button" onClick={onExpand} title="Open agent window" aria-label="Open agent window" className="qv-btn qv-nudge h-6 w-6 shrink-0"><ArrowRightToLine size={15} /></button>}
            </div>

            <AnimatePresence>
                {files.map(file => (
                    <motion.button key={file.name} type="button" layout initial={{ opacity: 0, scale: 0.7 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.7 }} onClick={() => setFiles(previous => previous.filter(item => item !== file))} title={`Remove ${file.name}`} className="qv-btn mr-1 mt-2 max-w-full bg-white/5 px-2 py-1 text-[11px]">
                        <span className="truncate">{file.name}</span>
                        <X size={11} />
                    </motion.button>
                ))}
            </AnimatePresence>

            <div className="mt-3 flex items-center gap-2">
                <div className={compact && !settings ? "hidden" : "relative"}>
                    <button type="button" onClick={() => setMenu(menu === "mode" ? null : "mode")} aria-expanded={menu === "mode"} className="qv-btn h-7 bg-white/5 px-2.5 text-xs">{MODES.find(item => item.value === mode)?.label || "build"}<ChevronDown size={12} /></button>
                    <Menu open={menu === "mode"} options={MODES} onPick={next => { setPreference("agentMode", next); setMenu(null); }} />
                </div>
                <div className={compact && !settings ? "hidden" : "relative min-w-0"}>
                    <button type="button" onClick={() => setMenu(menu === "model" ? null : "model")} aria-expanded={menu === "model"} className="qv-btn h-7 max-w-full bg-white/5 px-2.5 text-xs"><span className="truncate">{model ? shortName(model) : "auto"}</span><ChevronDown size={12} className="shrink-0" /></button>
                    <Menu open={menu === "model"} options={modelOptions} onPick={next => { setPreference("agentModel", next); setMenu(null); }} />
                </div>
                {compact && <button type="button" onClick={() => setSettings(!settings)} title="Mode and model" aria-label="Mode and model" aria-expanded={settings} className="qv-btn qv-gear ml-auto h-8 w-8"><Settings size={15} /></button>}
                <div className={compact ? "relative" : "relative ml-auto"}>
                    <button type="button" onClick={() => setMenu(menu === "attach" ? null : "attach")} title="Attach" aria-label="Attach" className="qv-btn h-8 w-8"><Paperclip size={15} /></button>
                    <Menu open={menu === "attach"} options={attachOptions} onPick={attach} align="right-0" />
                    <input ref={uploadRef} type="file" hidden onChange={upload} />
                </div>
                <motion.button type="button" whileTap={{ scale: 0.85 }} onClick={showStop ? onStop : submit} disabled={!showStop && (!value.trim() || (disabled && !value.startsWith("$")))} title={showStop ? "Stop agent" : "Send"} aria-label={showStop ? "Stop agent" : "Send"} className="qv-send flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white text-black disabled:opacity-35">
                    {showStop ? <Square size={11} className="fill-current" /> : <ArrowUp size={15} />}
                </motion.button>
            </div>
        </div>
    );
}