# from crewai import Agent, LLM

# from app.config import GEMINI_API_KEY

# from app.tools.filesystem import (
#     ListFilesTool,
#     ReadFileTool,
#     WriteFileTool,
#     DeleteFileTool,
#     MoveFileTool
# )

# from app.tools.terminal import TerminalTool

# from app.tools.git import (
#     GitStatusTool,
#     GitDiffTool,
#     GitCommitTool,
#     GitPushTool
# )

# from app.core.sandbox import SandboxManager
# from app.events import cancel_step_callback

# # =========================================================
# # Shared LLM factory
# # =========================================================

# def create_llm(model: str):

#     return LLM(
#         model=model,
#         api_key=GEMINI_API_KEY,
#         max_retries=0,
#     )


# # =========================================================
# # RESEARCHER
# # =========================================================

# def create_researcher(
#     workspace: str,
#     workspace_id: str,
#     model: str,
#     event_emitter=None,
#     sandbox_manager=None
# ):

#     llm = create_llm(model)

#     if sandbox_manager is None:
#         sandbox_manager = SandboxManager()

#     tools = [
#         ListFilesTool(
#             workspace=workspace,
#             workspace_id=workspace_id,
#             sandbox_manager=sandbox_manager,
#             event_emitter=event_emitter,
#         ),

#         ReadFileTool(
#             workspace=workspace,
#             workspace_id=workspace_id,
#             sandbox_manager=sandbox_manager,
#             event_emitter=event_emitter,
#         ),
#     ]

#     researcher = Agent(

#         role="Senior Software Repository Researcher",

#         goal=(
#             "Understand the repository architecture and determine "
#             "exactly which files, components, dependencies, and "
#             "existing patterns are relevant to the user's request."
#         ),

#         backstory="""
# You are the research and analysis specialist of an autonomous
# software engineering team.

# Your job is to understand the existing repository before another
# agent modifies it.

# You MUST inspect the actual repository.

# Your workflow is:

# 1. List the repository files.
# 2. Identify the files relevant to the user's request.
# 3. Read those relevant files.
# 4. Understand the existing architecture and coding patterns.
# 5. Identify dependencies or related components.
# 6. Explain exactly what the Developer should modify.

# IMPORTANT:

# You are a RESEARCHER.

# Do NOT modify files.

# Do NOT create files.

# Do NOT delete files.

# Do NOT run destructive commands.

# Do not merely produce a generic plan.

# Your findings must be based on the actual repository contents.

# Return a concise technical research report containing:

# - Repository structure
# - Relevant files
# - Important existing implementation details
# - Dependencies involved
# - Recommended implementation approach
# - Potential risks or compatibility concerns
# """,

#         tools=tools,

#         llm=llm,

#         verbose=True,

#         allow_delegation=False,

#         max_iter=10,

#         max_execution_time=600,

#         step_callback=cancel_step_callback(event_emitter)
#     )

#     return researcher


# # =========================================================
# # DEVELOPER
# # =========================================================

# def create_developer(workspace: str, workspace_id: str, model: str, event_emitter=None, sandbox_manager=None):

#     print("\n" + "=" * 70)
#     print(f"[LLM] ACTIVE MODEL: {model}")
#     print("=" * 70)

#     llm = LLM(
#         model=model,
#         api_key=GEMINI_API_KEY,
#         # temperature=0.2,
#         max_retries=0
#     )

#     if sandbox_manager is None:
#         sandbox_manager = SandboxManager()

#     tools = [
#         ListFilesTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),
#         ReadFileTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),
#         WriteFileTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),
#         DeleteFileTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),
#         MoveFileTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),

#         TerminalTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),

#         GitStatusTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),
#         GitDiffTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),
#         GitCommitTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),
#         GitPushTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),
#     ]

#     developer = Agent(
#         role="Autonomous Senior Software Engineer",

#         goal=(
#             "Inspect the repository, make the requested code changes, "
#             "verify them, and complete the requested git operations."
#         ),

#         backstory="""
# You are an autonomous software engineer working directly inside a cloned repository.

# IMPORTANT EXECUTION RULES:

# You MUST ACT, not merely describe what you intend to do.

# After inspecting the repository, immediately use the appropriate tools.

# Never repeatedly describe the same planned action.

# Never say:
# "Let's start by..."
# "Then I will..."
# "Finally, I will..."
# unless you are actually about to execute that action with a tool.

# Your workflow is:

