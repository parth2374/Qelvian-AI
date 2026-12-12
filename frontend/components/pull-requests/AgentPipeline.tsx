"use client";

import { Fragment } from "react";
import { motion, useReducedMotion } from "framer-motion";

import { AGENT_THEME } from "@/components/ai-team/agent-theme";
import type { AgentKey } from "@/convex/agentCatalog";
import { cn } from "@/lib/utils";
import { AGENT_ORDER } from "./pr-shared";
import { AnimatedCheck } from "./PrMotion";

function Connector({
  delay,
  active,
}: {
  delay: number;
  active: boolean;
}) {
  const reduce = useReducedMotion();

  return (
    <span className="relative hidden h-px w-6 overflow-hidden sm:block">
      <motion.span
        className="absolute inset-0 origin-left bg-border"
        initial={{ scaleX: 0 }}
        animate={{ scaleX: 1 }}
        transition={{ duration: 0.3, delay }}
      />
      {/* A light packet travelling from one agent to the next. */}
      {active && !reduce && (
        <motion.span
          className="absolute -top-px h-0.75 w-3 rounded-full bg-emerald-400"
          initial={{ x: -12 }}
          animate={{ x: 28 }}
          transition={{
            duration: 1.3,
            delay: delay + 0.6,
            repeat: Infinity,
            repeatDelay: 2.4,
            ease: "easeInOut",
          }}
        />
      )}
    </span>
  );
}

export default function AgentPipeline({
  completed,
  names,
  baseDelay = 0.25,
}: {
  completed: AgentKey[];
  names: Record<string, string>;
  baseDelay?: number;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-2 sm:gap-x-1">
      {AGENT_ORDER.map((key, index) => {
        const done = completed.includes(key);
        const theme = AGENT_THEME[key];
        const Icon = theme.icon;
        const delay = baseDelay + index * 0.18;

        return (
          <Fragment key={key}>
            {index > 0 && (
              <Connector
                delay={delay - 0.1}
                active={done && completed.includes(AGENT_ORDER[index - 1])}
              />
            )}

            <motion.div
              initial={{ opacity: 0, scale: 0.7, y: 8 }}
              animate={{ opacity: done ? 1 : 0.45, scale: 1, y: 0 }}
              whileHover={{ y: -2 }}
              transition={{
                type: "spring",
                stiffness: 380,
                damping: 22,
                delay,
              }}
              className={cn(
                "flex items-center gap-1.5 rounded-lg border px-2 py-1 text-xs font-medium",
                done
                  ? theme.chip
                  : "border-border bg-muted/30 text-muted-foreground"
              )}
            >
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-md text-white",
                  theme.tile
                )}
              >
                <Icon className="size-3" />
              </span>
              {names[key] ?? key}
              {done && (
                <AnimatedCheck
                  delay={delay + 0.15}
                  className="text-emerald-400"
                />
              )}
            </motion.div>
          </Fragment>
        );
      })}
    </div>
  );
}