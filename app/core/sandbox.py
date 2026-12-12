# import json
# import os
# import subprocess
# import threading
# import uuid

# from pathlib import Path

# from app.config import (
#     SANDBOX_CONTAINER_PREFIX,
#     SANDBOX_CPUS,
#     SANDBOX_IMAGE,
#     SANDBOX_MEMORY,
#     SANDBOX_PIDS_LIMIT,
#     SANDBOX_PORT_BIND,
#     SANDBOX_PREVIEW_PORTS,
#     GEMINI_API_KEY,
# )

# LOOPBACK_ADDRESSES = {"0100007F", "00000000000000000000000001000000", "0000000000000000FFFF00000100007F"}


# class SandboxError(RuntimeError):
#     pass


# class SandboxManager:

#     def __init__(self):
#         self._containers: dict[
#             str,
#             str,
#         ] = {}

#         self._locks = {}

#         self._lock = threading.Lock()

#     # =====================================================
#     # Docker availability
#     # =====================================================

#     def is_available(self) -> bool:

#         try:
#             result = subprocess.run(["docker", "info"], capture_output=True, text=True, timeout=10)
#         except (OSError, subprocess.SubprocessError):
#             return False

#         return result.returncode == 0

#     # One lock per workspace so parallel calls never race on the container name.
#     def _name_lock(self, workspace_id: str):

#         with self._lock:
#             lock = self._locks.get(workspace_id)

#             if lock is None:
#                 lock = threading.RLock()
#                 self._locks[workspace_id] = lock

#             return lock

#     def _is_running(self, container: str) -> bool:

#         try:
#             result = subprocess.run(["docker", "inspect", "-f", "{{.State.Running}}", container], capture_output=True, text=True, timeout=10)
#         except (OSError, subprocess.SubprocessError):
#             return False

#         return result.returncode == 0 and result.stdout.strip() == "true"

#     # Removes the container by name, even when it is stopped, exited or half created.
#     def _remove_by_name(self, name: str) -> None:

#         try:
#             subprocess.run(["docker", "rm", "-f", name], capture_output=True, text=True, timeout=20)
#         except (OSError, subprocess.SubprocessError):
#             pass

#     # =====================================================
#     # Container name
#     # =====================================================

#     def _container_name(
#         self,
#         workspace_id: str,
#     ) -> str:

#         safe_id = "".join(
#             character
#             for character in workspace_id
#             if character.isalnum()
#             or character in "-_"
#         )

#         return (
#             f"{SANDBOX_CONTAINER_PREFIX}-"
#             f"{safe_id[:32]}"
#         )

#     # =====================================================
#     # Create sandbox
#     # =====================================================

#     def create(self, workspace_id: str, workspace_path: str) -> str:

#         with self._name_lock(workspace_id):

#             try:
#                 return self._create_unlocked(workspace_id, workspace_path)
#             except SandboxError as error:
#                 if "already in use" not in str(error):
#                     raise

#             self._remove_by_name(self._container_name(workspace_id))

#             return self._create_unlocked(workspace_id, workspace_path)

#     def _create_unlocked(
#         self,
#         workspace_id: str,
#         workspace_path: str,
#     ) -> str:

#         if not self.is_available():

#             raise SandboxError(
#                 "Docker is not available. "
#                 "Start Docker Desktop first."
#             )

#         workspace = Path(
#             workspace_path
#         ).resolve()

#         workspace.mkdir(
#             parents=True,
#             exist_ok=True,
#         )

#         container_name = self._container_name(
#             workspace_id
#         )

#         # Remove stale container if one exists.
#         self.remove(
#             workspace_id
#         )

#         command = [
#             "docker",
#             "run",
#             "-d",

#             "--name",
#             container_name,

#             "--init",
#             "--workdir",
#             "/workspace",

#             "--memory",
#             SANDBOX_MEMORY,

#             "--cpus",
#             SANDBOX_CPUS,

