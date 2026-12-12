"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, Copy } from "lucide-react";

function CodeBlock({ children }) {
    const [copied, setCopied] = useState(false);
    const text = String(children).replace(/\n$/, "");

    async function copy() {
        try {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
        } catch {}
    }

    return (
        <div className="group relative my-2">
            <button type="button" onClick={copy} title="Copy"
                className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded bg-white/[0.06] text-zinc-500 opacity-0 transition hover:text-zinc-200 group-hover:opacity-100">
                {copied ? <Check size={10} /> : <Copy size={10} />}
            </button>
            <pre className="overflow-x-auto rounded-md border border-white/[0.06] bg-[#0d0d0d] p-2.5 font-mono text-[10px] leading-4 text-zinc-300">
                <code>{text}</code>
            </pre>
        </div>
    );
}

const components = {
    h1: ({ children }) => <h1 className="mb-2 mt-3 text-[13px] font-semibold text-zinc-100 first:mt-0">{children}</h1>,
    h2: ({ children }) => <h2 className="mb-2 mt-4 border-b border-white/[0.06] pb-1 text-[12px] font-semibold text-zinc-100 first:mt-0">{children}</h2>,
    h3: ({ children }) => <h3 className="mb-1.5 mt-3 text-[11px] font-semibold text-zinc-200 first:mt-0">{children}</h3>,
    h4: ({ children }) => <h4 className="mb-1 mt-2 text-[11px] font-medium text-zinc-300">{children}</h4>,
    p: ({ children }) => <p className="my-1.5 break-words">{children}</p>,
    ul: ({ children }) => <ul className="my-1.5 list-disc space-y-0.5 pl-4 marker:text-zinc-600">{children}</ul>,
    ol: ({ children }) => <ol className="my-1.5 list-decimal space-y-0.5 pl-4 marker:text-zinc-600">{children}</ol>,
    li: ({ children }) => <li className="break-words pl-0.5">{children}</li>,
    strong: ({ children }) => <strong className="font-semibold text-zinc-200">{children}</strong>,
    a: ({ href, children }) => <a href={href} target="_blank" rel="noreferrer noopener" className="text-sky-400 underline underline-offset-2 hover:text-sky-300">{children}</a>,
    blockquote: ({ children }) => <blockquote className="my-2 border-l-2 border-white/[0.12] pl-3 text-zinc-500">{children}</blockquote>,
    hr: () => <hr className="my-3 border-white/[0.06]" />,
    table: ({ children }) => <div className="my-2 overflow-x-auto"><table className="w-full border-collapse text-[10px]">{children}</table></div>,
    th: ({ children }) => <th className="border border-white/[0.08] bg-white/[0.04] px-2 py-1 text-left font-medium text-zinc-300">{children}</th>,
    td: ({ children }) => <td className="border border-white/[0.08] px-2 py-1">{children}</td>,
    pre: ({ children }) => {
        const child = Array.isArray(children) ? children[0] : children;
        return <CodeBlock>{child?.props?.children}</CodeBlock>;
    },
    code: ({ children }) => (
        <code className="break-words rounded bg-white/[0.08] px-1 py-0.5 font-mono text-[10px] text-amber-200/90">{children}</code>
    ),
};

export default function Markdown({ children }) {
    return (
        <div className="min-w-0 break-words text-[11px] leading-5">
            <ReactMarkdown remarkPlugins={[remarkGfm]} components={components}>
                {children || ""}
            </ReactMarkdown>
        </div>
    );
}