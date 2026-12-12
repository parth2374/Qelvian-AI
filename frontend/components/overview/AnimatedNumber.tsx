"use client";

import { useEffect } from "react";
import {
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";

// Counts up from 0 to `value` whenever `value` changes.
export default function AnimatedNumber({
  value,
  format = (n: number) => Math.round(n).toLocaleString(),
  duration = 1.1,
  delay = 0,
  className,
}: {
  value: number;
  format?: (n: number) => string;
  duration?: number;
  delay?: number;
  className?: string;
}) {
  const reduce = useReducedMotion();
  const motionValue = useMotionValue(reduce ? value : 0);
  const text = useTransform(motionValue, (latest) => format(latest));

  useEffect(() => {
    if (reduce) {
      motionValue.set(value);
      return;
    }

    const controls = animate(motionValue, value, {
      duration,
      delay,
      ease: "easeOut",
    });

    return () => controls.stop();
  }, [value, reduce, duration, delay, motionValue]);

  return <motion.span className={className}>{text}</motion.span>;
}