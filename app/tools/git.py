# from git import Repo
# from crewai.tools import BaseTool
# from app.core.sandbox import SandboxManager

# class GitStatusTool(BaseTool):
#     name: str = "git_status"
#     description: str = "Show the current git status and changed files."

#     workspace: str
#     workspace_id: str
#     sandbox_manager: SandboxManager
#     event_emitter: object | None = None

#     def _run(self) -> str:
#         if self.event_emitter:
#             self.event_emitter.emit(
#                 stage="review",
#                 event_type="git_status_started",
#                 message="Checking git status",
#             )

#         repo = Repo(self.workspace)
#         status = repo.git.status()

#         changed_files = [
#             line for line in repo.git.status("--short").splitlines()
#             if line.strip()
#         ]

#         if self.event_emitter:
#             self.event_emitter.emit(
#                 stage="review",
#                 event_type="git_status_completed",
#                 message="Git status checked",
#                 metadata={"changed_files": changed_files},
#             )

#         return status

# class GitDiffTool(BaseTool):
#     name: str = "git_diff"
#     description: str = (
#         "Show all repository changes (staged, unstaged, untracked)."
#     )

#     workspace: str
#     workspace_id: str
#     sandbox_manager: SandboxManager
#     event_emitter: object | None = None

#     def _run(self) -> str:
#         if self.event_emitter:
#             self.event_emitter.emit(
#                 stage="review",
#                 event_type="git_diff_started",
#                 message="Running git diff",
#             )

#         repo = Repo(self.workspace)
#         status = repo.git.status("--short")
#         diff = repo.git.diff("HEAD")

#         result = []
#         if status:
#             result.append("STATUS:\n" + status)
#         if diff:
#             result.append("DIFF:\n" + diff)

#         output = (
#             "\n\n".join(result)
#             if result
#             else "Working tree is clean."
#         )

#         if self.event_emitter:
#             self.event_emitter.emit(
#                 stage="review",
#                 event_type="git_diff_completed",
#                 message="Git diff generated",
#                 metadata={"diff_size": len(diff)},
#             )

#         return output

# class GitCommitTool(BaseTool):
#     name: str = "git_commit"
#     description: str = (
#         "Stage all changes and create a commit. "
#         "Use ONLY when user explicitly requested. Input: commit message."
#     )

#     workspace: str
#     workspace_id: str
#     sandbox_manager: SandboxManager
#     event_emitter: object | None = None

#     def _run(self, message: str) -> str:
#         repo = Repo(self.workspace)
#         repo.git.add(A=True)

#         staged = repo.git.diff("--cached", "--name-only")

#         if not staged.strip():
#             return "No changes to commit."

#         commit = repo.index.commit(message)

#         if self.event_emitter:
#             self.event_emitter.emit(
#                 stage="review",
#                 event_type="git_commit_completed",
#                 message="Commit created",
#                 metadata={
#                     "commit": commit.hexsha,
#                     "message": message,
#                 },
#             )

#         return (
#             f"Commit created successfully.\n"
#             f"Commit: {commit.hexsha}\n"
#             f"Message: {message}"
#         )

# class GitPushTool(BaseTool):
#     name: str = "git_push"
#     description: str = (
#         "Push current branch to origin. "
#         "Use ONLY when user explicitly requested."
#     )

#     workspace: str
#     workspace_id: str
#     sandbox_manager: SandboxManager
#     event_emitter: object | None = None

#     def _run(self) -> str:
#         repo = Repo(self.workspace)
#         branch = repo.active_branch.name

#         if branch in {"main", "master"}:
#             return "Push blocked: protected branch."

#         try:
#             result = repo.git.push(
#                 "--set-upstream",
#                 "origin",
#                 branch
#             )

#             if self.event_emitter:
#                 self.event_emitter.emit(
#                     stage="review",
#                     event_type="git_push_completed",
#                     message="Push completed",
#                     metadata={"branch": branch},
#                 )

#             return (
#                 f"Push successful.\n"
#                 f"Branch: {branch}\n"
#                 f"{result}"
#             )

