import asyncio
import os
from pathlib import Path


IGNORED_DIRS = {
    ".git",
    "node_modules",
    ".next",
    "dist",
    "build",
    ".venv",
    "__pycache__",
    ".cache",
    ".pytest_cache",
    "venv",
    ".mypy_cache",
    ".ruff_cache",
    ".turbo",
    ".tox",
    "coverage"
}


class WorkspaceFileEventManager:
    """
    Watches workspace files and broadcasts filesystem changes
    to connected WebSocket clients.

    This intentionally uses polling instead of watchdog so the
    project does not need another native filesystem dependency.
    """

    def __init__(
        self,
        poll_interval: float = 0.4,
    ):
        self.poll_interval = poll_interval

        self.subscribers: dict[
            str,
            set[asyncio.Queue]
        ] = {}

        self.watch_tasks: dict[
            str,
            asyncio.Task
        ] = {}

        self.lock = asyncio.Lock()

    # ---------------------------------------------------------
    # Subscribe
    # ---------------------------------------------------------

    async def subscribe(
        self,
        workspace_id: str,
        workspace: str,
    ):

        queue = asyncio.Queue(
            maxsize=100
        )

        async with self.lock:

            self.subscribers.setdefault(
                workspace_id,
                set(),
            ).add(queue)

            # Only one watcher per workspace.
            if workspace_id not in self.watch_tasks:

                self.watch_tasks[
                    workspace_id
                ] = asyncio.create_task(
                    self._watch_workspace(
                        workspace_id,
                        Path(workspace),
                    )
                )

        return queue

    # ---------------------------------------------------------
    # Unsubscribe
    # ---------------------------------------------------------

    async def unsubscribe(
        self,
        workspace_id: str,
        queue: asyncio.Queue,
    ):

        async with self.lock:

            subscribers = self.subscribers.get(
                workspace_id
            )

            if not subscribers:
                return

            subscribers.discard(
                queue
            )

            # Other clients are still connected.
            if subscribers:
                return

            self.subscribers.pop(
                workspace_id,
                None,
            )

            task = self.watch_tasks.pop(
                workspace_id,
                None,
            )

            if task:
                task.cancel()

    # ---------------------------------------------------------
    # Watch workspace
    # ---------------------------------------------------------

    async def _watch_workspace(
        self,
        workspace_id: str,
        workspace: Path,
    ):

        previous = await asyncio.to_thread(self._snapshot, workspace)

        try:

            while True:

                await asyncio.sleep(
                    self.poll_interval
                )

                current = await asyncio.to_thread(self._snapshot, workspace)

                created = (
                    current.keys()
                    -
                    previous.keys()
                )

                deleted = (
                    previous.keys()
                    -
                    current.keys()
                )

                modified = {
                    path

                    for path in (
                        current.keys()
                        &
                        previous.keys()
                    )

                    if current[path]
                    !=
                    previous[path]
                }

                # -----------------------------------------
                # Created
                # -----------------------------------------

                for path in sorted(
                    created
                ):

                    await self._publish(
                        workspace_id,
                        {
                            "type":
                                "file_created",

                            "path":
                                path,
                        },
                    )

                # -----------------------------------------
                # Modified
                # -----------------------------------------

                for path in sorted(
                    modified
                ):

                    await self._publish(
                        workspace_id,
                        {
                            "type":
                                "file_modified",

                            "path":
                                path,
                        },
                    )

                # -----------------------------------------
                # Deleted
                # -----------------------------------------

                for path in sorted(
                    deleted
                ):

                    await self._publish(
                        workspace_id,
                        {
                            "type":
                                "file_deleted",

                            "path":
                                path,
                        },
                    )

                previous = current

        except asyncio.CancelledError:

            raise

    # ---------------------------------------------------------
    # Snapshot
    # ---------------------------------------------------------

    def _snapshot(
        self,
        workspace: Path,
    ) -> dict[str, tuple[int, int]]:

        snapshot: dict[
            str,
            tuple[int, int]
        ] = {}

        if not workspace.exists():
            return snapshot

        for root, dirs, files in os.walk(
            workspace
        ):

            dirs[:] = [
                directory

                for directory in dirs

                if directory
                not in IGNORED_DIRS
            ]

            for filename in files:

                file_path = (
                    Path(root)
                    /
                    filename
                )

                if file_path.is_symlink():
                    continue

                try:

                    stat = file_path.stat()

                except OSError:

                    continue

                relative = (
                    file_path
                    .relative_to(
                        workspace
                    )
                    .as_posix()
                )

                snapshot[
                    relative
                ] = (
                    stat.st_mtime_ns,
                    stat.st_size,
                )

        return snapshot

    # ---------------------------------------------------------
    # Publish
    # ---------------------------------------------------------

    async def _publish(
        self,
        workspace_id: str,
        event: dict,
    ):

        async with self.lock:

            subscribers = list(
                self.subscribers.get(
                    workspace_id,
                    set(),
                )
            )

        for queue in subscribers:

            try:

                queue.put_nowait(
                    event
                )

            except asyncio.QueueFull:

                # Slow clients can refresh manually.
                pass