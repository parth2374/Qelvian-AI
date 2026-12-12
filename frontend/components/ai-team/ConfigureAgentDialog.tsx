"use client";

import { useState } from "react";
import { useMutation } from "convex/react";
import { Check, Loader2, RotateCcw } from "lucide-react";

import { api } from "@/convex/_generated/api";
import {
  availableSkillKeys,
  getAgentDefinition,
  MAX_INSTRUCTIONS_LENGTH,
  MAX_TURNS,
  MIN_TURNS,
  SKILLS,
} from "@/convex/agentCatalog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  formatBudget,
  formatMoney,
  monthName,
  nextMonthStart,
  percentOf,
} from "@/lib/format";
import { cn } from "@/lib/utils";
import { AGENT_THEME } from "./agent-theme";
import type { TeamAgent } from "./AgentCard";
import UsageBar from "./UsageBar";
import { OFF_EFFECTS } from "./agent-effects";

export type AgentDefaults = {
  instructions: string;
  maxTurns: number;
};

export default function ConfigureAgentDialog({
  agent,
  repositoryFullName,
  month,
  defaults,
  defaultsState,
  onClose,
}: {
  agent: TeamAgent;
  repositoryFullName: string | null;
  month: string;
  defaults: AgentDefaults | null;
  defaultsState: "loading" | "ready" | "error";
  onClose: () => void;
}) {
  const updateAgentConfig = useMutation(api.agents.updateAgentConfig);

  const theme = AGENT_THEME[agent.key];
  const Icon = theme.icon;
  const definition = getAgentDefinition(agent.key);
  const allowedSkills = new Set(availableSkillKeys(agent.key));

  const [isActive, setIsActive] = useState(agent.isActive);
  const [description, setDescription] = useState(agent.description);
  // null = the user has not touched the instructions box.
  const [draft, setDraft] = useState<string | null>(null);
  const [skills, setSkills] = useState<string[]>(agent.skills);
  const [budgetText, setBudgetText] = useState(
    String(agent.monthlyBudgetCents / 100)
  );
  const [turnsText, setTurnsText] = useState(String(agent.maxTurns));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The one-line instruction each enabled skill adds to the prompt.
  const selectedSkillPrompts = SKILLS.filter(
    (skill) => skills.includes(skill.key) && allowedSkills.has(skill.key)
  ).map((skill) => skill.prompt);

  // ---- instructions -------------------------------------------------
  const defaultText = defaults?.instructions ?? null;
  const savedText = agent.instructions ?? defaultText ?? "";
  const text = draft ?? savedText;

  const instructionsLocked =
    defaultsState !== "ready" && agent.instructions === null;

  const effectiveText = (draft ?? agent.instructions ?? defaultText ?? "").trim();

  // Same as the backend default (or empty) = no override, so it keeps
  // following the backend default.
  const instructionsToSave =
    !effectiveText ||
    (defaultText !== null && effectiveText === defaultText.trim())
      ? undefined
      : effectiveText;

  const instructionsChanged =
    (instructionsToSave ?? null) !== (agent.instructions ?? null);

  const canReset =
    defaultText !== null && text.trim() !== defaultText.trim();

  // ---- validation ---------------------------------------------------
  const budgetNumber = Number(budgetText);
  const budgetCents = Math.round(budgetNumber * 100);
  const budgetError =
    budgetText.trim() === "" ||
    !Number.isFinite(budgetNumber) ||
    budgetNumber < 0 ||
    budgetNumber > 10000
      ? "Enter an amount from $0 to $10,000."
      : null;

  const turns = Number(turnsText);
  const turnsError =
    turnsText.trim() === "" ||
    !Number.isInteger(turns) ||
    turns < MIN_TURNS ||
    turns > MAX_TURNS
      ? `Enter a whole number from ${MIN_TURNS} to ${MAX_TURNS}.`
      : null;

  const descriptionError = description.trim()
    ? null
    : "Add a short description.";

  const hasChanges =
    isActive !== agent.isActive ||
    description.trim() !== agent.description ||
    instructionsChanged ||
    [...skills].sort().join() !== [...agent.skills].sort().join() ||
    (!budgetError && budgetCents !== agent.monthlyBudgetCents) ||
    (!turnsError && turns !== agent.maxTurns);

  const canSave =
    hasChanges && !budgetError && !turnsError && !descriptionError && !saving;

  // ---- spending card ------------------------------------------------
  const usedPercent = percentOf(agent.spentCents, agent.monthlyBudgetCents);

  function toggleSkill(key: string) {
    setSkills((previous) =>
      previous.includes(key)
        ? previous.filter((item) => item !== key)
        : [...previous, key]
    );
  }

  async function handleSave() {
    setSaving(true);
    setError(null);

    try {
      await updateAgentConfig({
        agentId: agent._id,
        description: description.trim(),
        ...(instructionsToSave ? { instructions: instructionsToSave } : {}),
        skills: skills.filter((key) => allowedSkills.has(key)),
        monthlyBudgetCents: budgetCents,
        maxTurns: turns,
        isActive,
      });

      onClose();
    } catch (saveError) {
      console.error("Could not save agent settings:", saveError);
      setError("Could not save changes. Please try again.");
      setSaving(false);
    }
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent className="flex max-h-[92dvh] flex-col gap-0 overflow-hidden p-0 sm:max-w-3xl">
        {/* Header */}
        <div className="flex flex-wrap items-center gap-3 border-b p-4 pr-12 sm:p-5 sm:pr-14">
          <div
            className={cn(
              "flex size-11 shrink-0 items-center justify-center rounded-xl text-white",
              theme.tile
            )}
          >
            <Icon className="size-5" />
          </div>

          <div className="min-w-0 flex-1">
            <DialogTitle>Configure {agent.name}</DialogTitle>
            <DialogDescription className="truncate">
              {repositoryFullName ? (
                <>
                  Works on{" "}
                  <span className="font-mono text-foreground">
                    {repositoryFullName}
                  </span>
                  .{" "}
                </>
              ) : null}
              Changes apply to its next run.
            </DialogDescription>
          </div>

          <label className="flex items-center gap-2 text-sm">
            Active
            <Switch
              checked={isActive}
              onCheckedChange={setIsActive}
              aria-label={`${agent.name} active`}
            />
          </label>
        </div>

        {!isActive && (
          <p
            className="border-b bg-amber-500/10 px-4 py-2 text-xs text-amber-300 sm:px-5"
            role="status"
          >
            {OFF_EFFECTS[agent.key]}
          </p>
        )}

        {/* Body */}
        <div className="flex-1 overflow-y-auto">
          <div className="grid gap-6 p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_16rem]">
            <div className="flex min-w-0 flex-col gap-6">
              {/* Description */}
              <div className="flex flex-col gap-2">
                <label htmlFor="agent-description" className="text-sm font-medium">
                  Description
                </label>
                <Textarea
                  id="agent-description"
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  maxLength={500}
                  className="min-h-20 resize-y"
                />
                {descriptionError && (
                  <p className="text-xs text-red-400">{descriptionError}</p>
                )}
              </div>

              {/* Instructions */}
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="agent-instructions"
                    className="text-sm font-medium"
                  >
                    Instructions
                  </label>

                  {canReset && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setDraft(defaultText)}
                    >
                      <RotateCcw />
                      Reset to default
                    </Button>
                  )}
                </div>

                <Textarea
                  id="agent-instructions"
                  value={instructionsLocked ? "" : text}
                  onChange={(event) => setDraft(event.target.value)}
                  maxLength={MAX_INSTRUCTIONS_LENGTH}
                  disabled={instructionsLocked}
                  placeholder={
                    defaultsState === "loading"
                      ? "Loading the default instructions…"
                      : defaultsState === "error"
                        ? "Could not load the default instructions. Is the backend running?"
                        : ""
                  }
                  className="min-h-56 resize-y font-mono text-xs leading-relaxed"
                />

                <div className="flex items-start justify-between gap-3 text-xs text-muted-foreground">
                  <p>
                    The agent&apos;s system prompt, in Markdown.
                    {instructionsToSave === undefined && !instructionsLocked
                      ? " Using the default."
                      : ""}
                  </p>
                  <p className="shrink-0">
                    {text.length}/{MAX_INSTRUCTIONS_LENGTH}
                  </p>
                </div>
              </div>

              {/* Skills */}
              <div className="flex flex-col gap-2">
                <p className="text-sm font-medium">
                  Skills{" "}
                  <span className="font-normal text-muted-foreground">
                    ({skills.length} attached)
                  </span>
                </p>

                <div className="flex flex-wrap gap-2">
                  {SKILLS.map((skill) => {
                    const available = allowedSkills.has(skill.key);
                    const selected = skills.includes(skill.key);

                    const missing = skill.requiredTools.filter(
                      (tool) => !definition?.tools.includes(tool)
                    );

                    return (
                      <button
                        key={skill.key}
                        type="button"
                        disabled={!available}
                        aria-pressed={selected}
                        title={
                          available
                            ? skill.description
                            : `Not available: ${agent.name} has no ${missing.join(", ")} tool.`
                        }
                        onClick={() => toggleSkill(skill.key)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs transition",
                          selected && available
                            ? theme.chip
                            : "text-muted-foreground hover:bg-accent/50",
                          !available && "cursor-not-allowed opacity-40"
                        )}
                      >
                        {selected && available && <Check className="size-3" />}
                        {skill.name}
                      </button>
                    );
                  })}
                </div>

                <p className="text-xs text-muted-foreground">
                  Each enabled skill adds one line to the end of this agent&apos;s instructions on its next run. Skills the agent has no tools for are unavailable.
                </p>

                {selectedSkillPrompts.length > 0 && (
                  <details className="rounded-lg border bg-muted/30 p-3 text-xs">
                    <summary className="cursor-pointer text-muted-foreground">
                      See what gets added ({selectedSkillPrompts.length})
                    </summary>

                    <ul className="mt-2 list-disc space-y-1 pl-4">
                      {selectedSkillPrompts.map((prompt) => (
                        <li key={prompt}>{prompt}</li>
                      ))}
                    </ul>
                  </details>
                )}
              </div>

              {/* Budget + turns */}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <label htmlFor="agent-budget" className="text-sm font-medium">
                    Monthly budget
                  </label>

                  <div className="relative">
                    <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">
                      $
                    </span>
                    <Input
                      id="agent-budget"
                      inputMode="decimal"
                      value={budgetText}
                      onChange={(event) => setBudgetText(event.target.value)}
                      className="pr-16 pl-7"
                    />
                    <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-xs text-muted-foreground">
                      / month
                    </span>
                  </div>

                  {budgetError ? (
                    <p className="text-xs text-red-400">{budgetError}</p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Covers model and tool spend. New runs are blocked once
                      it&apos;s used up, until it resets on{" "}
                      {nextMonthStart(month)}.
                    </p>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  <label htmlFor="agent-turns" className="text-sm font-medium">
                    Max turns
                  </label>

                  <Input
                    id="agent-turns"
                    inputMode="numeric"
                    value={turnsText}
                    onChange={(event) => setTurnsText(event.target.value)}
                  />

                  {turnsError ? (
                    <p className="text-xs text-red-400">{turnsError}</p>
                  ) : (
                    <p className="text-xs text-muted-foreground">
                      Model calls this agent can make per task step, from{" "}
                      {MIN_TURNS} to {MAX_TURNS}. Default for this role:{" "}
                      {defaults?.maxTurns ?? definition?.defaultMaxTurns ?? 10}.
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Spending card */}
            <aside className="h-fit rounded-xl border bg-card p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">Spending</p>
                <p className="text-xs text-muted-foreground">
                  {monthName(month)}
                </p>
              </div>

              <p className="mt-3 text-2xl font-semibold tracking-tight">
                {formatMoney(agent.spentCents)}
                <span className="ml-1 text-sm font-normal text-muted-foreground">
                  / {formatBudget(agent.monthlyBudgetCents)}
                </span>
              </p>

              <div className="mt-2">
                <UsageBar percent={usedPercent} barClassName={theme.bar} />
              </div>

              <p className="mt-2 text-xs text-muted-foreground">
                {agent.spentCents > 0 && usedPercent === 0 ? "<1" : usedPercent}%
                used · {agent.runCount} run{agent.runCount === 1 ? "" : "s"}
              </p>
            </aside>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-end gap-2 border-t p-4 sm:p-5">
          {error && (
            <p className="mr-auto text-xs text-red-400" role="alert">
              {error}
            </p>
          )}

          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancel
          </Button>

          <Button onClick={handleSave} disabled={!canSave}>
            {saving && <Loader2 className="animate-spin" />}
            Save changes
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}