#             "--pids-limit",
#             str(SANDBOX_PIDS_LIMIT),

#             "--cap-drop",
#             "ALL",

#             "--security-opt",
#             "no-new-privileges",

#             "--tmpfs",
#             "/tmp:rw,nosuid,nodev",

#             "--tmpfs",
#             "/run:rw,nosuid,nodev",

#             "-e",
#             "HOME=/tmp/ase-home",

#             "-e",
#             "GEMINI_API_KEY="
#             + GEMINI_API_KEY,

#             "-v",
#             f"{workspace}:/workspace",

#             "-e",
#             "HOST=0.0.0.0",

#             *self._port_args(),

#             SANDBOX_IMAGE,

#             "sleep",
#             "infinity",
#         ]

#         result = subprocess.run(
#             command,
#             capture_output=True,
#             text=True,
#             timeout=60,
#         )

#         if result.returncode != 0:

#             raise SandboxError(
#                 "Failed to create Docker sandbox:\n"
#                 + result.stderr
#             )

#         container_id = result.stdout.strip()

#         with self._lock:

#             self._containers[
#                 workspace_id
#             ] = container_id

#         return container_id

#     # =====================================================
#     # Get container
#     # =====================================================

#     # def get(
#     #     self,
#     #     workspace_id: str,
#     # ) -> str | None:

#     #     with self._lock:

#     #         return self._containers.get(
#     #             workspace_id
#     #         )
#     def get(self, workspace_id: str) -> str | None:

#         with self._lock:
#             container = self._containers.get(workspace_id)

#         if container:
#             return container

#         # Not tracked (new instance / backend reloaded): look it up by name.
#         try:
#             result = subprocess.run(
#                 ["docker", "inspect", "-f", "{{.Id}} {{.State.Running}}",
#                     self._container_name(workspace_id)],
#                 capture_output=True, text=True, timeout=10,
#             )
#         except Exception:
#             return None

#         if result.returncode != 0:
#             return None

#         parts = result.stdout.split()

#         if len(parts) == 2 and parts[1] == "true":
#             with self._lock:
#                 self._containers[workspace_id] = parts[0]
#             return parts[0]

#         return None

#     # =====================================================
#     # Ensure container
#     # =====================================================

#     def ensure(self, workspace_id: str, workspace_path: str) -> str:

#         with self._name_lock(workspace_id):

#             existing = self.get(workspace_id)

#             if existing and self._is_running(existing) and not self._is_outdated(existing):
#                 return existing

#             return self.create(workspace_id, workspace_path)

#     # =====================================================
#     # Exec
#     # =====================================================

#     def exec(
#         self,
#         workspace_id: str,
#         command: list[str],
#         *,
#         interactive: bool = False,
#     ):

#         container = self.get(workspace_id)

#         if not container:
#             raise SandboxError("Sandbox container does not exist.")

#         docker_command = [
#             "docker",
#             "exec",
#             "-w",
#             "/workspace"
#         ]

#         if interactive:

#             docker_command.extend([
#                 "-i",
#                 "-e",
#                 "TERM=xterm-256color"
#             ])

#         docker_command.extend([
#             container,
#             *command,
#         ])

#         return subprocess.Popen(
#             docker_command,
#             stdin=subprocess.PIPE if interactive else subprocess.DEVNULL,
#             stdout=subprocess.PIPE,
#             stderr=subprocess.STDOUT,
#             bufsize=0,
#             text=False,
#             creationflags=(
#                 subprocess.CREATE_NEW_PROCESS_GROUP
#                 if os.name == "nt"
#                 else 0
#             ),
#         )

#     def get_ports(
#         self,
#         workspace_id: str,
#     ):

#         container = self.get(
#             workspace_id
#         )

#         if not container:

#             return {}

#         result = subprocess.run(
#             [
#                 "docker",
#                 "port",
#                 container,
#             ],
#             capture_output=True,
#             text=True,
#         )

