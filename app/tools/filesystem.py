# import os
# from pathlib import Path
# from crewai.tools import BaseTool
# from app.core.sandbox import SandboxManager

# IGNORED_DIRS = {
#     ".git", "node_modules", ".next", "dist", "build", ".venv", "__pycache__",
# }

# def safe_path(workspace: str, relative_path: str) -> Path:
#     workspace_path = Path(workspace).resolve()
#     target = (workspace_path / relative_path).resolve()
    
#     try:
#         target.relative_to(workspace_path)
#     except ValueError:
#         raise ValueError("Access outside repository is not allowed.")
    
#     return target

# class ListFilesTool(BaseTool):
#     name: str = "list_repository_files"
#     description: str = (
#         "List files in the repository. Returns relative paths. "
#         "Ignored: node_modules, .git, .next, dist, build, .venv, __pycache__"
#     )

#     workspace: str
#     workspace_id: str
#     sandbox_manager: SandboxManager
#     event_emitter: object | None = None

#     def _run(self) -> str:
#         if self.event_emitter:
#             self.event_emitter.emit(
#                 stage="analysis",
#                 event_type="scan_repository",
#                 message="Scanning repository",
#                 metadata={"workspace": self.workspace},
#             )

#         results = []
#         for root, dirs, files in os.walk(self.workspace):
#             dirs[:] = [d for d in dirs if d not in IGNORED_DIRS]
#             for file in files:
#                 full_path = Path(root) / file
#                 relative = full_path.relative_to(self.workspace)
#                 results.append(str(relative))

#         if self.event_emitter:
#             self.event_emitter.emit(
#                 stage="analysis",
#                 event_type="repository_scanned",
#                 message="Repository scan completed",
#                 metadata={"file_count": len(results)},
#             )

#         return "\n".join(sorted(results))

# class ReadFileTool(BaseTool):
#     name: str = "read_file"
#     description: str = "Read a file from the repository (relative path)."

#     workspace: str
#     workspace_id: str
#     sandbox_manager: SandboxManager
#     event_emitter: object | None = None

#     def _run(self, path: str) -> str:
#         if self.event_emitter:
#             self.event_emitter.emit(
#                 stage="analysis",
#                 event_type="file_read_start",
#                 message=f"Reading {path}",
#                 metadata={"path": path},
#             )

#         file_path = safe_path(self.workspace, path)

#         if not file_path.exists():
#             return f"File does not exist: {path}"
#         if not file_path.is_file():
#             return f"Not a file: {path}"

#         content = file_path.read_text(encoding="utf-8")

#         if self.event_emitter:
#             self.event_emitter.emit(
#                 stage="analysis",
#                 event_type="file_read_complete",
#                 message=f"Read {path}",
#                 metadata={"path": path, "size": len(content)},
#             )

#         return content

# class WriteFileTool(BaseTool):
#     name: str = "write_file"
#     description: str = "Create or overwrite a repository file (relative path + content)."

#     workspace: str
#     workspace_id: str
#     sandbox_manager: SandboxManager
#     event_emitter: object | None = None

#     def _run(self, path: str, content: str) -> str:
#         if self.event_emitter:
#             self.event_emitter.emit(
#                 stage="implementation",
#                 event_type="file_write_start",
#                 message=f"Editing {path}",
#                 metadata={"path": path},
#             )

#         file_path = safe_path(self.workspace, path)
#         file_path.parent.mkdir(parents=True, exist_ok=True)
#         file_path.write_text(content, encoding="utf-8")

#         if self.event_emitter:
#             self.event_emitter.emit(
#                 stage="implementation",
#                 event_type="file_write_complete",
#                 message=f"Updated {path}",
#                 metadata={"path": path},
#             )

#         return f"Successfully wrote {path}"

# class DeleteFileTool(BaseTool):
#     name: str = "delete_file"
#     description: str = "Delete a file from the repository (relative path)."

#     workspace: str
#     workspace_id: str
#     sandbox_manager: SandboxManager
#     event_emitter: object | None = None

#     def _run(self, path: str) -> str:
#         if self.event_emitter:
#             self.event_emitter.emit(
#                 stage="implementation",
#                 event_type="file_delete_start",
#                 message=f"Deleting {path}",
#                 metadata={"path": path},
#             )

#         file_path = safe_path(self.workspace, path)

#         if not file_path.exists():
#             return f"File does not exist: {path}"

#         file_path.unlink()

#         if self.event_emitter:
#             self.event_emitter.emit(
#                 stage="implementation",
#                 event_type="file_delete_complete",
#                 message=f"Deleted {path}",
#                 metadata={"path": path},
#             )

#         return f"Deleted {path}"

# class MoveFileTool(BaseTool):
#     name: str = "move_file"
#     description: str = (
#         "Move or rename a file or directory (source relative path → destination relative path)."
#     )

#     workspace: str
#     workspace_id: str
#     sandbox_manager: SandboxManager
#     event_emitter: object | None = None

#     def _run(self, source: str, destination: str) -> str:
#         if self.event_emitter:
#             self.event_emitter.emit(
#                 stage="implementation",
#                 event_type="file_move_start",
#                 message=f"Moving {source} → {destination}",
#                 metadata={"source": source, "destination": destination},
#             )

#         source_path = safe_path(self.workspace, source)
#         destination_path = safe_path(self.workspace, destination)

#         if not source_path.exists():
#             return f"Source does not exist: {source}"

#         destination_path.parent.mkdir(parents=True, exist_ok=True)
#         source_path.rename(destination_path)

#         if self.event_emitter:
#             self.event_emitter.emit(
#                 stage="implementation",
#                 event_type="file_move_complete",
#                 message=f"Moved {source} → {destination}",
#                 metadata={"source": source, "destination": destination},
#             )

