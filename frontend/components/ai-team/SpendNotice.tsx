import { CircleAlert } from "lucide-react";

import { formatMoney } from "@/lib/format";
import type { TeamAgent } from "./AgentCard";

export default function SpendNotice({
  agents,
  creditsBalanceCents,
}: {
  agents: TeamAgent[];
  creditsBalanceCents: number | null;
}) {
  const messages: string[] = [];

  if (creditsBalanceCents !== null && creditsBalanceCents <= 0) {
    messages.push("You have used all of your free credits, so new runs are paused.");
  }

  for (const agent of agents) {
    if (agent.isActive && agent.spentCents >= agent.monthlyBudgetCents) {
      messages.push(
        `${agent.name} has used its monthly budget (${formatMoney(agent.spentCents)}). New runs are paused until you raise it or the month resets.`
      );
    }
  }

  if (messages.length === 0) {
    return null;
  }

  return (
    <div
      className="flex gap-3 rounded-2xl border border-red-500/30 bg-red-500/10 p-4 text-sm"
      role="alert"
    >
      <CircleAlert className="mt-0.5 size-4 shrink-0 text-red-400" />

      <ul className="space-y-1 text-red-200">
        {messages.map((message) => (
          <li key={message}>{message}</li>
        ))}
      </ul>
    </div>
  );
}