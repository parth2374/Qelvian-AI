export const AGENT_KEYS = [
  "researcher",
  "developer",
  "tester",
  "reviewer",
] as const;

export type AgentKey = (typeof AGENT_KEYS)[number];

// Free credits every new user receives ($50.00), in cents.
export const STARTER_CREDITS_CENTS = 5000;

export const MIN_TURNS = 5;
export const MAX_TURNS = 200;
export const MAX_INSTRUCTIONS_LENGTH = 8000;

// Backend stage name -> which agent does that work.
export const STAGE_TO_AGENT: Record<string, AgentKey> = {
  research: "researcher",
  development: "developer",
  baseline_testing: "tester",
  testing: "tester",
  final_verification: "tester",
  review: "reviewer",
};

export type SkillDefinition = {
  key: string;
  name: string;
  description: string;
  // Snippet appended to the agent's instructions when the skill is on.
  prompt: string;
  // Backend tools an agent must have to use this skill.
  requiredTools: string[];
};

export const SKILLS: SkillDefinition[] = [
  {
    key: "requirements-analysis",
    name: "Requirements analysis",
    description: "Turn rough requests into clear, scoped requirements.",
    prompt: "Clarify what the requester needs and why before proposing work.",
    requiredTools: [],
  },
  {
    key: "task-breakdown",
    name: "Task breakdown",
    description: "Split work into small, ordered steps.",
    prompt: "Break the work into small ordered tasks that fit one pull request.",
    requiredTools: [],
  },
  {
    key: "acceptance-criteria",
    name: "Acceptance criteria",
    description: "Define testable conditions for done.",
    prompt: "Write explicit, testable acceptance criteria for every task.",
    requiredTools: [],
  },
  {
    key: "codebase-exploration",
    name: "Codebase exploration",
    description: "Navigate the repository to find relevant code.",
    prompt: "Explore the repository thoroughly and cite the exact files you rely on.",
    requiredTools: ["list_repository_files", "read_file"],
  },
  {
    key: "technical-writing",
    name: "Technical writing",
    description: "Write precise, concise technical explanations.",
    prompt: "Write precise, concise technical explanations with no filler.",
    requiredTools: [],
  },
  {
    key: "feature-implementation",
    name: "Feature implementation",
    description: "Build new functionality following existing patterns.",
    prompt: "Implement features by following the repository's existing patterns.",
    requiredTools: ["write_file"],
  },
  {
    key: "bug-fixing",
    name: "Bug fixing",
    description: "Find root causes and fix them minimally.",
    prompt: "Find the root cause of bugs and apply the smallest correct fix.",
    requiredTools: ["write_file"],
  },
  {
    key: "refactoring",
    name: "Refactoring",
    description: "Improve structure without changing behavior.",
    prompt: "Refactor for clarity without changing behavior.",
    requiredTools: ["write_file"],
  },
  {
    key: "git-workflow",
    name: "Git workflow",
    description: "Keep changes tidy and reviewable.",
    prompt: "Check git status and diff so changes stay focused and reviewable.",
    requiredTools: ["git_status", "git_diff"],
  },
  {
    key: "dependency-management",
    name: "Dependency management",
    description: "Add and upgrade packages safely.",
    prompt: "Add or upgrade dependencies carefully and verify nothing else breaks.",
    requiredTools: ["run_terminal_command", "write_file"],
  },
  {
    key: "code-review",
    name: "Code review",
    description: "Review diffs for correctness and quality.",
    prompt: "Review the diff for correctness, readability and maintainability.",
    requiredTools: ["read_file", "git_diff"],
  },
  {
    key: "security-audit",
    name: "Security audit",
    description: "Spot vulnerabilities and unsafe patterns.",
    prompt: "Look for security issues such as injection, secrets and unsafe input handling.",
    requiredTools: ["read_file"],
  },
  {
    key: "performance-review",
    name: "Performance review",
    description: "Find slow or wasteful code.",
    prompt: "Flag performance problems such as needless work and heavy queries.",
    requiredTools: ["read_file"],
  },
  {
    key: "accessibility-review",
    name: "Accessibility review",
    description: "Check UI code for accessibility problems.",
    prompt: "Check UI changes for accessibility issues such as labels, contrast and keyboard use.",
    requiredTools: ["read_file"],
  },
  {
    key: "unit-testing",
    name: "Unit testing",
    description: "Run and judge unit tests.",
    prompt: "Run the unit tests and report exactly what passed and failed.",
    requiredTools: ["run_terminal_command"],
  },
  {
    key: "end-to-end-testing",
    name: "End-to-end testing",
    description: "Verify full user flows.",
    prompt: "Verify complete user flows end to end where the project supports it.",
    requiredTools: ["run_terminal_command"],
  },
  {
    key: "regression-testing",
    name: "Regression testing",
    description: "Make sure old behavior still works.",
    prompt: "Confirm existing behavior still works after the change.",
    requiredTools: ["run_terminal_command"],
  },
  {
    key: "bug-reporting",
    name: "Bug reporting",
    description: "Write clear, reproducible bug reports.",
    prompt: "Report bugs with clear reproduction steps and expected versus actual results.",
    requiredTools: [],
  },
];