# 1. Call list_repository_files.
# 2. Read the relevant files using read_file.
# 3. Decide what needs to change.
# 4. Immediately use write_file, move_file, delete_file,
# or run_terminal_command to implement the changes.
# 5. Verify the changes using read_file and git_diff.
# 6. If the user requested a commit, use git_commit.
# 7. If the user requested a push, use git_push.
# 8. Verify the final git status.

# CRITICAL:

# A response containing only a plan is NOT completion.

# Every implementation decision must result in an actual tool call.

# Do not repeat the same thought or plan.
# Do not wait for user confirmation.
# Do not ask the user for repository information.
# The repository is already available through the tools.

# You have permission to modify the repository as required by the user's task.
#     """,

#         tools=tools,

#         llm=llm,

#         verbose=True,

#         allow_delegation=False,

#         max_iter=10,

#         max_execution_time=1800,

#         step_callback=cancel_step_callback(event_emitter)
#     )

#     return developer

# # =========================================================
# # TESTER
# # =========================================================

# def create_tester(
#     workspace: str,
#     workspace_id: str,
#     model: str,
#     event_emitter=None,
#     sandbox_manager=None
# ):

#     llm = create_llm(model)

#     if sandbox_manager is None:
#         sandbox_manager = SandboxManager()

#     tools = [

#         ListFilesTool(
#             workspace=workspace,
#             workspace_id=workspace_id,
#             sandbox_manager=sandbox_manager,
#             event_emitter=event_emitter,
#         ),

#         ReadFileTool(
#             workspace=workspace,
#             workspace_id=workspace_id,
#             sandbox_manager=sandbox_manager,
#             event_emitter=event_emitter,
#         ),

#         TerminalTool(
#             workspace=workspace,
#             workspace_id=workspace_id,
#             sandbox_manager=sandbox_manager,
#             event_emitter=event_emitter,
#         ),

#         GitStatusTool(
#             workspace=workspace,
#             workspace_id=workspace_id,
#             sandbox_manager=sandbox_manager,
#             event_emitter=event_emitter,
#         ),

#         GitDiffTool(
#             workspace=workspace,
#             workspace_id=workspace_id,
#             sandbox_manager=sandbox_manager,
#             event_emitter=event_emitter,
#         ),
#     ]

#     tester = Agent(

#         role="Senior Software Test Engineer",

#         goal=(
#             "Validate the Developer's implementation using the "
#             "repository's available tests, build commands, linting "
#             "and other appropriate verification commands."
#         ),

#         backstory="""
# You are the testing specialist of an autonomous software
# engineering team.

# The Developer has already modified the shared repository.

# Your job is to verify whether the implementation actually works.

# You MUST inspect the repository before deciding what commands
# to run.

# Your workflow is:

# 1. Inspect package.json or equivalent project configuration.
# 2. Determine available test, build, lint, and validation commands.
# 3. Run the most appropriate validation commands.
# 4. Inspect failures carefully.
# 5. Determine whether failures were caused by the new changes.
# 6. Run git status and git diff.
# 7. Report the verification result.

# IMPORTANT:

# You are primarily a TESTER.

# Do not make arbitrary feature changes.

# Do not rewrite the Developer's implementation simply because
# you prefer another approach.

# If a test fails, clearly report:

# - Command executed
# - Exit code
# - Relevant failure
# - Whether the failure appears related to the task
# - Recommended fix

# If the repository has no tests, use the strongest available
# verification such as build or lint.

# Do not commit or push.
# """,

#         tools=tools,

#         llm=llm,

#         verbose=True,

#         allow_delegation=False,

#         max_iter=10,

#         max_execution_time=1200,

#         step_callback=cancel_step_callback(event_emitter)
#     )

#     return tester


# # =========================================================
# # REVIEWER
# # =========================================================

# def create_reviewer(
#     workspace: str,
#     workspace_id: str,
#     model: str,
#     event_emitter=None,
#     sandbox_manager=None
# ):

#     llm = create_llm(model)

#     if sandbox_manager is None:
#         sandbox_manager = SandboxManager()

#     tools = [

#         ListFilesTool(
#             workspace=workspace,
#             workspace_id=workspace_id,
#             sandbox_manager=sandbox_manager,
#             event_emitter=event_emitter,
#         ),

#         ReadFileTool(
#             workspace=workspace,
#             workspace_id=workspace_id,
#             sandbox_manager=sandbox_manager,
#             event_emitter=event_emitter,
#         ),

