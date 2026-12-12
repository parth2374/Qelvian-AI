"""
Shows what an agent will actually be told for a workspace, without running
any model. Handy to check custom instructions, skills, max turns and the
Active switch.

Usage (from the project root):
    python scripts/preview_agent_prompt.py <path-to-workspace-folder> <agent>

    agent = researcher | developer | tester | reviewer
"""
import sys
from pathlib import Path

# Make "app" importable when run as: python scripts/preview_agent_prompt.py
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.crew.agent_settings import (
    AGENT_KEYS,
    config_path,
    is_agent_active,
    resolve_backstory,
    resolve_max_turns,
)

if len(sys.argv) != 3 or sys.argv[2] not in AGENT_KEYS:
    sys.exit(__doc__)

workspace, agent = sys.argv[1], sys.argv[2]

print("Config file :", config_path(workspace))
print("Active      :", is_agent_active(workspace, agent))
print("Max turns   :", resolve_max_turns(workspace, agent))

prompt = resolve_backstory(workspace, agent)

print("Prompt size :", len(prompt), "characters")

print("\n----- START OF THE PROMPT -----\n")
print(prompt[:300].rstrip(), "...")

marker = "Enabled skills (apply these in your work):"

print("\n----- SKILLS APPENDED TO THE PROMPT -----\n")

if marker in prompt:
    print(prompt[prompt.index(marker):].rstrip())
else:
    print("(none: no skills are attached to this agent)")