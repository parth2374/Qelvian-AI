import type { AgentKey } from "@/convex/agentCatalog";

export const OFF_EFFECTS: Record<AgentKey, string> = {
  researcher:
    "Researcher is off: tasks run without a research step, so the Developer starts from your request alone.",
  developer:
    "Developer is off: tasks can't run, because nobody is left to make the changes.",
  tester:
    "Tester is off: no tests run, including the final check before a pull request is created.",
  reviewer:
    "Reviewer is off: changes get no AI review and are marked \"needs attention\".",
};