"""
Runs the board queue on the backend, so cards are worked on even when no
browser tab is open.

Every few seconds this thread asks Convex for the next queued card of each
workspace (Convex hands out at most one per workspace and never one while
that workspace is busy), starts the backend job for it, approves the plan
automatically, and tells Convex how the job ended.

It talks to Convex the same way convex_usage.py does (CONVEX_SITE_URL and
INTERNAL_API_KEY). Without them the dispatcher stays off.

Run the API as ONE process (no --workers N): jobs live in this process's
memory, so a second process could not see the first one's jobs.
"""

import threading
import time
from typing import Callable

from app.integrations.convex_usage import _post, _settings

CLAIM_EVERY_SECONDS = 3.0
ADOPT_EVERY_SECONDS = 15.0
POLL_SECONDS = 2.0

# How long a workspace is skipped after the backend says it is busy.
BUSY_HOLD_SECONDS = {
    "still_stopping": 3.0,
    "workspace_busy": 8.0,
    "awaiting_review": 10.0,
}

# After any other start problem (no credits, agent turned off, ...).
FAILED_START_HOLD_SECONDS = 30.0

CLARIFICATION_MESSAGE = (
    "The agent needs more detail to continue. Add context to the "
    "description and run it again."
)

# The board runs hands-off, so nobody is there to answer the agent's
# question. Instead of failing the card, the agent is told to decide.
AUTO_CLARIFICATION_ANSWER = (
    "No one is available to answer questions. Make the most reasonable "
    "assumption yourself, keep the change small and focused, follow the "
    "repository's existing patterns, and implement it now. If the task "
    "asks for something to be empty or a placeholder, create it as a "
    "minimal placeholder."
)

def _friendly_error(message: str) -> str:
    lowered = (message or "").lower()

    if "clarification" in lowered:
        return CLARIFICATION_MESSAGE

    if any(
        text in lowered
        for text in (
            "429",
            "resource_exhausted",
            "quota",
            "rate limit",
            "too many requests",
        )
    ):
        return "The AI models hit their usage limit. Wait a few minutes and run again."

    if any(
        text in lowered
        for text in (
            "503",
            "unavailable",
            "high demand",
        )
    ):
        return "The AI models are busy right now. Run again in a few minutes."

    if "model turn" in lowered or "invalid_argument" in lowered:
        return "A model rejected the request. Run again and the AI team will try another model."

    # Raw git / shell output is useless on a card. Keep it short and clear.
    if (
        "cmd(" in lowered
        or "exit code" in lowered
        or "git diff" in lowered
        or "git add" in lowered
        or "index.lock" in lowered
    ):
        return (
            "A git step failed while collecting the changes. "
            "Run it again; build folders are now ignored automatically."
        )

    if "workspace is not a git repository" in lowered:
        return "The workspace is not a Git repository. Open the workspace again or create it again."

    text = " ".join((message or "The run failed.").split())

    return text if len(text) <= 280 else text[:277].rstrip() + "..."

def _clarification_message(clarification: dict | None) -> str:
    """Show the agent's real question on the card (Convex keeps ~300 chars)."""
    question = str((clarification or {}).get("question") or "").strip()

    if not question:
        return CLARIFICATION_MESSAGE

    text = f"The agent needs more detail: {question}"

    if len(text) > 280:
        text = text[:277].rstrip() + "..."

    return text

