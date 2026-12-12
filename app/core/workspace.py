from pathlib import Path
from typing import Any
import os
import re
import shutil
import threading
from app.config import WORKSPACE_DIR
from app.core.repository import RepositoryManager


IGNORED_DIRS = {
    ".git",
    ".ase",
    "node_modules",
    ".next",
    "dist",
    "build",
    ".venv",
    "__pycache__",
    ".cache",
}


class WorkspaceManager:

    def __init__(self):

        self.root = Path(
            WORKSPACE_DIR
        ).resolve()

        self.root.mkdir(
            parents=True,
            exist_ok=True,
        )

        self._lock = threading.Lock()

        self._workspaces: dict[
            str,
            dict[str, Any]
        ] = {}

    # ---------------------------------------------------------
    # Workspace path
    # ---------------------------------------------------------

    def get_workspace_path(
        self,
        workspace_id: str,
    ) -> Path:

        workspace = (
            self.root /
            workspace_id
        ).resolve()

        self._validate_workspace_root(
            workspace
        )

        return workspace

    # ---------------------------------------------------------
    # Security
    # ---------------------------------------------------------

    def _validate_workspace_root(
        self,
        workspace: Path,
    ):

        try:

            workspace.relative_to(
                self.root
            )

        except ValueError:

            raise ValueError(
                "Invalid workspace path."
            )

    def safe_path(
        self,
        workspace_id: str,
        relative_path: str,
    ) -> Path:

        workspace = self.get_workspace_path(
            workspace_id
        )

        target = (
            workspace /
            relative_path
        ).resolve()

        try:

            target.relative_to(
                workspace
            )

        except ValueError:

            raise ValueError(
                "Access outside workspace is not allowed."
            )

        return target

    # ---------------------------------------------------------
    # Register workspace
    # ---------------------------------------------------------

    def register_workspace(
        self,
        workspace_id: str,
        repository_url: str,
    ):

        with self._lock:

            self._workspaces[
                workspace_id
            ] = {

                "workspace_id":
                    workspace_id,

                "repository_url":
                    repository_url,

                "status":
                    "creating",

                "message":
                    "Preparing workspace.",

                "error":
                    None,
            }

    # ---------------------------------------------------------
    # Update workspace status
    # ---------------------------------------------------------

    def update_status(
        self,
        workspace_id: str,
        status: str,
        message: str,
        error: str | None = None,
    ):

        with self._lock:

            workspace = self._workspaces.get(
                workspace_id
            )

            if workspace is None:
                return

            workspace.update({

                "status":
                    status,

                "message":
                    message,

                "error":
                    error,
            })

    # ---------------------------------------------------------
    # Get workspace status
    # ---------------------------------------------------------

    def get_status(
        self,
        workspace_id: str,
    ) -> dict[str, Any]:

        with self._lock:

            workspace = self._workspaces.get(
                workspace_id
            )

            if workspace is None:

                workspace_path = (
                    self.get_workspace_path(
                        workspace_id
                    )
                )

                if workspace_path.exists():

                    return {
                        "workspace_id":
                            workspace_id,

                        "status":
                            "ready",

                        "message":
                            "Workspace ready.",

                        "error":
                            None,
                    }

                raise FileNotFoundError(
                    "Workspace not found."
                )

            return dict(
                workspace
            )

    def require_ready(
        self,
        workspace_id: str,
    ):

        status = self.get_status(
            workspace_id
        )

        if status["status"] != "ready":

            if status["status"] == "failed":

                raise RuntimeError(
                    status.get("error") or
                    "Workspace preparation failed."
                )

            raise RuntimeError(
                status.get("message") or
                "Workspace is still being prepared."
            )

        return True

    # ---------------------------------------------------------
    # Clone repository
    # ---------------------------------------------------------

    def clone_workspace(
        self,
        workspace_id: str,
        repository_url: str,
        installation_id: str | None = None,
    ):

        workspace = self.get_workspace_path(
            workspace_id
        )

        try:

            self.update_status(
                workspace_id,
                "cloning",
                "Cloning repository...",
            )

            repository = RepositoryManager(
                str(workspace)
            )

            repository.clone(
                repository_url,
                installation_id=installation_id,
            )

            self.update_status(
                workspace_id,
                "ready",
                "Repository ready.",
            )

        except Exception as error:

            self.update_status(
                workspace_id,
                "failed",
                "Failed to clone repository.",
                str(error),
            )

            raise

    # ---------------------------------------------------------
    # Check workspace
    # ---------------------------------------------------------

    def exists(
        self,
        workspace_id: str,
    ) -> bool:

        workspace = self.get_workspace_path(
            workspace_id
        )

        return (
            workspace.exists()
            and
            workspace.is_dir()
        )

    # ---------------------------------------------------------
    # File tree
    # ---------------------------------------------------------

    def get_tree(
        self,
        workspace_id: str,
        relative_path: str = "",
    ) -> dict[str, Any]:

        directory = self.safe_path(
            workspace_id,
            relative_path,
        )

        if not directory.exists():
            raise FileNotFoundError(
                "Directory does not exist."
            )

        if not directory.is_dir():
            raise NotADirectoryError(
                "Path is not a directory."
            )

        return self._build_tree(
            directory,
            self.get_workspace_path(
                workspace_id
            ),
        )

    def _build_tree(
        self,
        path: Path,
        workspace: Path,
    ) -> dict[str, Any]:

        relative = path.relative_to(
            workspace
        )

        relative_string = (
            ""
            if str(relative) == "."
            else str(relative).replace(
                os.sep,
                "/"
            )
        )

        if path.is_file():

            return {
                "name": path.name,
                "path": relative_string,
                "type": "file",
            }

        children = []

        try:

            entries = sorted(
                path.iterdir(),
                key=lambda item: (
                    not item.is_dir(),
                    item.name.lower(),
                ),
            )

        except PermissionError:

            entries = []

        for entry in entries:

            if entry.name in IGNORED_DIRS:
                continue

            if entry.is_symlink():
                continue

            children.append(
                self._build_tree(
                    entry,
                    workspace,
                )
            )

        return {
            "name": path.name,
            "path": relative_string,
            "type": "directory",
            "children": children,
        }

    # ---------------------------------------------------------
    # Read file
    # ---------------------------------------------------------

    def read_file(
        self,
        workspace_id: str,
        relative_path: str,
    ) -> str:

        file_path = self.safe_path(
            workspace_id,
            relative_path,
        )

        if not file_path.exists():
            raise FileNotFoundError(
                "File does not exist."
            )

        if not file_path.is_file():
            raise IsADirectoryError(
                "Path is not a file."
            )

        if file_path.stat().st_size > 2_000_000:
            raise ValueError(
                "File is too large to open in the editor (over 2 MB)."
            )

        try:
            return file_path.read_text(
                encoding="utf-8"
            )
        except UnicodeDecodeError:
            raise ValueError(
                "Binary files cannot be opened in the editor."
            )

    # ---------------------------------------------------------
    # Write file
    # ---------------------------------------------------------

    def write_file(
        self,
        workspace_id: str,
        relative_path: str,
        content: str,
    ):

        file_path = self.safe_path(
            workspace_id,
            relative_path,
        )

        file_path.parent.mkdir(
            parents=True,
            exist_ok=True,
        )

        file_path.write_text(
            content,
            encoding="utf-8",
        )

        return {
            "path": relative_path,
            "saved": True,
        }


    # ---------------------------------------------------------
    # Protection (root and .git can never be modified)
    # ---------------------------------------------------------

    def _check_mutable(
        self,
        workspace_id: str,
        target: Path,
    ):

        workspace = self.get_workspace_path(
            workspace_id
        )

        if target == workspace:
            raise ValueError(
                "The workspace root cannot be modified."
            )

        relative = target.relative_to(
            workspace
        )

        if ".git" in relative.parts:
            raise ValueError(
                "The .git directory cannot be modified."
            )

    # ---------------------------------------------------------
    # Create file or folder
    # ---------------------------------------------------------

    def create_entry(
        self,
        workspace_id: str,
        relative_path: str,
        entry_type: str = "file",
        content: str = "",
    ):

        target = self.safe_path(
            workspace_id,
            relative_path,
        )

        self._check_mutable(
            workspace_id,
            target,
        )

        if target.exists():
            raise FileExistsError(
                "A file or folder with that name already exists."
            )

        if entry_type == "directory":

            target.mkdir(
                parents=True,
                exist_ok=False,
            )

        elif entry_type == "file":

            target.parent.mkdir(
                parents=True,
                exist_ok=True,
            )

            target.write_text(
                content,
                encoding="utf-8",
            )

        else:
            raise ValueError(
                "Entry type must be 'file' or 'directory'."
            )

        return {
            "path": relative_path,
            "type": entry_type,
            "created": True,
        }

    # ---------------------------------------------------------
    # Delete file or folder
    # ---------------------------------------------------------

    def delete_entry(
        self,
        workspace_id: str,
        relative_path: str,
    ):

        target = self.safe_path(
            workspace_id,
            relative_path,
        )

        self._check_mutable(
            workspace_id,
            target,
        )

        if not target.exists():
            raise FileNotFoundError(
                "Path does not exist."
            )

        if target.is_dir():
            shutil.rmtree(target)
        else:
            target.unlink()

        return {
            "path": relative_path,
            "deleted": True,
        }

    # ---------------------------------------------------------
    # Rename / move file or folder
    # ---------------------------------------------------------

    def rename_entry(
        self,
        workspace_id: str,
        old_path: str,
        new_path: str,
    ):

        source = self.safe_path(
            workspace_id,
            old_path,
        )

        destination = self.safe_path(
            workspace_id,
            new_path,
        )

        self._check_mutable(
            workspace_id,
            source,
        )

        self._check_mutable(
            workspace_id,
            destination,
        )

        if not source.exists():
            raise FileNotFoundError(
                "Path does not exist."
            )

        if destination.exists():
            raise FileExistsError(
                "A file or folder with that name already exists."
            )

        if source.is_dir():

            try:
                destination.relative_to(
                    source
                )

                raise ValueError(
                    "A folder cannot be moved into itself."
                )

            except ValueError as error:

                if "itself" in str(error):
                    raise

        destination.parent.mkdir(
            parents=True,
            exist_ok=True,
        )

        shutil.move(
            str(source),
            str(destination),
        )

        return {
            "oldPath": old_path,
            "path": new_path,
            "renamed": True,
        }

    # ---------------------------------------------------------
    # Search in files
    # ---------------------------------------------------------

    def search(
        self,
        workspace_id: str,
        query: str,
        case_sensitive: bool = False,
        use_regex: bool = False,
        max_results: int = 300,
    ):

        if not query:
            return {
                "query": query,
                "results": [],
                "total": 0,
                "truncated": False,
            }

        workspace = self.get_workspace_path(
            workspace_id
        )

        flags = (
            0
            if case_sensitive
            else re.IGNORECASE
        )

        try:
            pattern = re.compile(
                query
                if use_regex
                else re.escape(query),
                flags,
            )
        except re.error as error:
            raise ValueError(
                f"Invalid regular expression: {error}"
            )

        results = []
        total = 0
        truncated = False
        scanned = 0

        for root, dirs, files in os.walk(
            workspace
        ):

            dirs[:] = sorted(
                directory
                for directory in dirs
                if directory not in IGNORED_DIRS
            )

            for name in sorted(files):

                if total >= max_results:
                    truncated = True
                    break

                scanned += 1

                if scanned > 5000:
                    truncated = True
                    break

                file_path = Path(root) / name

                try:

                    if (
                        file_path.is_symlink()
                        or file_path.stat().st_size > 1_000_000
                    ):
                        continue

                    text = file_path.read_text(
                        encoding="utf-8"
                    )

                except (
                    UnicodeDecodeError,
                    OSError,
                ):
                    continue

                matches = []

                for number, line in enumerate(
                    text.splitlines(),
                    start=1,
                ):

                    found = pattern.search(
                        line
                    )

                    if not found:
                        continue

                    matches.append({
                        "line": number,
                        "column": found.start() + 1,
                        "text": line.strip()[:300],
                    })

                    total += 1

                    if total >= max_results:
                        truncated = True
                        break

                if matches:

                    results.append({
                        "path": str(
                            file_path.relative_to(
                                workspace
                            )
                        ).replace(os.sep, "/"),
                        "matches": matches,
                    })

            if truncated:
                break

        return {
            "query": query,
            "results": results,
            "total": total,
            "truncated": truncated,
        }

    # ---------------------------------------------------------
    # Git status (reuses RepositoryManager)
    # ---------------------------------------------------------

    def git_status(
        self,
        workspace_id: str,
    ):

        repository = RepositoryManager(
            str(
                self.get_workspace_path(
                    workspace_id
                )
            )
        )

        try:
            branch = repository.get_current_branch()
        except Exception:
            branch = None

        try:
            files = repository.get_changed_files()
        except Exception:
            files = []

        return {
            "branch": branch,
            "files": files,
        }