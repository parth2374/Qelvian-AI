# import threading
# from datetime import datetime, timezone
# from typing import Any, Callable


# EventCallback = Callable[[dict[str, Any]], None]


# class JobCancelled(BaseException):
#     """
#     Raised inside the running pipeline when the user presses Stop.

#     Deliberately a BaseException (not Exception) so the many
#     `except Exception:` blocks in tools / CrewAI / runner.py
#     cannot swallow it.
#     """


# # Events that must still be emitted after cancellation was requested.
# _ALWAYS_EMIT = {"execution_cancelled"}


# class ExecutionEventEmitter:

#     def __init__(
#         self,
#         callback: EventCallback | None = None,
#     ):
#         self.callback = callback

#         self._cancel_event = threading.Event()
#         self._processes = set()
#         self._processes_lock = threading.Lock()

#     # -----------------------------------------------------
#     # Cancellation
#     # -----------------------------------------------------

#     def is_cancelled(self) -> bool:
#         return self._cancel_event.is_set()

#     def raise_if_cancelled(self) -> None:
#         if self._cancel_event.is_set():
#             raise JobCancelled("Execution stopped by user.")

#     def cancel(self) -> None:
#         self._cancel_event.set()

#         with self._processes_lock:
#             processes = list(self._processes)

#         for process in processes:
#             try:
#                 process.kill()
#             except Exception:
#                 pass

#     def register_process(self, process) -> None:
#         with self._processes_lock:
#             self._processes.add(process)

#         # Cancel may have arrived just before registration.
#         if self._cancel_event.is_set():
#             try:
#                 process.kill()
#             except Exception:
#                 pass

#     def unregister_process(self, process) -> None:
#         with self._processes_lock:
#             self._processes.discard(process)

#     # -----------------------------------------------------
#     # Emit
#     # -----------------------------------------------------

#     def emit(
#         self,
#         *,
#         stage: str,
#         event_type: str,
#         message: str,
#         metadata: dict[str, Any] | None = None,
#     ) -> dict[str, Any]:

#         # Every tool / stage emits events, so this is the main
#         # place where a running job notices the Stop request.
#         if event_type not in _ALWAYS_EMIT:
#             self.raise_if_cancelled()

#         event = {
#             "timestamp": datetime.now(timezone.utc).isoformat(),
#             "stage": stage,
#             "event_type": event_type,
#             "message": message,
#             "metadata": metadata or {},
#         }

#         if self.callback:
#             try:
#                 self.callback(event)
#             except Exception:
#                 # Event logging must never break the agent.
#                 pass

#         return event


# def cancel_step_callback(event_emitter):
#     """
#     Used as CrewAI `step_callback` so cancellation is also noticed
#     between agent steps (not only when a tool is called).
#     """

#     def _callback(*args, **kwargs):
#         if event_emitter is not None:
#             event_emitter.raise_if_cancelled()

#     return _callback

import threading
from datetime import datetime, timezone
from typing import Any, Callable


EventCallback = Callable[[dict[str, Any]], None]


class JobCancelled(BaseException):
    """
    Raised inside the running pipeline when the user presses Stop.

    Deliberately a BaseException (not Exception) so the many
    `except Exception:` blocks in tools / CrewAI / runner.py
    cannot swallow it.
    """


# Events that must still be emitted after cancellation was requested.
_ALWAYS_EMIT = {"execution_cancelled"}


class ExecutionEventEmitter:

    def __init__(
        self,
        callback: EventCallback | None = None,
    ):
        self.callback = callback

        self._cancel_event = threading.Event()
        self._processes = set()
        self._processes_lock = threading.Lock()

    # -----------------------------------------------------
    # Cancellation
    # -----------------------------------------------------

    def is_cancelled(self) -> bool:
        return self._cancel_event.is_set()

    def raise_if_cancelled(self) -> None:
        if self._cancel_event.is_set():
            raise JobCancelled("Execution stopped by user.")

    def cancel(self) -> None:
        self._cancel_event.set()

        with self._processes_lock:
            processes = list(self._processes)

        for process in processes:
            try:
                process.kill()
            except Exception:
                pass

    def register_process(self, process) -> None:
        with self._processes_lock:
            self._processes.add(process)

        # Cancel may have arrived just before registration.
        if self._cancel_event.is_set():
            try:
                process.kill()
            except Exception:
                pass

    def unregister_process(self, process) -> None:
        with self._processes_lock:
            self._processes.discard(process)

    # -----------------------------------------------------
    # Emit
    # -----------------------------------------------------

    def emit(
        self,
        *,
        stage: str,
        event_type: str,
        message: str,
        metadata: dict[str, Any] | None = None,
    ) -> dict[str, Any]:

        # Every tool / stage emits events, so this is the main
        # place where a running job notices the Stop request.
        if event_type not in _ALWAYS_EMIT:
            self.raise_if_cancelled()

        event = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "stage": stage,
            "event_type": event_type,
            "message": message,
            "metadata": metadata or {},
        }

        if self.callback:
            try:
                self.callback(event)
            except Exception:
                # Event logging must never break the agent.
                pass

        return event


def cancel_step_callback(event_emitter):
    """
    Used as CrewAI `step_callback` so cancellation is also noticed
    between agent steps (not only when a tool is called).
    """

    def _callback(*args, **kwargs):
        if event_emitter is not None:
            event_emitter.raise_if_cancelled()

    return _callback