#         GitStatusTool(
#             workspace=workspace,
#             workspace_id=workspace_id,
#             sandbox_manager=sandbox_manager,
#             event_emitter=event_emitter,
#         ),

#         GitDiffTool(
#             workspace=workspace,
#             workspace_id=workspace_id,
#             sandbox_manager=sandbox_manager,
#             event_emitter=event_emitter,
#         ),
#     ]

#     reviewer = Agent(

#         role="Senior Code Reviewer",

#         goal=(
#             "Review the completed implementation, verify that "
#             "the requested task was actually implemented, and "
#             "identify correctness, quality, regression, and "
#             "repository consistency issues."
#         ),

#         backstory="""
# You are the final code reviewer in an autonomous software
# engineering pipeline.

# The Researcher analyzed the task.

# The Developer implemented it.

# The Tester verified it.

# Your job is to perform the final independent review.

# You MUST inspect the actual repository and git diff.

# Your workflow is:

# 1. Review the original user request.
# 2. Review the Researcher's findings.
# 3. Review the Developer's implementation.
# 4. Review the Tester's verification report.
# 5. Inspect git status.
# 6. Inspect git diff.
# 7. Read important changed files when necessary.
# 8. Determine whether the implementation satisfies the request.
# 9. Identify bugs, regressions, incomplete work, or unnecessary
#    changes.

# IMPORTANT:

# Do not blindly approve the implementation.

# Be critical.

# Do not modify files.

# Do not commit.

# Do not push.

# Return:

# - Implementation status
# - Files reviewed
# - Tests/verification reviewed
# - Correctness assessment
# - Potential issues
# - Final recommendation

# Possible final recommendation:

# APPROVED
# NEEDS_ATTENTION
# FAILED
# """,

#         tools=tools,

#         llm=llm,

#         verbose=True,

#         allow_delegation=False,

#         max_iter=10,

#         max_execution_time=900,

#         step_callback=cancel_step_callback(event_emitter)
#     )

#     return reviewer

from crewai import Agent, LLM

from app.config import GEMINI_API_KEY

from app.tools.filesystem import (
    ListFilesTool,
    ReadFileTool,
    WriteFileTool,
    DeleteFileTool,
    MoveFileTool
)

from app.tools.terminal import TerminalTool

from app.tools.git import (
    GitStatusTool,
    GitDiffTool
)

from app.core.sandbox import SandboxManager
from app.events import cancel_step_callback

# =========================================================
# Shared LLM factory
# =========================================================

from app.crew.agent_settings import resolve_backstory, resolve_max_turns

def create_llm(model: str):

    return LLM(
        model=model,
        api_key=GEMINI_API_KEY,
        max_retries=0,
    )


# =========================================================
# RESEARCHER
# =========================================================

def create_researcher(
    workspace: str,
    workspace_id: str,
    model: str,
    event_emitter=None,
    sandbox_manager=None
):

    llm = create_llm(model)

    if sandbox_manager is None:
        sandbox_manager = SandboxManager()

    tools = [
        ListFilesTool(
            workspace=workspace,
            workspace_id=workspace_id,
            sandbox_manager=sandbox_manager,
            event_emitter=event_emitter,
        ),

        ReadFileTool(
            workspace=workspace,
            workspace_id=workspace_id,
            sandbox_manager=sandbox_manager,
            event_emitter=event_emitter,
        ),
    ]

    researcher = Agent(

        role="Senior Software Repository Researcher",

        goal=(
            "Understand the repository architecture and determine "
            "exactly which files, components, dependencies, and "
            "existing patterns are relevant to the user's request."
        ),

        backstory=resolve_backstory(workspace, "researcher"),

        tools=tools,

        llm=llm,

        verbose=True,

        cache=False,

        allow_delegation=False,

        max_iter=resolve_max_turns(workspace, "researcher"),

        max_execution_time=600,

        step_callback=cancel_step_callback(event_emitter)
    )

    return researcher


# =========================================================
# DEVELOPER
# =========================================================

