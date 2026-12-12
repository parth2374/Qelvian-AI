"""
Per-workspace agent settings.

The web app saves a user's changes (custom instructions, max turns, skills)
in Convex and sends them with each run. The API writes them to
<workspace>/.ase/agent_config.json. Agents run inside the Docker sandbox,
where that folder is /workspace/.ase, so this module reads the same file
from there. When nothing is customised, the original defaults are used.
"""

import json
import os

from app.crew.default_prompts import (
    DEVELOPER_INSTRUCTIONS,
    LANGUAGE_GUIDE,
    RESEARCHER_INSTRUCTIONS,
    REVIEWER_INSTRUCTIONS,
    TESTER_INSTRUCTIONS,
)

AGENT_KEYS = ("researcher", "developer", "tester", "reviewer")

MIN_TURNS = 5
MAX_TURNS = 200

# These numbers mirror what agents.py used before this change.
AGENT_DEFAULTS = {
    "researcher": {
        "instructions": RESEARCHER_INSTRUCTIONS,
        "max_turns": 10,
        "max_execution_seconds": 600,
    },
    "developer": {
        "instructions": DEVELOPER_INSTRUCTIONS,
        "max_turns": 10,
        "max_execution_seconds": 1800,
    },
    "tester": {
        "instructions": TESTER_INSTRUCTIONS,
        "max_turns": 10,
        "max_execution_seconds": 1200,
    },
    "reviewer": {
        "instructions": REVIEWER_INSTRUCTIONS,
        "max_turns": 10,
        "max_execution_seconds": 900,
    },
}


def config_path(workspace: str) -> str:
    return os.path.join(workspace, ".ase", "agent_config.json")


def _exclude_control_dir_from_git(workspace: str) -> None:
    """Keep .ase/ out of commits using the repo's local, uncommitted exclude file."""
    info_dir = os.path.join(workspace, ".git", "info")

    if not os.path.isdir(info_dir):
        return

    exclude_file = os.path.join(info_dir, "exclude")

    try:
        existing = ""

        if os.path.exists(exclude_file):
            with open(exclude_file, "r", encoding="utf-8") as file:
                existing = file.read()

        if ".ase/" not in existing.splitlines():
            with open(exclude_file, "a", encoding="utf-8") as file:
                if existing and not existing.endswith("\n"):
                    file.write("\n")
                file.write(".ase/\n")
    except OSError:
        pass


def write_agent_config(workspace: str, config: dict | None) -> None:
    """Called by the API before a run. No config removes any old file."""
    path = config_path(workspace)

    if not config:
        try:
            os.remove(path)
        except FileNotFoundError:
            pass
        return

    os.makedirs(os.path.dirname(path), exist_ok=True)

    with open(path, "w", encoding="utf-8") as file:
        json.dump(config, file)

    _exclude_control_dir_from_git(workspace)


def load_agent_settings(workspace: str, key: str) -> dict:
    try:
        with open(config_path(workspace), "r", encoding="utf-8") as file:
            data = json.load(file)

        settings = data.get("agents", {}).get(key, {})

        return settings if isinstance(settings, dict) else {}
    except (OSError, ValueError, AttributeError):
        return {}


def ordered_models(workspace: str | None, models: list[str]) -> list[str]:
    try:
        with open(config_path(workspace), "r", encoding="utf-8") as file:
            preferred = json.load(file).get("preferredModel")
    except (OSError, TypeError, ValueError, AttributeError):
        preferred = None

    if preferred not in models:
        return list(models)

    return [preferred, *[model for model in models if model != preferred]]


def resolve_backstory(workspace: str, key: str) -> str:
    settings = load_agent_settings(workspace, key)

    custom = settings.get("instructions")
    text = (
        custom
        if isinstance(custom, str) and custom.strip()
        else AGENT_DEFAULTS[key]["instructions"]
    )

    skill_prompts = [
        prompt.strip()
        for prompt in settings.get("skillPrompts", [])
        if isinstance(prompt, str) and prompt.strip()
    ]

    if skill_prompts:
        text = (
            text.rstrip()
            + "\n\nEnabled skills (apply these in your work):\n"
            + "\n".join(f"- {prompt}" for prompt in skill_prompts)
            + "\n"
        )

    # Applies to every agent, including ones with custom instructions.
    text = text.rstrip() + "\n\n" + LANGUAGE_GUIDE.strip() + "\n"

    return text


def resolve_max_turns(workspace: str, key: str) -> int:
    value = load_agent_settings(workspace, key).get("maxTurns")

    if (
        isinstance(value, int)
        and not isinstance(value, bool)
        and MIN_TURNS <= value <= MAX_TURNS
    ):
        return value

    return AGENT_DEFAULTS[key]["max_turns"]

# =====================================================
# Active switch (turning an agent off)
# =====================================================

# Which agent performs each pipeline stage (names used in runner.py).
STAGE_TO_AGENT = {
    "research": "researcher",
    "development": "developer",
    "baseline_testing": "tester",
    "testing": "tester",
    "final_verification": "tester",
    "review": "reviewer",
}

AGENT_LABELS = {
    "researcher": "Researcher",
    "developer": "Developer",
    "tester": "Tester",
    "reviewer": "Reviewer",
}


def is_agent_active(workspace: str, key: str) -> bool:
    """Agents are on unless the user explicitly turned them off."""
    return load_agent_settings(workspace, key).get("isActive", True) is not False


def skipped_stage_result(stage_name: str) -> str:
    """
    Stand-in report for a stage whose agent is turned off. The wording is
    chosen so the rest of the pipeline keeps working:
      - research: still contains an implementation plan section
      - review:   carries an explicit verdict that fails closed
      - testing:  avoids the phrases that mark a verification as failed
    """
    key = STAGE_TO_AGENT.get(stage_name)
    label = AGENT_LABELS.get(key, "This agent")

    if stage_name == "research":
        return (
            "## IMPLEMENTATION PLAN\n\n"
            f"The {label} agent is turned off, so no research was done. "
            "Implement the user's request directly: first explore the "
            "repository yourself to find the relevant code, then make the "
            "smallest correct change.\n"
        )

    if key == "reviewer":
        return (
            f"The {label} agent is turned off, so this change was not "
            "reviewed by AI.\n\n"
            "REVIEW STATUS: NEEDS_ATTENTION\n"
        )

    if key == "tester":
        return (
            f"Testing was skipped because the {label} agent is turned off "
            "in AI Team. No tests were run.\n"
        )

    return f"The {label} agent is turned off, so this stage was skipped.\n"