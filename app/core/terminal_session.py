import asyncio
import os
import platform
import subprocess
import threading
from pathlib import Path
from queue import Empty, Queue
from app.core.sandbox import SandboxManager

MAX_SESSIONS_PER_WORKSPACE = 16

class TerminalSession:

    def __init__(
        self,
        workspace_id: str,
        workspace: str,
        sandbox_manager: SandboxManager,
    ):

        self.workspace_id = workspace_id

        self.workspace = Path(
            workspace
        ).resolve()

        self.sandbox_manager = (
            sandbox_manager
        )

        self.process: subprocess.Popen | None = None

        self.output_queue: Queue[bytes] = Queue()

        self.lock = threading.Lock()

        self.closed = False

    def start(self):

        if not self.workspace.exists():

            raise FileNotFoundError(
                f"Workspace does not exist: "
                f"{self.workspace}"
            )

        self.sandbox_manager.ensure(
            self.workspace_id,
            str(self.workspace),
        )

        self.process = self.sandbox_manager.exec(
            self.workspace_id,
            [
                "script", "-qfc",
                "/bin/bash --noprofile --norc -i",
                "/dev/null",
            ],
            interactive=True,
        )

        print(
            "[TerminalSession] Docker shell started "
            f"pid={self.process.pid}",
            flush=True,
        )

        thread = threading.Thread(
            target=self._read_output,
            daemon=True,
        )

        thread.start()

        self.write(
            self._initial_command()
        )

    # ---------------------------------------------------------
    # Initial shell command
    # ---------------------------------------------------------

    def _initial_command(self):

        hooks = r"""PS1='\w $ '; PROMPT_COMMAND='printf "\033]0;bash\007"'; trap 'n="${BASH_COMMAND%% *}"; printf "\033]0;%s\007" "${n##*/}"' DEBUG; """

        return "export TERM=xterm-256color; " + hooks + "clear\n"

    # ---------------------------------------------------------
    # Read shell output
    # ---------------------------------------------------------

    def _read_output(self):

        if not self.process:
            return

        stdout = self.process.stdout

        if stdout is None:
            return

        try:

            while True:

                data = stdout.read(4096)

                if not data:
                    break

                self.output_queue.put(data)

        except Exception as error:

            self.output_queue.put(
                (
                    f"\nTerminal output error: {error}\n"
                ).encode(
                    "utf-8",
                    errors="replace",
                )
            )

        finally:

            try:
                return_code = self.process.poll()
            except Exception:
                return_code = None

            print(
                f"[TerminalSession] Docker shell exited "
                f"workspace={self.workspace_id} "
                f"returncode={return_code}",
                flush=True,
            )

            self.closed = True

    # ---------------------------------------------------------
    # Write input
    # ---------------------------------------------------------

    def write(
        self,
        data: str,
    ):

        with self.lock:

            if (
                self.process is None
                or self.process.stdin is None
            ):
                return

            if self.process.poll() is not None:
                return

            try:

                self.process.stdin.write(
                    data.encode(
                        "utf-8",
                        errors="replace",
                    )
                )

                self.process.stdin.flush()

            except (
                BrokenPipeError,
                OSError,
            ):

                self.closed = True

    # ---------------------------------------------------------
    # Read pending output
    # ---------------------------------------------------------

    def read_output(self) -> bytes:

        chunks = []

        while True:

            try:

                chunks.append(
                    self.output_queue.get_nowait()
                )

            except Empty:

                break

        return b"".join(
            chunks
        )

    # ---------------------------------------------------------
    # Is alive?
    # ---------------------------------------------------------

    def is_alive(self) -> bool:

        return (
            self.process is not None
            and self.process.poll() is None
            and not self.closed
        )

    # ---------------------------------------------------------
    # Stop
    # ---------------------------------------------------------

    def stop(self):

        with self.lock:

            self.closed = True

            if self.process is None:
                return

            if self.process.poll() is None:

                try:

                    self.process.terminate()

                except Exception:
                    pass

            try:

                self.process.wait(
                    timeout=3
                )

            except subprocess.TimeoutExpired:

                try:

                    self.process.kill()

                except Exception:
                    pass

    # ---------------------------------------------------------
    # Async output helper
    # ---------------------------------------------------------

    async def wait_for_output(
        self,
        timeout: float = 0.05,
    ) -> bytes:

        end_time = (
            asyncio.get_running_loop().time()
            + timeout
        )

        while True:

            data = self.read_output()

            if data:
                return data

            if self.closed:
                return b""

            if (
                asyncio.get_running_loop().time()
                >= end_time
            ):
                return b""

            await asyncio.sleep(
                0.01
            )

class TerminalSessionManager:

    def __init__(
        self,
        sandbox_manager: SandboxManager,
    ):

        self.sessions = {}

        self.lock = threading.Lock()

        self.sandbox_manager = (
            sandbox_manager
        )

    # ---------------------------------------------------------
    # Create
    # ---------------------------------------------------------

    def create(
        self,
        session_id: str,
        workspace_id: str,
        workspace: str,
    ):

        with self.lock:

            active = sum(1 for item in self.sessions.values() if item.workspace_id == workspace_id)

            if active >= MAX_SESSIONS_PER_WORKSPACE:
                raise RuntimeError("Too many open terminals for this workspace.")

            session = TerminalSession(workspace_id=workspace_id, workspace=workspace, sandbox_manager=self.sandbox_manager)

            self.sessions[session_id] = session

        try:
            session.start()
        except Exception:
            self.remove(session_id)
            raise

        return session

    # ---------------------------------------------------------
    # Get
    # ---------------------------------------------------------

    def get(
        self,
        session_id: str,
    ) -> TerminalSession | None:

        with self.lock:

            return self.sessions.get(
                session_id
            )

    # ---------------------------------------------------------
    # Remove
    # ---------------------------------------------------------

    def remove(
        self,
        session_id: str,
    ):

        with self.lock:

            session = self.sessions.pop(
                session_id,
                None
            )

        if session:

            session.stop()