class BoardDispatcher:
    def __init__(
        self,
        start_job: Callable[..., dict],
        get_job: Callable[[str], dict | None],
        approve_plan: Callable[[str, str], dict],
        stop_job: Callable[[str], dict],
        answer_clarification: Callable[[str, str], dict] | None = None,
    ):
        self.start_job = start_job
        self.get_job = get_job
        self.approve_plan = approve_plan
        self.stop_job = stop_job
        self.answer_clarification = answer_clarification

        # task id -> {"run_id": str}
        self.watched: dict[str, dict] = {}
        # backend workspace id -> time.monotonic() until which it is skipped
        self.paused: dict[str, float] = {}

        self._last_claim = 0.0
        self._last_adopt = 0.0

    # -- Convex -------------------------------------------------------

    def _call(self, op: str, **fields):
        """Returns the decoded answer, or None if Convex said no / is down."""
        try:
            response = _post(
                "/board/dispatch", {"op": op, **fields}, timeout=15
            )

            if response is None:
                return None

            if not response.ok:
                print(
                    f"[board] Convex rejected '{op}': "
                    f"HTTP {response.status_code} {response.text[:200]}"
                )
                return None

            return response.json()
        except Exception as error:
            print(f"[board] Could not reach Convex for '{op}': {error}")
            return None

    # -- Main loop ----------------------------------------------------

    def run_forever(self):
        print("[board] Dispatcher started.")

        while True:
            try:
                self.tick()
            except Exception as error:
                print(f"[board] Dispatcher error: {error}")

            time.sleep(POLL_SECONDS)

    def tick(self):
        now = time.monotonic()

        if now - self._last_claim >= CLAIM_EVERY_SECONDS:
            self._last_claim = now
            self._claim()

        if now - self._last_adopt >= ADOPT_EVERY_SECONDS:
            self._last_adopt = now
            self._adopt()

        self._poll()

    # -- Starting cards -----------------------------------------------

    def _claim(self):
        now = time.monotonic()
        skip = [ws for ws, until in self.paused.items() if until > now]

        self.paused = {
            ws: until for ws, until in self.paused.items() if until > now
        }

        claims = self._call("claim", skip=skip)

        for claim in claims or []:
            self._start(claim)

    def _start(self, claim: dict):
        task_id = claim["taskId"]
        workspace_id = claim["backendWorkspaceId"]

        try:
            result = self.start_job(
                workspace_id,
                claim["prompt"],
                claim.get("agentConfig"),
                claim.get("startStage") or "research",
                task_id,
            )
        except Exception as error:
            result = {"success": False, "error": str(error)}

        if not result.get("success"):
            hold = BUSY_HOLD_SECONDS.get(result.get("code") or "")

            if hold is not None:
                # Not a failure: the card goes back in the queue.
                self._call("release", taskId=task_id)
                self.paused[workspace_id] = time.monotonic() + hold
                return

            message = str(result.get("error") or "Could not start the AI team.")

            self._call("report", taskId=task_id, state="failed", message=message)
            self.paused[workspace_id] = (
                time.monotonic() + FAILED_START_HOLD_SECONDS
            )
            return

        run_id = result["job_id"]
        reply = None

        for attempt in range(3):
            reply = self._call("attach", taskId=task_id, runId=run_id)

            if reply is not None:
                break

            time.sleep(1 + attempt)

        if reply is None or not reply.get("ok"):
            # The card was stopped or replaced meanwhile, or Convex is gone.
            # Do not leave an agent running that nobody tracks.
            try:
                self.stop_job(run_id)
            except Exception:
                pass

            if reply is None:
                self._call("release", taskId=task_id)

            return

        self.watched[task_id] = {"run_id": run_id}

    # -- Following jobs -----------------------------------------------

    def _finish(self, task_id: str, run_id: str, **report) -> bool:
        reply = self._call(
            "report", taskId=task_id, runId=run_id, **report
        )

        # If Convex is unreachable we keep the job and retry next poll.
        if reply is None:
            return False

        self.watched.pop(task_id, None)
        return True

    def _poll(self):
        for task_id, watch in list(self.watched.items()):
            run_id = watch["run_id"]
            job = self.get_job(run_id)

            if job is None:
                self._finish(
                    task_id,
                    run_id,
                    state="failed",
                    message=(
                        "The backend no longer has this run (it may have "
                        "restarted). Run it again."
                    ),
                )
                continue

            status = job.get("status")

            if status == "awaiting_plan_approval":
                # Hands-off flow: approve the plan the Researcher made.
                # If this fails it is simply tried again on the next poll.
                self.approve_plan(
                    run_id,
                    job.get("implementation_plan")
                    or "Implement the task as described.",
                )

            elif status == "awaiting_clarification":
                # Nobody answers questions on the board, so waiting would
                # block the whole queue. Answer once on the user's behalf
                # and let the agent continue.
                if self.answer_clarification and not watch.get("auto_answered"):
                    try:
                        answered = self.answer_clarification(
                            run_id, AUTO_CLARIFICATION_ANSWER
                        )
                    except Exception as error:
                        print(f"[board] Auto-answer failed: {error}")
                        answered = {}

                    if answered.get("success"):
                        watch["auto_answered"] = True
                        continue

                try:
                    self.stop_job(run_id)
                except Exception:
                    pass

                self._finish(
                    task_id,
                    run_id,
                    state="failed",
                    message=_clarification_message(job.get("clarification")),
                )

            elif status == "awaiting_hunk_review":
                self._finish(task_id, run_id, state="awaiting_review")

            elif status == "completed":
                self._finish(
                    task_id,
                    run_id,
                    state="completed",
                    prUrl=job.get("pr_url"),
                    prNumber=job.get("pr_number"),
                    branch=job.get("branch_name") or job.get("branch"),
                )

            elif status == "failed":
                self._finish(
                    task_id,
                    run_id,
                    state="failed",
                    message=_friendly_error(str(job.get("error") or "")),
                )

            elif status == "cancelled":
                self._finish(task_id, run_id, state="cancelled")

    def _adopt(self):
        """
        Picks up runs Convex believes are running but this process is not
        watching, for example after the backend restarted.
        """
        rows = self._call("running")

        for row in rows or []:
            task_id = row["taskId"]
            run_id = row["runId"]

            if task_id in self.watched:
                continue

            if self.get_job(run_id) is None:
                self._call(
                    "report",
                    taskId=task_id,
                    runId=run_id,
                    state="failed",
                    message=(
                        "The backend no longer has this run (it may have "
                        "restarted). Run it again."
                    ),
                )
            else:
                self.watched[task_id] = {"run_id": run_id}


_started = False
_started_lock = threading.Lock()


def start_board_dispatcher(
    start_job, get_job, approve_plan, stop_job, answer_clarification=None
):
    """Call once when the API boots. Safe to call twice."""
    global _started

    if _settings() is None:
        print(
            "[board] Dispatcher is OFF: set CONVEX_SITE_URL and "
            "INTERNAL_API_KEY in the backend .env to run the board "
            "without a browser tab."
        )
        return

    with _started_lock:
        if _started:
            return

        _started = True

    dispatcher = BoardDispatcher(
        start_job, get_job, approve_plan, stop_job, answer_clarification
    )

    threading.Thread(
        target=dispatcher.run_forever, name="board-dispatcher", daemon=True
    ).start()