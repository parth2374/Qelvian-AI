"""
One-time refactor:
  1. Moves each agent's backstory prompt out of app/crew/agents.py into
     app/crew/default_prompts.py (text is copied exactly, nothing is retyped).
  2. Makes agents.py read prompt + max turns through app/crew/agent_settings.py.

Run once from the project root:   python scripts/extract_agent_prompts.py
"""
import re
import sys
from pathlib import Path

AGENTS_FILE = Path("app/crew/agents.py")
PROMPTS_FILE = Path("app/crew/default_prompts.py")

FUNCTIONS = {
    "researcher": "create_researcher",
    "developer": "create_developer",
    "tester": "create_tester",
    "reviewer": "create_reviewer",
}

with open(AGENTS_FILE, "r", encoding="utf-8", newline="") as handle:
    source = handle.read()

if "resolve_backstory" in source:
    sys.exit("agents.py already uses resolve_backstory. Nothing to do.")

newline = "\r\n" if "\r\n" in source else "\n"


# Only touch the live code: the live definition of each function
# is the one that is NOT commented out.
def live_def_start(name: str) -> int:
    matches = list(re.finditer(rf"^def {name}\(", source, re.M))
    if len(matches) != 1:
        sys.exit(f"Expected exactly one live 'def {name}(', found {len(matches)}.")
    return matches[0].start()


starts = {key: live_def_start(fn) for key, fn in FUNCTIONS.items()}
order = sorted(starts.items(), key=lambda item: item[1])

prompts = {}
pieces = []

for index, (key, start) in enumerate(order):
    end = order[index + 1][1] if index + 1 < len(order) else len(source)
    block = source[start:end]

    match = re.search(r'backstory="""(.*?)""",', block, re.S)
    if not match:
        sys.exit(f"Could not find the backstory block in {FUNCTIONS[key]}.")
    prompts[key] = match.group(1)

    block = (
        block[: match.start()]
        + f'backstory=resolve_backstory(workspace, "{key}"),'
        + block[match.end():]
    )

    block, count = re.subn(
        r"^(\s+)max_iter=10,",
        rf'\1max_iter=resolve_max_turns(workspace, "{key}"),',
        block,
        flags=re.M,
    )
    if count != 1:
        sys.exit(f"Expected one 'max_iter=10,' in {FUNCTIONS[key]}, found {count}.")

    pieces.append((start, end, block))

new_source = source[: order[0][1]]
for start, end, block in pieces:
    new_source += block

# Import goes right above the first live function.
import_line = (
    "from app.crew.agent_settings import resolve_backstory, resolve_max_turns"
    + newline
    + newline
)
first_def = re.search(r"^def create_llm\(", new_source, re.M)
if not first_def:
    sys.exit("Could not find 'def create_llm(' to place the import.")
new_source = new_source[: first_def.start()] + import_line + new_source[first_def.start():]

constant_names = {
    "researcher": "RESEARCHER_INSTRUCTIONS",
    "developer": "DEVELOPER_INSTRUCTIONS",
    "tester": "TESTER_INSTRUCTIONS",
    "reviewer": "REVIEWER_INSTRUCTIONS",
}

out = ['"""Default agent instructions (moved out of agents.py unchanged)."""' + newline + newline]
for key in ("researcher", "developer", "tester", "reviewer"):
    out.append(f'{constant_names[key]} = """{prompts[key]}"""' + newline + newline)

with open(PROMPTS_FILE, "w", encoding="utf-8", newline="") as handle:
    handle.write("".join(out))

with open(AGENTS_FILE, "w", encoding="utf-8", newline="") as handle:
    handle.write(new_source)

print("Done. Wrote", PROMPTS_FILE, "and updated", AGENTS_FILE)