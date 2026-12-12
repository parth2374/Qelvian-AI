"use client";

import { useId } from "react";
import { motion } from "framer-motion";

const W = 100;
const H = 40;
const PAD = 5;

// Smooth line through the points (cubic curve with horizontal handles).
function buildPath(points: { x: number; y: number }[]) {
  if (points.length === 0) return "";

  let d = `M ${points[0].x} ${points[0].y}`;

  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const cur = points[i];
    const mid = (prev.x + cur.x) / 2;

    d += ` C ${mid} ${prev.y}, ${mid} ${cur.y}, ${cur.x} ${cur.y}`;
  }

  return d;
}

// A tiny animated line chart: the line draws itself, the area fades in,
// and the last point pulses.
export default function Sparkline({
  values,
  color,
  delay = 0,
  className,
}: {
  values: number[];
  color: string; // any CSS color, e.g. "#60a5fa"
  delay?: number;
  className?: string;
}) {
  const gradientId = useId();
  const max = Math.max(...values, 1);

  const points = values.map((value, index) => ({
    x: values.length === 1 ? W : (index / (values.length - 1)) * W,
    y: PAD + (1 - value / max) * (H - PAD * 2),
  }));

  const line = buildPath(points);
  const area = `${line} L ${W} ${H} L 0 ${H} Z`;
  const last = points[points.length - 1];

  return (
    <div className={className} aria-hidden>
      <div className="relative h-full w-full">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="absolute inset-0 h-full w-full overflow-visible"
        >
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity="0.35" />
              <stop offset="100%" stopColor={color} stopOpacity="0" />
            </linearGradient>
          </defs>

          <motion.path
            d={area}
            fill={`url(#${gradientId})`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: delay + 0.5 }}
          />

          <motion.path
            d={line}
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.1, ease: "easeOut", delay }}
          />
        </svg>

        {last && (
          <span
            className="absolute size-2 -translate-x-1/2 -translate-y-1/2"
            style={{
              left: `${(last.x / W) * 100}%`,
              top: `${(last.y / H) * 100}%`,
            }}
          >
            <span
              className="absolute inset-0 animate-ping rounded-full opacity-60"
              style={{ backgroundColor: color }}
            />
            <span
              className="absolute inset-0 rounded-full"
              style={{ backgroundColor: color }}
            />
          </span>
        )}
      </div>
    </div>
  );
}