#         if result.returncode != 0:

#             return {}

#         mappings = {}

#         for line in result.stdout.splitlines():

#             line = line.strip()

#             if not line:
#                 continue

#             try:

#                 container_part, host_part = (
#                     line.split(
#                         " -> "
#                     )
#                 )

#                 container_port = (
#                     container_part
#                     .split("/")
#                     [0]
#                 )

#                 host_port = (
#                     host_part
#                     .rsplit(
#                         ":",
#                         1
#                     )[-1]
#                 )

#                 mappings[
#                     int(container_port)
#                 ] = int(host_port)

#             except (
#                 ValueError,
#                 IndexError,
#             ):

#                 continue

#         return mappings

#     # =====================================================
#     # Preview ports
#     # =====================================================

#     def _port_args(self) -> list[str]:
#         args = []

#         for port in SANDBOX_PREVIEW_PORTS:
#             args += ["-p", f"{SANDBOX_PORT_BIND}::{port}"]

#         return args

#     # A container is outdated when it was built from an older image or without the preview ports.
#     def _is_outdated(self, container: str) -> bool:
#         try:
#             current = subprocess.run(["docker", "inspect", "-f", "{{.Image}}|{{json .HostConfig.PortBindings}}", container], capture_output=True, text=True, timeout=10)
#             latest = subprocess.run(["docker", "image", "inspect", "-f", "{{.Id}}", SANDBOX_IMAGE], capture_output=True, text=True, timeout=10)
#         except Exception:
#             return False

#         if current.returncode != 0:
#             return False

#         image, _, bindings = current.stdout.strip().partition("|")
#         newest = latest.stdout.strip() if latest.returncode == 0 else ""

#         if newest and image != newest:
#             return True

#         try:
#             published = json.loads(bindings or "null") or {}
#         except ValueError:
#             published = {}

#         return any(f"{port}/tcp" not in published for port in SANDBOX_PREVIEW_PORTS)

#     # Reads /proc/net inside the container: {port: "public" | "loopback"} for every listening TCP socket.
#     def get_listening(self, workspace_id: str) -> dict[int, str]:
#         container = self.get(workspace_id)

#         if not container:
#             return {}

#         try:
#             result = subprocess.run(["docker", "exec", container, "cat", "/proc/net/tcp", "/proc/net/tcp6"], capture_output=True, text=True, timeout=10)
#         except Exception:
#             return {}

#         listening = {}

#         for line in result.stdout.splitlines():
#             fields = line.split()

#             if len(fields) < 4 or fields[3] != "0A" or ":" not in fields[1]:
#                 continue

#             address, port_hex = fields[1].rsplit(":", 1)

#             try:
#                 port = int(port_hex, 16)
#             except ValueError:
#                 continue

#             if listening.get(port) != "public":
#                 listening[port] = "loopback" if address in LOOPBACK_ADDRESSES else "public"

#         return listening

#     def stop(
#         self,
#         workspace_id: str,
#     ):

#         container = self.get(
#             workspace_id
#         )

#         if not container:
#             return

#         subprocess.run(
#             [
#                 "docker",
#                 "stop",
#                 "-t",
#                 "5",
#                 container,
#             ],
#             capture_output=True,
#             text=True,
#             timeout=15,
#         )

#     # =====================================================
#     # Remove
#     # =====================================================

#     def remove(self, workspace_id: str):

#         self._remove_by_name(self._container_name(workspace_id))

#         with self._lock:
#             self._containers.pop(workspace_id, None)

#     # =====================================================
#     # Container status
#     # =====================================================

#     def status(
#         self,
#         workspace_id: str,
#     ) -> dict:

#         container = self.get(
#             workspace_id
#         )

#         if not container:

#             return {
#                 "exists": False,
#                 "running": False,
#             }