#         return f"Successfully moved {source} -> {destination}"

import os
from pathlib import Path
from crewai.tools import BaseTool
from app.core.sandbox import SandboxManager
from app.core.progress import tracked_tool

IGNORED_DIRS = {
    ".git", "node_modules", ".next", "dist", "build", ".venv", "__pycache__",
}

def safe_path(workspace: str, relative_path: str) -> Path:
    workspace_path = Path(workspace).resolve()
    target = (workspace_path / relative_path).resolve()
    
    try:
        target.relative_to(workspace_path)
    except ValueError:
        raise ValueError("Access outside repository is not allowed.")
    
    return target

class ListFilesTool(BaseTool):
    name: str = "list_repository_files"
    description: str = (
        "List files in the repository. Returns relative paths. "
        "Ignored: node_modules, .git, .next, dist, build, .venv, __pycache__"
    )

    workspace: str
    workspace_id: str
    sandbox_manager: SandboxManager
    event_emitter: object | None = None

    @tracked_tool("read")
    def _run(self) -> str:
        if self.event_emitter:
            self.event_emitter.emit(
                stage="analysis",
                event_type="scan_repository",
                message="Scanning repository",
                metadata={"workspace": self.workspace},
            )

        results = []
        for root, dirs, files in os.walk(self.workspace):
            dirs[:] = [d for d in dirs if d not in IGNORED_DIRS]
            for file in files:
                full_path = Path(root) / file
                relative = full_path.relative_to(self.workspace)
                results.append(str(relative))

        if self.event_emitter:
            self.event_emitter.emit(
                stage="analysis",
                event_type="repository_scanned",
                message="Repository scan completed",
                metadata={"file_count": len(results)},
            )

        return "\n".join(sorted(results))

class ReadFileTool(BaseTool):
    name: str = "read_file"
    description: str = "Read a file from the repository (relative path)."

    workspace: str
    workspace_id: str
    sandbox_manager: SandboxManager
    event_emitter: object | None = None

    @tracked_tool("read")
    def _run(self, path: str) -> str:
        if self.event_emitter:
            self.event_emitter.emit(
                stage="analysis",
                event_type="file_read_start",
                message=f"Reading {path}",
                metadata={"path": path},
            )

        file_path = safe_path(self.workspace, path)

        if not file_path.exists():
            return f"File does not exist: {path}"
        if not file_path.is_file():
            return f"Not a file: {path}"

        content = file_path.read_text(encoding="utf-8")

        if self.event_emitter:
            self.event_emitter.emit(
                stage="analysis",
                event_type="file_read_complete",
                message=f"Read {path}",
                metadata={"path": path, "size": len(content)},
            )

        return content

class WriteFileTool(BaseTool):
    name: str = "write_file"
    description: str = "Create or overwrite a repository file (relative path + content)."

    workspace: str
    workspace_id: str
    sandbox_manager: SandboxManager
    event_emitter: object | None = None

    @tracked_tool("mutate")
    def _run(self, path: str, content: str) -> str:
        if self.event_emitter:
            self.event_emitter.emit(
                stage="implementation",
                event_type="file_write_start",
                message=f"Editing {path}",
                metadata={"path": path},
            )

        file_path = safe_path(self.workspace, path)
        file_path.parent.mkdir(parents=True, exist_ok=True)
        file_path.write_text(content, encoding="utf-8")

        if self.event_emitter:
            self.event_emitter.emit(
                stage="implementation",
                event_type="file_write_complete",
                message=f"Updated {path}",
                metadata={"path": path},
            )

        return f"Successfully wrote {path}"

class DeleteFileTool(BaseTool):
    name: str = "delete_file"
    description: str = "Delete a file from the repository (relative path)."

    workspace: str
    workspace_id: str
    sandbox_manager: SandboxManager
    event_emitter: object | None = None

    @tracked_tool("mutate")
    def _run(self, path: str) -> str:
        if self.event_emitter:
            self.event_emitter.emit(
                stage="implementation",
                event_type="file_delete_start",
                message=f"Deleting {path}",
                metadata={"path": path},
            )

        file_path = safe_path(self.workspace, path)

        if not file_path.exists():
            return f"File does not exist: {path}"

        file_path.unlink()

        if self.event_emitter:
            self.event_emitter.emit(
                stage="implementation",
                event_type="file_delete_complete",
                message=f"Deleted {path}",
                metadata={"path": path},
            )

        return f"Deleted {path}"

class MoveFileTool(BaseTool):
    name: str = "move_file"
    description: str = (
        "Move or rename a file or directory (source relative path → destination relative path)."
    )

    workspace: str
    workspace_id: str
    sandbox_manager: SandboxManager
    event_emitter: object | None = None

    @tracked_tool("Mutate")
    def _run(self, source: str, destination: str) -> str:
        if self.event_emitter:
            self.event_emitter.emit(
                stage="implementation",
                event_type="file_move_start",
                message=f"Moving {source} → {destination}",
                metadata={"source": source, "destination": destination},
            )

        source_path = safe_path(self.workspace, source)
        destination_path = safe_path(self.workspace, destination)

        if not source_path.exists():
            return f"Source does not exist: {source}"

        destination_path.parent.mkdir(parents=True, exist_ok=True)
        source_path.rename(destination_path)

        if self.event_emitter:
            self.event_emitter.emit(
                stage="implementation",
                event_type="file_move_complete",
                message=f"Moved {source} → {destination}",
                metadata={"source": source, "destination": destination},
            )

        return f"Successfully moved {source} -> {destination}"