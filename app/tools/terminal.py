# import subprocess
# from crewai.tools import BaseTool
# from app.core.sandbox import SandboxManager
# from app.core.progress import tracked_tool

# class TerminalTool(BaseTool):
#     name: str = "run_terminal_command"
    
#     description: str = (
#         "Run terminal commands inside the repository in an isolated Docker sandbox. "
#         "Use this for package managers, tests, builds, linters, "
#         "and commands that require a terminal. "
#         "Do not use shell commands for basic filesystem operations."
#     )

#     workspace_id: str
#     workspace: str
#     sandbox_manager: SandboxManager
#     event_emitter: object | None = None
#     verification_phase: str = "after_change"

#     @tracked_tool("terminal")
#     def _run(self, command: str) -> str:
        
#         dangerous = [
#             "rm -rf /",
#             "shutdown",
#             "reboot",
#         ]

#         normalized = command.lower()
#         for blocked in dangerous:
#             if blocked in normalized:
#                 return "Command blocked for safety."

#         try:
#             if self.event_emitter:
#                 self.event_emitter.emit(
#                     stage="verification",
#                     event_type="command_started",
#                     message=f"Running: {command}",
#                     metadata={
#                         "command": command,
#                         "workspace_id": self.workspace_id,
#                         "phase": self.verification_phase,
#                     },
#                 )

#             # Execute inside Docker container
#             process = self.sandbox_manager.exec(
#                 self.workspace_id,
#                 ["timeout", "-k", "5", "600", "/bin/bash", "-c", command],
#                 interactive=False,
#             )

#             # Let Stop kill this command immediately
#             if self.event_emitter and hasattr(
#                 self.event_emitter, "register_process"
#             ):
#                 self.event_emitter.register_process(process)

#             try:
#                 stdout, stderr = process.communicate(timeout=630)
#             finally:
#                 if self.event_emitter and hasattr(
#                     self.event_emitter, "unregister_process"
#                 ):
#                     self.event_emitter.unregister_process(process)

#             # If Stop was pressed, abort the agent here
#             if self.event_emitter and hasattr(
#                 self.event_emitter, "raise_if_cancelled"
#             ):
#                 self.event_emitter.raise_if_cancelled()

#             returncode = process.returncode

#             output = stdout.decode('utf-8', errors='replace')
#             error = stderr.decode('utf-8', errors='replace') if stderr else ""

#             if self.event_emitter:
#                 if returncode == 0:
#                     self.event_emitter.emit(
#                         stage="verification",
#                         event_type="command_succeeded",
#                         message=f"Command succeeded: {command}",
#                         metadata={
#                             "command": command,
#                             "exit_code": returncode,
#                             "phase": self.verification_phase,
#                         },
#                     )
#                 else:
#                     self.event_emitter.emit(
#                         stage="verification",
#                         event_type="command_failed",
#                         message=f"Command failed: {command}",
#                         metadata={
#                             "command": command,
#                             "exit_code": returncode,
#                             "phase": self.verification_phase,
#                         },
#                     )

#             combined_output = output + ("\n" + error if error else "")
#             return (
#                 f"Exit code: {returncode}\n\n"
#                 f"{combined_output[-20000:]}"
#             )

#         except subprocess.TimeoutExpired:
#             try:
#                 process.kill()
#             except Exception:
#                 pass
#             return "Command timed out after 600 seconds."
#         except Exception as e:
#             return f"Command failed: {str(e)}"

import subprocess
from crewai.tools import BaseTool
from app.config import SANDBOX_ENABLED
from app.core.sandbox import SandboxManager
from app.core.progress import tracked_tool

class TerminalTool(BaseTool):
    name: str = "run_terminal_command"
    
    description: str = (
        "Run terminal commands inside the repository in an isolated Docker sandbox. "
        "Use this for package managers, tests, builds, linters, "
        "and commands that require a terminal. "
        "Do not use shell commands for basic filesystem operations."
    )

    workspace_id: str
    workspace: str
    sandbox_manager: SandboxManager
    event_emitter: object | None = None
    verification_phase: str = "after_change"

    @tracked_tool("terminal")
    def _run(self, command: str) -> str:

        if not SANDBOX_ENABLED:
            return (
                "Command execution is disabled on this server. Do not retry. "
                "Check the code by reading it, and report tests and builds as NOT RUN."
            )
        
        dangerous = [
            "rm -rf /",
            "shutdown",
            "reboot",
        ]

        normalized = command.lower()
        for blocked in dangerous:
            if blocked in normalized:
                return "Command blocked for safety."

        try:
            if self.event_emitter:
                self.event_emitter.emit(
                    stage="verification",
                    event_type="command_started",
                    message=f"Running: {command}",
                    metadata={
                        "command": command,
                        "workspace_id": self.workspace_id,
                        "phase": self.verification_phase,
                    },
                )

            # Execute inside Docker container
            process = self.sandbox_manager.exec(
                self.workspace_id,
                ["timeout", "-k", "5", "600", "/bin/bash", "-c", command],
                interactive=False,
            )

            # Let Stop kill this command immediately
            if self.event_emitter and hasattr(
                self.event_emitter, "register_process"
            ):
                self.event_emitter.register_process(process)

            try:
                stdout, stderr = process.communicate(timeout=630)
            finally:
                if self.event_emitter and hasattr(
                    self.event_emitter, "unregister_process"
                ):
                    self.event_emitter.unregister_process(process)

            # If Stop was pressed, abort the agent here
            if self.event_emitter and hasattr(
                self.event_emitter, "raise_if_cancelled"
            ):
                self.event_emitter.raise_if_cancelled()

            returncode = process.returncode

            output = stdout.decode('utf-8', errors='replace')
            error = stderr.decode('utf-8', errors='replace') if stderr else ""

            if self.event_emitter:
                if returncode == 0:
                    self.event_emitter.emit(
                        stage="verification",
                        event_type="command_succeeded",
                        message=f"Command succeeded: {command}",
                        metadata={
                            "command": command,
                            "exit_code": returncode,
                            "phase": self.verification_phase,
                        },
                    )
                else:
                    self.event_emitter.emit(
                        stage="verification",
                        event_type="command_failed",
                        message=f"Command failed: {command}",
                        metadata={
                            "command": command,
                            "exit_code": returncode,
                            "phase": self.verification_phase,
                        },
                    )

            combined_output = output + ("\n" + error if error else "")
            return (
                f"Exit code: {returncode}\n\n"
                f"{combined_output[-20000:]}"
            )

        except subprocess.TimeoutExpired:
            try:
                process.kill()
            except Exception:
                pass
            return "Command timed out after 600 seconds."
        except Exception as e:
            return f"Command failed: {str(e)}"