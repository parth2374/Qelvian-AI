"use client";

import { Atom, Container, File, Image as ImageIcon, Lock, Settings } from "lucide-react";

function glyph(text, size = 11) {
    return function Glyph({ size: box = 16, className = "" }) {
        return <svg width={box} height={box} viewBox="0 0 16 16" className={className} aria-hidden="true"><text x="8" y="12" textAnchor="middle" fontSize={size} fontWeight="700" fill="currentColor">{text}</text></svg>;
    };
}

const RULES = [
    [/(^|\/)(dockerfile|docker-compose)[^/]*$/i, Container, "text-sky-400"],
    [/\.(tsx|jsx)$/i, Atom, "text-sky-400"],
    [/\.(ts|mts|cts)$/i, glyph("TS", 9), "text-blue-400"],
    [/\.(js|mjs|cjs)$/i, glyph("JS", 9), "text-yellow-300"],
    [/\.py$/i, glyph("PY", 9), "text-emerald-400"],
    [/\.rs$/i, glyph("RS", 9), "text-orange-400"],
    [/\.json$/i, glyph("{}"), "text-amber-300"],
    [/\.(md|mdx)$/i, glyph("M↓", 9), "text-sky-400"],
    [/\.(css|scss|less)$/i, glyph("#", 13), "text-violet-300"],
    [/\.html$/i, glyph("<>", 10), "text-orange-400"],
    [/\.toml$/i, glyph("[T]", 8), "text-red-400"],
    [/(\.lock|-lock\.json)$/i, Lock, "text-amber-400"],
    [/(\.(ya?ml|ini)|(^|\/)\.env[^/]*)$/i, Settings, "text-rose-400"],
    [/\.(png|jpe?g|gif|svg|webp|ico)$/i, ImageIcon, "text-emerald-300"],
];

export function fileIcon(path = "") {
    const lock = /-lock\.json$/i.test(path);
    const rule = RULES.find(([pattern]) => (!lock || pattern.source.includes("lock")) && pattern.test(path));

    return rule ? [rule[1], rule[2]] : [File, "text-(--qv-muted)"];
}

export default function FileIcon({ path = "", size = 13, className = "" }) {
    const [Icon, color] = fileIcon(path);

    return <Icon size={size} className={`shrink-0 ${color} ${className}`} />;
}