#         result = subprocess.run(
#             [
#                 "docker",
#                 "inspect",
#                 "-f",
#                 "{{json .State}}",
#                 container,
#             ],
#             capture_output=True,
#             text=True,
#         )

#         if result.returncode != 0:

#             return {
#                 "exists": False,
#                 "running": False,
#             }

#         state = json.loads(
#             result.stdout
#         )

#         return {
#             "exists": True,
#             "running": bool(
#                 state.get("Running")
#             ),
#             "status": state.get(
#                 "Status"
#             ),
#         }

import json
import os
import subprocess
import threading
import uuid

from pathlib import Path

from app.config import (
    SANDBOX_CONTAINER_PREFIX,
    SANDBOX_CPUS,
    SANDBOX_ENABLED,
    SANDBOX_IMAGE,
    SANDBOX_MEMORY,
    SANDBOX_PIDS_LIMIT,
    SANDBOX_PORT_BIND,
    SANDBOX_PREVIEW_PORTS,
    GEMINI_API_KEY,
)

LOOPBACK_ADDRESSES = {"0100007F", "00000000000000000000000001000000", "0000000000000000FFFF00000100007F"}


class SandboxError(RuntimeError):
    pass


DISABLED_MESSAGE = "Command execution is disabled on this server (SANDBOX_ENABLED=false)."