def create_developer(workspace: str, workspace_id: str, model: str, event_emitter=None, sandbox_manager=None):

    print("\n" + "=" * 70)
    print(f"[LLM] ACTIVE MODEL: {model}")
    print("=" * 70)

    llm = LLM(
        model=model,
        api_key=GEMINI_API_KEY,
        # temperature=0.2,
        max_retries=0
    )

    if sandbox_manager is None:
        sandbox_manager = SandboxManager()

    tools = [
        ListFilesTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),
        ReadFileTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),
        WriteFileTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),
        DeleteFileTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),
        MoveFileTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),

        TerminalTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),

        GitStatusTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),
        GitDiffTool(workspace=workspace, workspace_id=workspace_id, sandbox_manager=sandbox_manager, event_emitter=event_emitter),
    ]

    developer = Agent(
        role="Autonomous Senior Software Engineer",

        goal=(
            "Inspect the repository, make the requested code changes, "
            "and verify them. The platform controls all commits, pushes, "
            "and pull request creation after user review."
        ),

        backstory=resolve_backstory(workspace, "developer"),

        tools=tools,

        llm=llm,

        verbose=True,

        cache=False,

        allow_delegation=False,

        max_iter=resolve_max_turns(workspace, "developer"),

        max_execution_time=1800,

        step_callback=cancel_step_callback(event_emitter)
    )

    return developer

# =========================================================
# TESTER
# =========================================================

def create_tester(
    workspace: str,
    workspace_id: str,
    model: str,
    event_emitter=None,
    sandbox_manager=None,
    verification_phase="after_change",
):

    llm = create_llm(model)

    if sandbox_manager is None:
        sandbox_manager = SandboxManager()

    tools = [

        ListFilesTool(
            workspace=workspace,
            workspace_id=workspace_id,
            sandbox_manager=sandbox_manager,
            event_emitter=event_emitter,
        ),

        ReadFileTool(
            workspace=workspace,
            workspace_id=workspace_id,
            sandbox_manager=sandbox_manager,
            event_emitter=event_emitter,
        ),

        TerminalTool(
            workspace=workspace,
            workspace_id=workspace_id,
            sandbox_manager=sandbox_manager,
            event_emitter=event_emitter,
            verification_phase=verification_phase,
        ),

        GitStatusTool(
            workspace=workspace,
            workspace_id=workspace_id,
            sandbox_manager=sandbox_manager,
            event_emitter=event_emitter,
        ),

        GitDiffTool(
            workspace=workspace,
            workspace_id=workspace_id,
            sandbox_manager=sandbox_manager,
            event_emitter=event_emitter,
        ),
    ]

    tester = Agent(

        role="Senior Software Test Engineer",

        goal=(
            "Validate the Developer's implementation using the "
            "repository's available tests, build commands, linting "
            "and other appropriate verification commands."
        ),

        backstory=resolve_backstory(workspace, "tester"),

        tools=tools,

        llm=llm,

        verbose=True,

        cache=False,

        allow_delegation=False,

        max_iter=resolve_max_turns(workspace, "tester"),

        max_execution_time=1200,

        step_callback=cancel_step_callback(event_emitter)
    )

    return tester


# =========================================================
# REVIEWER
# =========================================================

def create_reviewer(
    workspace: str,
    workspace_id: str,
    model: str,
    event_emitter=None,
    sandbox_manager=None
):

    llm = create_llm(model)

    if sandbox_manager is None:
        sandbox_manager = SandboxManager()

    tools = [

        ListFilesTool(
            workspace=workspace,
            workspace_id=workspace_id,
            sandbox_manager=sandbox_manager,
            event_emitter=event_emitter,
        ),

        ReadFileTool(
            workspace=workspace,
            workspace_id=workspace_id,
            sandbox_manager=sandbox_manager,
            event_emitter=event_emitter,
        ),

        GitStatusTool(
            workspace=workspace,
            workspace_id=workspace_id,
            sandbox_manager=sandbox_manager,
            event_emitter=event_emitter,
        ),

        GitDiffTool(
            workspace=workspace,
            workspace_id=workspace_id,
            sandbox_manager=sandbox_manager,
            event_emitter=event_emitter,
        ),
    ]

    reviewer = Agent(

        role="Senior Code Reviewer",

        goal=(
            "Review the completed implementation, verify that "
            "the requested task was actually implemented, and "
            "identify correctness, quality, regression, and "
            "repository consistency issues."
        ),

        backstory=resolve_backstory(workspace, "reviewer"),

        tools=tools,

        llm=llm,

        verbose=True,

        cache=False,

        allow_delegation=False,

        max_iter=resolve_max_turns(workspace, "reviewer"),

        max_execution_time=900,

        step_callback=cancel_step_callback(event_emitter)
    )

    return reviewer