"""
Sends agent activity from the API to Convex, and asks Convex whether a new
run is allowed (credits and per-agent monthly budgets).

Needs two values in the backend .env:
    CONVEX_SITE_URL   e.g. https://your-deployment.convex.site
    INTERNAL_API_KEY  (already used for the GitHub endpoints)

If either is missing, nothing is sent and runs are never blocked.
"""

import os
import queue
import threading
import time

import requests

from app.core.usage_cost import estimate_cost_cents
from app.crew.agent_settings import STAGE_TO_AGENT

# Job statuses after which no agent is working any more.
IDLE_STATUSES = {
    "awaiting_plan_approval",
    "awaiting_clarification",
    "awaiting_hunk_review",
    "completed",
    "failed",
    "cancelled",
}

_queue: "queue.Queue[dict]" = queue.Queue()
_worker_lock = threading.Lock()
_worker_started = False


def _settings():
    base = os.getenv("CONVEX_SITE_URL", "").strip().rstrip("/")
    key = os.getenv("INTERNAL_API_KEY", "").strip()

    return (base, key) if base and key else None


def _post(path: str, payload: dict, timeout: int = 10):
    settings = _settings()

    if settings is None:
        return None

    base, key = settings

    return requests.post(
        f"{base}{path}",
        json=payload,
        headers={"X-Internal-API-Key": key},
        timeout=timeout,
    )


def _worker():
    # One worker keeps events in order (stage_started before stage_completed).
    while True:
        payload = _queue.get()

        for attempt in range(3):
            try:
                response = _post("/agent-events", payload)

                if response is None or response.ok:
                    break

                print(f"[usage] Convex rejected an event: HTTP {response.status_code} {response.text[:200]}")

                if 400 <= response.status_code < 500:
                    break  # retrying cannot fix a rejected event
            except Exception as error:
                print(f"[usage] Could not reach Convex: {error}")

            time.sleep(1 + attempt)

        _queue.task_done()


def _enqueue(payload: dict):
    global _worker_started

    if _settings() is None:
        return

    with _worker_lock:
        if not _worker_started:
            threading.Thread(target=_worker, daemon=True).start()
            _worker_started = True

    _queue.put(payload)


def _clean(payload: dict) -> dict:
    return {key: value for key, value in payload.items() if value is not None}


def track_job_event(job_id: str, workspace_id, event: dict, task: str | None = None, board_task_id: str | None = None):
    """Call for every event of a job. Never raises, never blocks."""
    try:
        if not workspace_id:
            return

        stage = event.get("stage")
        event_type = event.get("event_type")
        metadata = event.get("metadata") or {}

        if stage not in STAGE_TO_AGENT or metadata.get("skipped"):
            return

        now_ms = int(time.time() * 1000)

        if event_type == "stage_started":
            _enqueue(
                _clean(
                    {
                        "type": "stage_started",
                        "backendWorkspaceId": workspace_id,
                        "runId": job_id,
                        "stage": stage,
                        "occurredAt": now_ms,
                        "task": (task or "")[:200] or None,
                        "boardTaskId": board_task_id,
                    }
                )
            )

        elif event_type == "stage_completed":
            prompt = int(metadata.get("prompt_tokens") or 0)
            completion = int(metadata.get("completion_tokens") or 0)
            duration = float(metadata.get("duration_seconds") or 0)
            model = metadata.get("model")

            _enqueue(
                _clean(
                    {
                        "type": "stage_completed",
                        "backendWorkspaceId": workspace_id,
                        "runId": job_id,
                        "stage": stage,
                        "model": model,
                        "durationMs": int(duration * 1000),
                        "inputTokens": prompt or None,
                        "outputTokens": completion or None,
                        "costCents": estimate_cost_cents(
                            model, prompt, completion, duration
                        ),
                        "occurredAt": now_ms,
                        "boardTaskId": board_task_id,
                    }
                )
            )

        elif event_type == "model_failed":
            _enqueue(
                _clean(
                    {
                        "type": "model_failed",
                        "backendWorkspaceId": workspace_id,
                        "runId": job_id,
                        "stage": stage,
                        "model": metadata.get("model"),
                        "errorMessage": str(metadata.get("error") or "")[:300] or None,
                        "occurredAt": now_ms,
                        "boardTaskId": board_task_id,
                    }
                )
            )
        
    except Exception as error:
        print(f"[usage] track_job_event failed: {error}")

def track_job_status(job_id: str, workspace_id, status, board_task_id: str | None = None):
    """Call whenever a job's status changes."""
    try:
        if workspace_id and status in IDLE_STATUSES:
            _enqueue(
                _clean(
                    {
                        "type": "run_finished",
                        "backendWorkspaceId": workspace_id,
                        "runId": job_id,
                        "boardTaskId": board_task_id,
                        "occurredAt": int(time.time() * 1000),
                    }
                )
            )
    except Exception as error:
        print(f"[usage] track_job_status failed: {error}")

def track_run_milestone(job_id: str, workspace_id, kind: str, **fields):
    """
    kind: "run_started" | "pull_request_opened" | "run_failed".
    Never raises, never blocks. Goes through the same ordered queue.
    """
    try:
        if not workspace_id:
            return

        _enqueue(
            _clean(
                {
                    "type": kind,
                    "backendWorkspaceId": workspace_id,
                    "runId": job_id,
                    "occurredAt": int(time.time() * 1000),
                    **fields,
                }
            )
        )
    except Exception as error:
        print(f"[usage] track_run_milestone failed: {error}")

def post_conflict_event(payload: dict):
    # Sends conflict solving progress to Convex so the dashboard updates live.
    for attempt in range(3):
        try:
            response = _post("/conflict-events", _clean(payload))

            if response is None or response.ok:
                return

            print(f"[conflicts] Convex rejected an update: HTTP {response.status_code} {response.text[:200]}")

            if 400 <= response.status_code < 500:
                return
        except Exception as error:
            print(f"[conflicts] Could not reach Convex: {error}")

        time.sleep(1 + attempt)

def check_run_allowed(workspace_id: str):
    """
    Returns (allowed, reason). If Convex cannot be reached or is not
    configured, runs are allowed: a network problem must never lock users out.
    """
    try:
        response = _post("/agent-check", {"backendWorkspaceId": workspace_id})

        if response is None:
            return True, None

        if not response.ok:
            print(f"[usage] Budget check failed: HTTP {response.status_code}")
            return True, None

        data = response.json()

        if data.get("allowed") is False:
            return False, data.get("reason") or "This workspace has reached its spending limit."

        return True, None
    except Exception as error:
        print(f"[usage] Budget check unavailable: {error}")
        return True, None