class SandboxManager:

    def __init__(self):
        self._containers: dict[
            str,
            str,
        ] = {}

        self._locks = {}

        self._lock = threading.Lock()

    # =====================================================
    # Docker availability
    # =====================================================

    def is_available(self) -> bool:

        try:
            result = subprocess.run(["docker", "info"], capture_output=True, text=True, timeout=10)
        except (OSError, subprocess.SubprocessError):
            return False

        return result.returncode == 0

    # One lock per workspace so parallel calls never race on the container name.
    def _name_lock(self, workspace_id: str):

        with self._lock:
            lock = self._locks.get(workspace_id)

            if lock is None:
                lock = threading.RLock()
                self._locks[workspace_id] = lock

            return lock

    def _is_running(self, container: str) -> bool:

        try:
            result = subprocess.run(["docker", "inspect", "-f", "{{.State.Running}}", container], capture_output=True, text=True, timeout=10)
        except (OSError, subprocess.SubprocessError):
            return False

        return result.returncode == 0 and result.stdout.strip() == "true"

    # Removes the container by name, even when it is stopped, exited or half created.
    def _remove_by_name(self, name: str) -> None:

        try:
            subprocess.run(["docker", "rm", "-f", name], capture_output=True, text=True, timeout=20)
        except (OSError, subprocess.SubprocessError):
            pass

    def _container_name(
        self,
        workspace_id: str,
    ) -> str:

        safe_id = "".join(
            character
            for character in workspace_id
            if character.isalnum()
            or character in "-_"
        )

        return (
            f"{SANDBOX_CONTAINER_PREFIX}-"
            f"{safe_id[:32]}"
        )

    # =====================================================
    # Create sandbox
    # =====================================================

    def create(self, workspace_id: str, workspace_path: str) -> str:

        if not SANDBOX_ENABLED:
            return ""

        with self._name_lock(workspace_id):

            try:
                return self._create_unlocked(workspace_id, workspace_path)
            except SandboxError as error:
                if "already in use" not in str(error):
                    raise

            self._remove_by_name(self._container_name(workspace_id))

            return self._create_unlocked(workspace_id, workspace_path)

    def _create_unlocked(
        self,
        workspace_id: str,
        workspace_path: str,
    ) -> str:

        if not self.is_available():

            raise SandboxError(
                "Docker is not available. "
                "Start Docker Desktop first."
            )

        workspace = Path(
            workspace_path
        ).resolve()

        workspace.mkdir(
            parents=True,
            exist_ok=True,
        )

        container_name = self._container_name(
            workspace_id
        )

        # Remove stale container if one exists.
        self.remove(
            workspace_id
        )

        command = [
            "docker",
            "run",
            "-d",

            "--name",
            container_name,

            "--init",
            "--workdir",
            "/workspace",

            "--memory",
            SANDBOX_MEMORY,

            "--cpus",
            SANDBOX_CPUS,

            "--pids-limit",
            str(SANDBOX_PIDS_LIMIT),

            "--cap-drop",
            "ALL",

            "--security-opt",
            "no-new-privileges",

            "--tmpfs",
            "/tmp:rw,nosuid,nodev",

            "--tmpfs",
            "/run:rw,nosuid,nodev",

            "-e",
            "HOME=/tmp/ase-home",

            "-e",
            "GEMINI_API_KEY="
            + GEMINI_API_KEY,

            "-v",
            f"{workspace}:/workspace",

            "-e",
            "HOST=0.0.0.0",

            *self._port_args(),

            SANDBOX_IMAGE,

            "sleep",
            "infinity",
        ]

        result = subprocess.run(
            command,
            capture_output=True,
            text=True,
            timeout=60,
        )

        if result.returncode != 0:

            raise SandboxError(
                "Failed to create Docker sandbox:\n"
                + result.stderr
            )

        container_id = result.stdout.strip()

        with self._lock:

            self._containers[
                workspace_id
            ] = container_id

        return container_id

    # =====================================================
    # Get container
    # =====================================================

    # def get(
    #     self,
    #     workspace_id: str,
    # ) -> str | None:

    #     with self._lock:

    #         return self._containers.get(
    #             workspace_id
    #         )
    def get(self, workspace_id: str) -> str | None:

        if not SANDBOX_ENABLED:
            return None

        with self._lock:
            container = self._containers.get(workspace_id)

        if container:
            return container

        # Not tracked (new instance / backend reloaded): look it up by name.
        try:
            result = subprocess.run(
                ["docker", "inspect", "-f", "{{.Id}} {{.State.Running}}",
                    self._container_name(workspace_id)],
                capture_output=True, text=True, timeout=10,
            )
        except Exception:
            return None

        if result.returncode != 0:
            return None

        parts = result.stdout.split()

        if len(parts) == 2 and parts[1] == "true":
            with self._lock:
                self._containers[workspace_id] = parts[0]
            return parts[0]

        return None

    # =====================================================
    # Ensure container
    # =====================================================

    def ensure(self, workspace_id: str, workspace_path: str) -> str:

        if not SANDBOX_ENABLED:
            return ""

        with self._name_lock(workspace_id):

            existing = self.get(workspace_id)

            if existing and self._is_running(existing) and not self._is_outdated(existing):
                return existing

            return self.create(workspace_id, workspace_path)

    # =====================================================
    # Exec
    # =====================================================

    def exec(
        self,
        workspace_id: str,
        command: list[str],
        *,
        interactive: bool = False,
    ):

        if not SANDBOX_ENABLED:
            raise SandboxError(DISABLED_MESSAGE)

        container = self.get(workspace_id)

        if not container:
            raise SandboxError("Sandbox container does not exist.")

        docker_command = [
            "docker",
            "exec",
            "-w",
            "/workspace"
        ]

        if interactive:

            docker_command.extend([
                "-i",
                "-e",
                "TERM=xterm-256color"
            ])

        docker_command.extend([
            container,
            *command,
        ])

        return subprocess.Popen(
            docker_command,
            stdin=subprocess.PIPE if interactive else subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            bufsize=0,
            text=False,
            creationflags=(
                subprocess.CREATE_NEW_PROCESS_GROUP
                if os.name == "nt"
                else 0
            ),
        )

    def get_ports(
        self,
        workspace_id: str,
    ):

        container = self.get(
            workspace_id
        )

        if not container:

            return {}

        result = subprocess.run(
            [
                "docker",
                "port",
                container,
            ],
            capture_output=True,
            text=True,
        )

        if result.returncode != 0:

            return {}

        mappings = {}

        for line in result.stdout.splitlines():

            line = line.strip()

            if not line:
                continue

            try:

                container_part, host_part = (
                    line.split(
                        " -> "
                    )
                )

                container_port = (
                    container_part
                    .split("/")
                    [0]
                )

                host_port = (
                    host_part
                    .rsplit(
                        ":",
                        1
                    )[-1]
                )

                mappings[
                    int(container_port)
                ] = int(host_port)

            except (
                ValueError,
                IndexError,
            ):

                continue

        return mappings

    # =====================================================
    # Preview ports
    # =====================================================

    def _port_args(self) -> list[str]:
        args = []

        for port in SANDBOX_PREVIEW_PORTS:
            args += ["-p", f"{SANDBOX_PORT_BIND}::{port}"]

        return args

    # A container is outdated when it was built from an older image or without the preview ports.
    def _is_outdated(self, container: str) -> bool:
        try:
            current = subprocess.run(["docker", "inspect", "-f", "{{.Image}}|{{json .HostConfig.PortBindings}}", container], capture_output=True, text=True, timeout=10)
            latest = subprocess.run(["docker", "image", "inspect", "-f", "{{.Id}}", SANDBOX_IMAGE], capture_output=True, text=True, timeout=10)
        except Exception:
            return False

        if current.returncode != 0:
            return False

        image, _, bindings = current.stdout.strip().partition("|")
        newest = latest.stdout.strip() if latest.returncode == 0 else ""

        if newest and image != newest:
            return True

        try:
            published = json.loads(bindings or "null") or {}
        except ValueError:
            published = {}

        return any(f"{port}/tcp" not in published for port in SANDBOX_PREVIEW_PORTS)

    # Reads /proc/net inside the container: {port: "public" | "loopback"} for every listening TCP socket.
    def get_listening(self, workspace_id: str) -> dict[int, str]:
        container = self.get(workspace_id)

        if not container:
            return {}

        try:
            result = subprocess.run(["docker", "exec", container, "cat", "/proc/net/tcp", "/proc/net/tcp6"], capture_output=True, text=True, timeout=10)
        except Exception:
            return {}

        listening = {}

        for line in result.stdout.splitlines():
            fields = line.split()

            if len(fields) < 4 or fields[3] != "0A" or ":" not in fields[1]:
                continue

            address, port_hex = fields[1].rsplit(":", 1)

            try:
                port = int(port_hex, 16)
            except ValueError:
                continue

            if listening.get(port) != "public":
                listening[port] = "loopback" if address in LOOPBACK_ADDRESSES else "public"

        return listening

    def stop(
        self,
        workspace_id: str,
    ):

        container = self.get(
            workspace_id
        )

        if not container:
            return

        subprocess.run(
            [
                "docker",
                "stop",
                "-t",
                "5",
                container,
            ],
            capture_output=True,
            text=True,
            timeout=15,
        )

    # =====================================================
    # Remove
    # =====================================================

    def remove(self, workspace_id: str):

        if not SANDBOX_ENABLED:
            return

        self._remove_by_name(self._container_name(workspace_id))

        with self._lock:
            self._containers.pop(workspace_id, None)

    # =====================================================
    # Container status
    # =====================================================

    def status(
        self,
        workspace_id: str,
    ) -> dict:

        container = self.get(
            workspace_id
        )

        if not container:

            return {
                "exists": False,
                "running": False,
            }

        result = subprocess.run(
            [
                "docker",
                "inspect",
                "-f",
                "{{json .State}}",
                container,
            ],
            capture_output=True,
            text=True,
        )

        if result.returncode != 0:

            return {
                "exists": False,
                "running": False,
            }

        state = json.loads(
            result.stdout
        )

        return {
            "exists": True,
            "running": bool(
                state.get("Running")
            ),
            "status": state.get(
                "Status"
            ),
        }