import { TriangleAlert } from "lucide-react";

import { OFF_EFFECTS } from "./agent-effects";
import type { TeamAgent } from "./AgentCard";

export default function AgentOffNotice({ agents }: { agents: TeamAgent[] }) {
  const turnedOff = agents.filter((agent) => !agent.isActive);

  if (turnedOff.length === 0) {
    return null;
  }

  return (
    <div
      className="flex gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm"
      role="status"
    >
      <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-400" />

      <ul className="space-y-1 text-amber-200">
        {turnedOff.map((agent) => (
          <li key={agent._id}>{OFF_EFFECTS[agent.key]}</li>
        ))}
      </ul>
    </div>
  );
}