#         except Exception as e:
#             return (
#                 f"Push failed.\n"
#                 f"Branch: {branch}\n"
#                 f"Error: {str(e)}"
#             )

from git import Repo
from crewai.tools import BaseTool
from app.core.sandbox import SandboxManager
from app.core.progress import tracked_tool

class GitStatusTool(BaseTool):
    name: str = "git_status"
    description: str = "Show the current git status and changed files."

    workspace: str
    workspace_id: str
    sandbox_manager: SandboxManager
    event_emitter: object | None = None

    @tracked_tool("read")
    def _run(self) -> str:
        if self.event_emitter:
            self.event_emitter.emit(
                stage="review",
                event_type="git_status_started",
                message="Checking git status",
            )

        repo = Repo(self.workspace)
        status = repo.git.status()

        changed_files = [
            line for line in repo.git.status("--short").splitlines()
            if line.strip()
        ]

        if self.event_emitter:
            self.event_emitter.emit(
                stage="review",
                event_type="git_status_completed",
                message="Git status checked",
                metadata={"changed_files": changed_files},
            )

        return status

class GitDiffTool(BaseTool):
    name: str = "git_diff"
    description: str = (
        "Show all repository changes (staged, unstaged, untracked)."
    )

    workspace: str
    workspace_id: str
    sandbox_manager: SandboxManager
    event_emitter: object | None = None

    @tracked_tool("read")
    def _run(self) -> str:
        if self.event_emitter:
            self.event_emitter.emit(
                stage="review",
                event_type="git_diff_started",
                message="Running git diff",
            )

        repo = Repo(self.workspace)
        status = repo.git.status("--short")
        diff = repo.git.diff("HEAD")

        result = []
        if status:
            result.append("STATUS:\n" + status)
        if diff:
            result.append("DIFF:\n" + diff)

        output = (
            "\n\n".join(result)
            if result
            else "Working tree is clean."
        )

        if self.event_emitter:
            self.event_emitter.emit(
                stage="review",
                event_type="git_diff_completed",
                message="Git diff generated",
                metadata={"diff_size": len(diff)},
            )

        return output

class GitCommitTool(BaseTool):
    name: str = "git_commit"
    description: str = (
        "Stage all changes and create a commit. "
        "Use ONLY when user explicitly requested. Input: commit message."
    )

    workspace: str
    workspace_id: str
    sandbox_manager: SandboxManager
    event_emitter: object | None = None

    @tracked_tool("mutate")
    def _run(self, message: str) -> str:
        repo = Repo(self.workspace)
        repo.git.add(A=True)

        staged = repo.git.diff("--cached", "--name-only")

        if not staged.strip():
            return "No changes to commit."

        commit = repo.index.commit(message)

        if self.event_emitter:
            self.event_emitter.emit(
                stage="review",
                event_type="git_commit_completed",
                message="Commit created",
                metadata={
                    "commit": commit.hexsha,
                    "message": message,
                },
            )

        return (
            f"Commit created successfully.\n"
            f"Commit: {commit.hexsha}\n"
            f"Message: {message}"
        )

class GitPushTool(BaseTool):
    name: str = "git_push"
    description: str = (
        "Push current branch to origin. "
        "Use ONLY when user explicitly requested."
    )

    workspace: str
    workspace_id: str
    sandbox_manager: SandboxManager
    event_emitter: object | None = None

    @tracked_tool("mutate")
    def _run(self) -> str:
        repo = Repo(self.workspace)
        branch = repo.active_branch.name

        if branch in {"main", "master"}:
            return "Push blocked: protected branch."

        try:
            result = repo.git.push(
                "--set-upstream",
                "origin",
                branch
            )

            if self.event_emitter:
                self.event_emitter.emit(
                    stage="review",
                    event_type="git_push_completed",
                    message="Push completed",
                    metadata={"branch": branch},
                )

            return (
                f"Push successful.\n"
                f"Branch: {branch}\n"
                f"{result}"
            )

        except Exception as e:
            return (
                f"Push failed.\n"
                f"Branch: {branch}\n"
                f"Error: {str(e)}"
            )