export type AgentDefinition = {
  key: AgentKey;
  name: string;
  role: string;
  description: string;
  stages: string[];
  // Must match the tools wired up in app/crew/agents.py.
  tools: string[];
  defaultSkills: string[];
  defaultBudgetCents: number;
  defaultMaxTurns: number;
};

export const AGENTS: AgentDefinition[] = [
  {
    key: "researcher",
    name: "Researcher",
    role: "Senior Software Repository Researcher",
    description:
      "Studies the repository and works out exactly what needs to change before anyone writes code.",
    stages: ["research"],
    tools: ["list_repository_files", "read_file"],
    defaultSkills: [
      "requirements-analysis",
      "codebase-exploration",
      "technical-writing",
    ],
    defaultBudgetCents: 800,
    defaultMaxTurns: 10,
  },
  {
    key: "developer",
    name: "Developer",
    role: "Software Developer",
    description:
      "Implements the plan by editing files and running commands inside the sandbox.",
    stages: ["development"],
    tools: [
      "list_repository_files",
      "read_file",
      "write_file",
      "delete_file",
      "move_file",
      "run_terminal_command",
      "git_status",
      "git_diff",
    ],
    defaultSkills: [
      "feature-implementation",
      "bug-fixing",
      "refactoring",
      "git-workflow",
    ],
    defaultBudgetCents: 2200,
    defaultMaxTurns: 10,
  },
  {
    key: "tester",
    name: "Tester",
    role: "Software Tester",
    description:
      "Runs the project's checks and verifies the change works and nothing else broke.",
    stages: ["baseline_testing", "testing", "final_verification"],
    tools: [
      "list_repository_files",
      "read_file",
      "run_terminal_command",
      "git_status",
      "git_diff",
    ],
    defaultSkills: ["unit-testing", "regression-testing", "bug-reporting"],
    defaultBudgetCents: 1200,
    defaultMaxTurns: 10,
  },
  {
    key: "reviewer",
    name: "Reviewer",
    role: "Code Reviewer",
    description:
      "Reviews the final diff for correctness, quality and security before it is approved.",
    stages: ["review"],
    tools: ["list_repository_files", "read_file", "git_status", "git_diff"],
    defaultSkills: ["code-review", "security-audit", "performance-review"],
    defaultBudgetCents: 800,
    defaultMaxTurns: 10,
  },
];

export function getAgentDefinition(key: AgentKey) {
  return AGENTS.find((agent) => agent.key === key);
}

// Skills an agent is allowed to use, based on the tools it really has.
export function availableSkillKeys(agentKey: AgentKey): string[] {
  const agent = getAgentDefinition(agentKey);

  if (!agent) return [];

  return SKILLS.filter((skill) =>
    skill.requiredTools.every((tool) => agent.tools.includes(tool))
  ).map((skill) => skill.key);
}

// "YYYY-MM" in UTC. Used to group spend by month.
export function monthKey(timestamp: number) {
  return new Date(timestamp).toISOString().slice(0, 7);
}

// ["2026-06", ..., "2026-11"]: the last `count` months, oldest first.
export function previousMonths(month: string, count: number) {
  const [year, mon] = month.split("-").map(Number);

  return Array.from({ length: count }, (_, index) =>
    new Date(Date.UTC(year, mon - 1 - (count - 1 - index), 1))
      .toISOString()
      .slice(0, 7)
  );
}