# import os
# import uuid
# import traceback
# import re
# import threading
# from datetime import datetime, timezone
# from typing import Any, Literal
# import time
# from app.core.diff_review import parse_diff
# from app.core.repository import RepositoryManager

# from fastapi import (
#     BackgroundTasks,
#     FastAPI,
#     HTTPException,
#     WebSocket,
#     WebSocketDisconnect
# )
# from fastapi.middleware.cors import CORSMiddleware
# from pydantic import BaseModel, HttpUrl

# from app.config import WORKSPACE_DIR
# from app.runner import run_autonomous_task
# from app.events import ExecutionEventEmitter

# from app.core.workspace import WorkspaceManager
# from app.core.workspace_watcher import WorkspaceFileEventManager
# from pathlib import Path

# from app.core.terminal_session import (
#     TerminalSessionManager,
# )
# import asyncio

# from app.core.sandbox import (
#     SandboxManager,
# )

# # from app.events import ExecutionEventEmitter
# from app.events import ExecutionEventEmitter, JobCancelled

# from app.integrations.github import (
#     GitHubClient,
#     build_task_from_issue,
#     get_github_token,
#     parse_repository_url,
#     get_repository_installation_id
# )

# import hmac

# from fastapi import Header, Depends

# from app.config import (
#     WORKSPACE_DIR,
#     INTERNAL_API_KEY,
#     GEMINI_MODELS,
# )
# from app.core.snapshot import safe_snapshot, restore_snapshot
# from app.core.run_configs import detect_run_configs

# from app.integrations.github import (
#     verify_github_installation,
#     list_installation_repositories,
# )

# from pydantic import Field

# from app.crew.agent_settings import (
#     AGENT_DEFAULTS,
#     AGENT_KEYS,
#     MAX_TURNS,
#     MIN_TURNS,
#     write_agent_config,
# )

# from app.integrations.convex_usage import (
#     check_run_allowed,
#     track_job_event,
#     track_job_status,
#     track_run_milestone
# )

# from app.crew.conflict_resolver import start_resolution

# app = FastAPI(
#     title="Autonomous Software Engineer API",
#     version="1.0.0",
# )

# # ---------------------------------------------------------
# # CORS
# # ---------------------------------------------------------

# frontend_url = os.getenv(
#     "FRONTEND_URL",
#     "http://localhost:3000"
# )

# allowed_origins = [
#     origin.strip()
#     for origin in frontend_url.split(",")
#     if origin.strip()
# ]

# app.add_middleware(
#     CORSMiddleware,
#     allow_origins=allowed_origins,
#     allow_credentials=True,
#     allow_methods=["*"],
#     allow_headers=["*"],
# )

# def verify_internal_request(
#     x_internal_api_key: str = Header(
#         default=""
#     ),
# ):
#     if not hmac.compare_digest(
#         x_internal_api_key,
#         INTERNAL_API_KEY,
#     ):
#         raise HTTPException(
#             status_code=401,
#             detail="Unauthorized internal request.",
#         )

# # ---------------------------------------------------------
# # In-memory job store
# # ---------------------------------------------------------

# jobs: dict[str, dict[str, Any]] = {}

# jobs_lock = threading.Lock()

# job_emitters: dict[str, ExecutionEventEmitter] = {}

# plan_approval_events: dict[str, threading.Event] = {}

# sandbox_manager = SandboxManager()

# terminal_manager = (
#     TerminalSessionManager(
#         sandbox_manager
#     )
# )
# workspace_manager = WorkspaceManager()
# workspace_file_events = WorkspaceFileEventManager()

# clarification_events: dict[str, threading.Event] = {}

# class AgentRunConfig(BaseModel):
#     instructions: str | None = Field(default=None, max_length=8000)
#     maxTurns: int | None = Field(default=None, ge=MIN_TURNS, le=MAX_TURNS)
#     skillPrompts: list[str] = Field(default_factory=list, max_length=20)
#     isActive: bool = True


# def build_agent_config_payload(agent_config):
#     """Turns the request's agent settings into the file the sandbox reads."""
#     if not agent_config:
#         return None

#     agents = {}

#     for key, config in agent_config.items():
#         if key not in AGENT_KEYS:
#             continue

#         agents[key] = {
#             "instructions": config.instructions,
#             "maxTurns": config.maxTurns,
#             "skillPrompts": [
#                 prompt.strip()[:500]
#                 for prompt in config.skillPrompts
#                 if prompt.strip()
#             ],
#             "isActive": config.isActive,
#         }

#     return {"agents": agents} if agents else None


# def build_run_config(agent_config, model):
#     payload = build_agent_config_payload(agent_config)

#     if model in GEMINI_MODELS:
#         return {**(payload or {}), "preferredModel": model}

#     return payload


# @app.get("/api/models")
# def list_models():
#     return {"success": True, "models": GEMINI_MODELS}


# @app.get("/api/agents/defaults")
# def get_agent_defaults(
#     _: None = Depends(verify_internal_request),
# ):
#     return {
#         "success": True,
#         "agents": {
#             key: {
#                 "instructions": AGENT_DEFAULTS[key]["instructions"],
#                 "maxTurns": AGENT_DEFAULTS[key]["max_turns"],
#                 "maxExecutionSeconds": AGENT_DEFAULTS[key]["max_execution_seconds"],
#             }
#             for key in AGENT_KEYS
#         },
#     }

# # ---------------------------------------------------------
# # Request models
# # ---------------------------------------------------------

# class RunRequest(BaseModel):
#     repositoryUrl: HttpUrl
#     task: str = ""
#     githubIssueUrl: HttpUrl | None = None

# class WorkspaceRunRequest(BaseModel):
#     task: str
#     agentConfig: dict[str, AgentRunConfig] | None = None

#     # research = everything, development = Developer onward,
#     # testing = Tester onward, review = Reviewer only.
#     startStage: Literal[
#         "research", "development", "testing", "review"
#     ] = "research"

#     # True = stop whatever is running in this workspace, then start this.
#     replaceActive: bool = False
#     boardTaskId: str | None = None
#     model: str | None = None

# class PlanApprovalRequest(BaseModel):
#     plan: str

# class WorkspaceRequest(BaseModel):
#     repositoryUrl: HttpUrl
#     installationId: str

# class ClarificationRequest(BaseModel):
#     answer: str

# class HunkReviewRequest(BaseModel):
#     accepted_hunks: list[str]

# class PullRequestActionRequest(BaseModel):
#     repositoryUrl: str
#     installationId: str | None = None
#     number: int
#     mergeMethod: str = "squash"

# class PullRequestListRequest(BaseModel):
#     repositoryUrl: str
#     installationId: str | None = None
#     limit: int = 30

# class ConflictResolveRequest(PullRequestActionRequest):
#     pullRequestId: str
#     backendWorkspaceId: str = ""

# # ---------------------------------------------------------
# # Helpers
# # ---------------------------------------------------------

# def parse_github_repo_path(url: str) -> tuple[str, str]:
#     """Extract owner and repository from a GitHub URL."""
#     match = re.fullmatch(
#         r"https?://github\.com/([^/]+)/([^/]+)/?",
#         url.strip().rstrip("/"),
#         flags=re.IGNORECASE,
#     )

#     if not match:
#         raise ValueError("A valid GitHub repository URL is required.")

#     owner, repo = match.groups()
#     repo = repo.removesuffix(".git")

#     if not owner or not repo:
#         raise ValueError("Invalid GitHub repository URL.")

#     return owner.lower(), repo.lower()


# def parse_github_issue_path(url: str) -> tuple[str, str, int]:
#     """Extract owner, repository and issue number."""
#     match = re.fullmatch(
#         r"https?://github\.com/([^/]+)/([^/]+)/issues/([1-9]\d*)/?",
#         url.strip().rstrip("/"),
#         flags=re.IGNORECASE,
#     )

#     if not match:
#         raise ValueError(
#             "Provide a valid GitHub issue URL, such as "
#             "https://github.com/owner/repo/issues/123."
#         )

#     owner, repo, issue_number = match.groups()

#     return owner.lower(), repo.removesuffix(".git").lower(), int(issue_number)

# def _build_result_summary(job: dict, task: str, files_changed) -> str:
#     """Short text shown on the finished board card."""
#     title = (job.get("pr_title") or task or "Changes").strip()
#     lines = [title]

#     stats = []

#     if files_changed:
#         stats.append(
#             f"{files_changed} file{'s' if files_changed != 1 else ''} changed"
#         )

#     additions = job.get("pr_additions")
#     deletions = job.get("pr_deletions")

#     if additions is not None or deletions is not None:
#         stats.append(f"+{additions or 0} / -{deletions or 0} lines")

#     if stats:
#         lines.append(" · ".join(stats))

#     # A pull request is only opened after final verification passed.
#     lines.append("Final verification passed and the pull request was opened.")

#     return "\n".join(lines)[:1000]

# def update_job(job_id: str, **values):
#     with jobs_lock:
#         job = jobs.get(job_id)

#         if job is None:
#             return

#         # Once a job is cancelled it stays cancelled
#         # (a dying thread must not overwrite it).
#         if (
#             job.get("status") == "cancelled"
#             and values.get("status") != "cancelled"
#         ):
#             return

#         job.update(values)

#         if "status" in values:
#             # jobs_lock is already held here. Taking it again would
#             # block forever, so read the job directly.
#             tracked = job
#             workspace_id = tracked.get("workspace_id")
#             task = (tracked.get("task") or "").strip()
#             branch = tracked.get("branch_name") or tracked.get("branch")
#             pr_url = tracked.get("pr_url")
#             pr_number = tracked.get("pr_number")
#             changed = tracked.get("changed_files") or []
#             error_text = str(tracked.get("error") or "")
#             board_task_id = tracked.get("board_task_id")

#             status = values["status"]

#             # Milestones first, then the status: the queue keeps this order,
#             # so a failure is recorded before the agent is marked idle.
#             if status == "running":
#                 track_run_milestone(
#                     job_id, workspace_id, "run_started", task=task[:200], boardTaskId=board_task_id,
#                 )
#             elif status == "completed" and pr_url:
#                 files_changed = (
#                     tracked.get("pr_files_changed") or len(changed)
#                 )

#                 track_run_milestone(
#                     job_id,
#                     workspace_id,
#                     "pull_request_opened",
#                     branch=branch,
#                     baseBranch=tracked.get("base_branch"),
#                     pullRequestNumber=pr_number,
#                     pullRequestUrl=pr_url,
#                     pullRequestTitle=(
#                         tracked.get("pr_title") or task[:80]
#                     ),
#                     filesChanged=files_changed,
#                     additions=tracked.get("pr_additions"),
#                     deletions=tracked.get("pr_deletions"),
#                     resultSummary=_build_result_summary(tracked, task, files_changed),
#                     boardTaskId=board_task_id,
#                 )
#             elif status == "failed":
#                 track_run_milestone(
#                     job_id,
#                     workspace_id,
#                     "run_failed",
#                     branch=branch,
#                     errorMessage=error_text[:300],
#                     boardTaskId=board_task_id,
#                 )

#             track_job_status(job_id, workspace_id, status, board_task_id)

# # ---------------------------------------------------------
# # One run per workspace
# # ---------------------------------------------------------
# # The agents of a workspace share one git working tree, so only one
# # job may use it at a time.

# WORKING_JOB_STATUSES = (
#     "queued",
#     "running",
#     "awaiting_plan_approval",
#     "awaiting_clarification",
# )

# # Agents are finished, but a person still has to approve the changes.
# REVIEW_JOB_STATUSES = ("awaiting_hunk_review",)

# # The agent that must be switched on for each entry stage.
# START_STAGE_AGENT = {
#     "research": ("developer", "Developer"),
#     "development": ("developer", "Developer"),
#     "testing": ("tester", "Tester"),
#     "review": ("reviewer", "Reviewer"),
# }


# def _active_job_unlocked(workspace_id: str):
#     """Newest unfinished job of a workspace. Caller holds jobs_lock."""
#     unfinished = [
#         job
#         for job in jobs.values()
#         if job.get("workspace_id") == workspace_id
#         and (
#             job.get("status") in WORKING_JOB_STATUSES + REVIEW_JOB_STATUSES
#             # Stopped, but its thread has not let go of the workspace yet.
#             or (
#                 job.get("status") == "cancelled"
#                 and job["job_id"] in job_emitters
#             )
#         )
#     ]

#     if not unfinished:
#         return None

#     newest = max(unfinished, key=lambda job: job.get("created_at") or "")

#     return {
#         "job_id": newest["job_id"],
#         "status": newest["status"],
#         "task": (newest.get("task") or "")[:120],
#     }


# def find_active_job(workspace_id: str):
#     with jobs_lock:
#         return _active_job_unlocked(workspace_id)


# def workspace_busy_response(active: dict) -> dict:
#     if active["status"] == "cancelled":
#         return {
#             "success": False,
#             "code": "still_stopping",
#             "error": (
#                 "The previous run is still stopping. "
#                 "Try again in a few seconds."
#             ),
#             "active_job_id": active["job_id"],
#             "active_status": "cancelled",
#             "active_task": active["task"],
#         }
    
#     waiting_for_person = active["status"] in REVIEW_JOB_STATUSES

#     return {
#         "success": False,
#         "code": "awaiting_review" if waiting_for_person else "workspace_busy",
#         "error": (
#             "The previous task's changes are still waiting for your "
#             "review. Approve or reject them before starting another task."
#             if waiting_for_person
#             else "An agent is already working on another task in this "
#             "workspace. Wait for it to finish or stop it first."
#         ),
#         "active_job_id": active["job_id"],
#         "active_status": active["status"],
#         "active_task": active["task"],
#     }


# def wait_until_job_stopped(job_id: str, timeout: float = 20.0) -> bool:
#     """After stop_job, wait until the job's thread has really let go."""
#     deadline = time.monotonic() + timeout

#     while time.monotonic() < deadline:
#         with jobs_lock:
#             if job_id not in job_emitters:
#                 return True

#         time.sleep(0.25)

#     return False

# @app.get(
#     "/api/internal/github/installations/{installation_id}"
# )
# def get_github_installation(
#     installation_id: str,
#     _: None = Depends(verify_internal_request),
# ):
#     try:
#         return {
#             "success": True,
#             "installation": verify_github_installation(
#                 installation_id
#             ),
#         }

#     except Exception:
#         import traceback
#         traceback.print_exc()
#         raise HTTPException(
#             status_code=400,
#             detail="Could not verify GitHub installation.",
#         )

# @app.get(
#     "/api/internal/github/installations/"
#     "{installation_id}/repositories"
# )
# def get_github_installation_repositories(
#     installation_id: str,
#     _: None = Depends(verify_internal_request),
# ):
#     try:
#         repositories = list_installation_repositories(
#             installation_id
#         )

#         return {
#             "success": True,
#             "repositories": repositories,
#         }

#     except Exception:
#         import traceback
#         traceback.print_exc()
#         raise HTTPException(
#             status_code=400,
#             detail="Could not fetch GitHub repositories.",
#         )

# @app.post("/api/run/{job_id}/clarification")
# def answer_clarification(
#     job_id: str,
#     request: ClarificationRequest,
# ):
#     answer = request.answer.strip()

#     if not answer:
#         return {
#             "success": False,
#             "error": "Clarification answer cannot be empty.",
#         }

#     with jobs_lock:
#         job = jobs.get(job_id)

#         if job is None:
#             return {
#                 "success": False,
#                 "error": "Job not found.",
#             }

#         if job.get("status") != "awaiting_clarification":
#             return {
#                 "success": False,
#                 "error": (
#                     "This job is not waiting for clarification."
#                 ),
#             }

#         event = clarification_events.get(job_id)

#         if event is None:
#             return {
#                 "success": False,
#                 "error": "Clarification state is unavailable.",
#             }

#         job["clarification_answer"] = answer
#         job["status"] = "running"

#     event.set()

#     return {
#         "success": True,
#         "job_id": job_id,
#         "status": "clarification_answered",
#         "answer": answer,
#     }

# def record_event(
#     job_id: str,
#     event: dict[str, Any],
# ):
#     with jobs_lock:
#         tracked_job = jobs.get(job_id)
#         tracked_workspace_id = (
#             tracked_job.get("workspace_id") if tracked_job else None
#         )
#         tracked_task = tracked_job.get("task") if tracked_job else None
#         tracked_board_task_id = (
#             tracked_job.get("board_task_id") if tracked_job else None
#         )

#     track_job_event(job_id, tracked_workspace_id, event, task=tracked_task, board_task_id=tracked_board_task_id)

#     with jobs_lock:

#         job = jobs.get(job_id)

#         if job is None:
#             return

#         # Store every event so polling can retrieve it.
#         # Command events are also summarized in job["commands"] below.
#         job.setdefault("events", []).append(event)

#         if event.get("event_type") in {
#             "command_succeeded",
#             "command_failed",
#         }:
#             metadata = event.get(
#                 "metadata",
#                 {}
#             )

#             command_record = {
#                 "command": metadata.get(
#                     "command"
#                 ),
#                 "exit_code": metadata.get(
#                     "exit_code"
#                 ),
#                 "status": (
#                     "passed"
#                     if event.get("event_type")
#                     == "command_succeeded"
#                     else "failed"
#                 ),
#                 "stage": event.get(
#                     "stage"
#                 ),
#                 "timestamp": event.get(
#                     "timestamp"
#                 ),
#             }

#             job.setdefault(
#                 "commands",
#                 []
#             ).append(
#                 command_record
#             )

# def resolve_workspace(
#     workspace_id: str,
# ) -> str:

#     workspace_root = os.path.abspath(
#         WORKSPACE_DIR
#     )

#     workspace = os.path.abspath(
#         os.path.join(
#             workspace_root,
#             workspace_id,
#         )
#     )

#     try:

#         if (
#             os.path.commonpath(
#                 [
#                     workspace,
#                     workspace_root,
#                 ]
#             )
#             != workspace_root
#         ):

#             raise ValueError(
#                 "Invalid workspace."
#             )

#     except ValueError:

#         raise ValueError(
#             "Invalid workspace."
#         )

#     return workspace

# def execute_sandbox_job(
#     job_id: str,
#     workspace_id: str,
#     task: str,
# ):

#     workspace = resolve_workspace(
#         workspace_id
#     )

#     try:

#         sandbox_manager.ensure(
#             workspace_id,
#             workspace,
#         )

#         update_job(
#             job_id,
#             status="running",
#             started_at=datetime.now(
#                 timezone.utc
#             ).isoformat(),
#         )

#         process = sandbox_manager.exec(
#             workspace_id,
#             [
#                 "python",
#                 "-m",
#                 "app.sandbox_worker",
#                 task,
#             ],
#             interactive=False,
#         )

#         process.wait(
#             timeout=3600
#         )

#         # Read events from .ase/events.jsonl
#         # Read result from .ase/result.json
#         # Update host job state

#     except Exception as error:

#         update_job(
#             job_id,
#             status="failed",
#             error=str(error),
#             finished_at=datetime.now(
#                 timezone.utc
#             ).isoformat(),
#         )

# def execute_job(
#     job_id: str,
#     repository_url: str,
#     task: str,
#     workspace_dir: str | None = None,
#     clone_repository: bool = True,
#     start_stage: str = "research",
# ):
#     emitter = ExecutionEventEmitter(
#         callback=lambda event: record_event(
#             job_id,
#             event,
#         )
#     )

#     with jobs_lock:
#         job_emitters[job_id] = emitter
#         cancelled_before_start = (
#             jobs.get(job_id, {}).get("status") == "cancelled"
#         )

#     if cancelled_before_start:
#         with jobs_lock:
#             job_emitters.pop(job_id, None)
#         return
    
#     emitter.emit(
#         stage="execution",
#         event_type="job_started",
#         message="Execution started",
#         metadata={
#             "repository_url": repository_url,
#         },
#     )
#     """
#     Runs the autonomous software engineer in the backend.

#     This is deliberately NOT executed by the frontend.
#     """

#     update_job(
#         job_id,
#         status="running",
#         started_at=datetime.now(timezone.utc).isoformat(),
#     )

#     # Every task gets its own workspace.
#     #
#     # Example:
#     #
#     # workspace/
#     #   4f9d.../
#     #   83ab.../
#     #
#     # This prevents two requests from deleting each other's
#     # repositories.
#     if workspace_dir is None:

#         workspace = os.path.join(
#             WORKSPACE_DIR,
#             job_id,
#         )

#     else:

#         workspace = workspace_dir

#     update_job(
#         job_id,
#         workspace=workspace,
#     )

#     try:

#         def wait_for_plan_approval(
#             generated_plan
#         ):

#             update_job(
#                 job_id,
#                 status="awaiting_plan_approval",
#                 implementation_plan=generated_plan,
#             )

#             approval_event = (
#                 plan_approval_events.get(job_id)
#             )

#             if approval_event is None:
#                 raise RuntimeError(
#                     "Plan approval state is unavailable."
#                 )

#             # Wait in small intervals so cancellation
#             # can be detected immediately.
#             while True:

#                 if approval_event.wait(
#                     timeout=1
#                 ):
#                     break

#                 emitter.raise_if_cancelled()

#             emitter.raise_if_cancelled()

#             with jobs_lock:

#                 job = jobs.get(job_id)

#                 if job is None:
#                     raise RuntimeError(
#                         "Job no longer exists."
#                     )

#                 approved_plan = job.get(
#                     "approved_plan"
#                 )

#             if not approved_plan:
#                 raise RuntimeError(
#                     "No approved implementation plan was provided."
#                 )

#             return approved_plan

        
#         def wait_for_clarification(clarification):
#             update_job(
#                 job_id,
#                 status="awaiting_clarification",
#                 clarification=clarification,
#             )

#             event = clarification_events.get(job_id)

#             if event is None:
#                 raise RuntimeError(
#                     "Clarification state is unavailable."
#                 )

#             while not event.wait(1):
#                 emitter.raise_if_cancelled()

#             emitter.raise_if_cancelled()

#             with jobs_lock:
#                 job = jobs.get(job_id)

#                 if job is None:
#                     raise RuntimeError(
#                         "Job no longer exists."
#                     )

#                 answer = job.get("clarification_answer")

#             if not answer:
#                 raise RuntimeError(
#                     "No clarification answer was provided."
#                 )

#             return answer

#         result = run_autonomous_task(
#             repository_url=repository_url,
#             user_request=task,
#             workspace_dir=workspace,
#             event_emitter=emitter,
#             clone_repository=clone_repository,
#             plan_approval_callback=(
#                 wait_for_plan_approval
#             ),
#             clarification_callback=(
#                 wait_for_clarification
#             ),
#             start_stage=start_stage,
#         )

#         if result.get("status") == "awaiting_hunk_review":
#             if not result.get("hunks"):
#                 had_patch = bool((result.get("review_patch") or "").strip())

#                 if had_patch:
#                     reason = (
#                         "The AI team changed only binary or empty files, "
#                         "which cannot be reviewed hunk by hunk."
#                     )
#                 else:
#                     reason = (
#                         "The AI team finished but did not change any files. "
#                         "Add more detail to the description (which files "
#                         "or pages to create) and run it again."
#                     )

#                 snippet = (
#                     str(result.get("developer_report") or "")
#                     .strip()
#                     .replace("\n", " ")[:160]
#                 )

#                 if snippet:
#                     reason = f"{reason} Developer said: {snippet}"

#                 emitter.emit(
#                     stage="review",
#                     event_type="no_reviewable_changes",
#                     message="The run produced no reviewable changes.",
#                     metadata={
#                         "had_patch": had_patch,
#                         "changed_file_count": len(
#                             result.get("changed_files", [])
#                         ),
#                     },
#                 )

#                 update_job(
#                     job_id,
#                     status="failed",
#                     error=reason,
#                     review_patch=result.get("review_patch", ""),
#                     changed_files=result.get("changed_files", []),
#                     finished_at=datetime.now(timezone.utc).isoformat(),
#                 )
#                 return

#             update_job(
#                 job_id,
#                 status="awaiting_hunk_review",
#                 workspace=workspace,
#                 hunks=result.get("hunks", []),
#                 review_patch=result.get("review_patch", ""),
#                 diff=result.get("diff", ""),
#                 changed_files=result.get("changed_files", []),

#                 # Keep the branch and verification information
#                 # available for the final PR evidence report.
#                 branch=result.get("branch") or result.get("branch_name"),
#                 branch_name=result.get("branch_name") or result.get("branch"),
#                 commands=result.get("commands", []),
#                 baseline_tests=result.get("baseline_test_report", ""),
#                 after_tests=result.get("test_report", ""),
#                 final_test_report=result.get("final_test_report", ""),
#                 review=result.get("review_report", ""),
#                 confidence=result.get("confidence"),
#                 evidence=result.get("evidence"),
#                 evidence_report=result.get("evidence_report"),

#                 message="Waiting for hunk approval.",
#             )

#             emitter.emit(
#                 stage="review",
#                 event_type="hunk_review_ready",
#                 message="Proposed changes are ready for your review.",
#                 metadata={
#                     "hunk_count": len(result.get("hunks", [])),
#                     "changed_file_count": len(result.get("changed_files", [])),
#                 },
#             )
#             return

#         emitter.emit(
#             stage="execution",
#             event_type="execution_completed",
#             message="Execution completed",
#             metadata={
#                 "model": result.get("model", "Unknown"),
#             },
#         )

#         # Persist a non-review result as well, if a pipeline path
#         # returns one without entering hunk review.
#         update_job(
#             job_id,
#             status=result.get("status", "completed"),
#             branch=result.get("branch") or result.get("branch_name"),
#             branch_name=result.get("branch_name") or result.get("branch"),
#             commands=result.get("commands", []),
#             baseline_tests=result.get("baseline_test_report", ""),
#             after_tests=result.get("test_report", ""),
#             final_test_report=result.get("final_test_report", ""),
#             review=result.get("review_report", ""),
#             confidence=result.get("confidence"),
#             evidence=result.get("evidence"),
#             evidence_report=result.get("evidence_report"),
#             finished_at=datetime.now(timezone.utc).isoformat(),
#         )

#     except Exception as error:

#         emitter.emit(
#             stage="execution",
#             event_type="execution_failed",
#             message="Execution failed",
#             metadata={
#                 "error": str(error),
#             },
#         )

#         update_job(
#             job_id,
#             status="failed",
#             error=str(error),
#             finished_at=datetime.now(timezone.utc).isoformat(),
#         )

#     except JobCancelled:

#         update_job(
#             job_id,
#             status="cancelled",
#             finished_at=datetime.now(timezone.utc).isoformat(),
#         )

#     finally:

#         with jobs_lock:
#             job_emitters.pop(job_id, None)

#         plan_approval_events.pop(
#             job_id,
#             None
#         )
#         clarification_events.pop(job_id, None)

# # ---------------------------------------------------------
# # Routes
# # ---------------------------------------------------------

# @app.get("/health")
# def health():
#     return {
#         "success": True,
#         "status": "healthy",
#     }

# def _github_for_pull_request(request: PullRequestActionRequest):
#     owner, repo = parse_repository_url(request.repositoryUrl)
#     token = get_github_token(
#         request.repositoryUrl,
#         request.installationId,
#     )
#     return GitHubClient(token=token), owner, repo


# def _pull_request_state(pr: dict) -> str:
#     if pr.get("merged"):
#         return "merged"
#     if pr.get("state") == "closed":
#         return "closed"
#     return "open"

# def _conflict_state(pr: dict) -> bool | None:
#     if pr.get("mergeable") is None:
#         return None

#     return pr["mergeable"] is False and pr.get("mergeable_state") == "dirty"

# def _iso_to_ms(value: str | None) -> int | None:
#     if not value:
#         return None

#     return int(datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp() * 1000)

# @app.post("/api/pull-requests/sync")
# def sync_pull_request(
#     request: PullRequestActionRequest,
#     _: None = Depends(verify_internal_request),
# ):
#     try:
#         client, owner, repo = _github_for_pull_request(request)
#         pr = client.get_pull_request(owner, repo, request.number)

#         for _attempt in range(3):
#             if pr.get("state") != "open" or pr.get("mergeable") is not None:
#                 break

#             time.sleep(1.5)
#             pr = client.get_pull_request(owner, repo, request.number)
#     except Exception as error:
#         raise HTTPException(status_code=400, detail=str(error))

#     return {
#         "state": _pull_request_state(pr),
#         "additions": pr.get("additions") or 0,
#         "deletions": pr.get("deletions") or 0,
#         "filesChanged": pr.get("changed_files") or 0,
#         "mergeable": pr.get("mergeable"),
#         "hasConflicts": _conflict_state(pr),
#     }


# @app.post("/api/pull-requests/merge")
# def merge_pull_request(
#     request: PullRequestActionRequest,
#     _: None = Depends(verify_internal_request),
# ):
#     if request.mergeMethod not in {"squash", "merge", "rebase"}:
#         raise HTTPException(
#             status_code=400,
#             detail="Invalid merge method.",
#         )

#     try:
#         client, owner, repo = _github_for_pull_request(request)
#     except Exception as error:
#         raise HTTPException(status_code=400, detail=str(error))

#     try:
#         result = client.merge_pull_request(
#             owner,
#             repo,
#             request.number,
#             request.mergeMethod,
#         )
#     except Exception as error:
#         raise HTTPException(status_code=409, detail=str(error))

#     return {"merged": True, "sha": result.get("sha")}

# @app.post("/api/pull-requests/list")
# def list_repository_pull_requests(
#     request: PullRequestListRequest,
#     _: None = Depends(verify_internal_request),
# ):
#     try:
#         owner, repo = parse_repository_url(request.repositoryUrl)
#         token = get_github_token(request.repositoryUrl, request.installationId)
#         client = GitHubClient(token=token)
#         rows = client.list_pull_requests(owner, repo, "all", min(max(request.limit, 1), 50))
#     except Exception as error:
#         raise HTTPException(status_code=400, detail=str(error))

#     items = []

#     for row in rows:
#         detail = row

#         try:
#             detail = client.get_pull_request(owner, repo, row["number"])
#         except Exception:
#             pass

#         item = {
#             "number": row["number"],
#             "title": row.get("title") or f"Pull request #{row['number']}",
#             "url": row["html_url"],
#             "baseBranch": (row.get("base") or {}).get("ref") or "main",
#             "status": _pull_request_state(detail),
#             "filesChanged": detail.get("changed_files") or 0,
#             "additions": detail.get("additions") or 0,
#             "deletions": detail.get("deletions") or 0,
#             "checksPassed": detail.get("mergeable_state") != "unstable",
#             "createdAt": _iso_to_ms(row.get("created_at")) or 0,
#         }

#         branch = (row.get("head") or {}).get("ref")
#         merged_at = _iso_to_ms(detail.get("merged_at"))
#         closed_at = _iso_to_ms(detail.get("closed_at"))

#         conflicts = _conflict_state(detail)

#         if conflicts is not None:
#             item["hasConflicts"] = conflicts

#         if branch:
#             item["branch"] = branch

#         if merged_at:
#             item["mergedAt"] = merged_at

#         if closed_at:
#             item["closedAt"] = closed_at

#         items.append(item)

#     return {"items": items}

# @app.post("/api/pull-requests/files")
# def list_pull_request_changed_files(
#     request: PullRequestActionRequest,
#     _: None = Depends(verify_internal_request),
# ):
#     try:
#         client, owner, repo = _github_for_pull_request(request)
#         rows = client.list_pull_request_files(owner, repo, request.number)
#     except Exception as error:
#         raise HTTPException(status_code=400, detail=str(error))

#     files = []

#     for row in rows:
#         files.append({
#             "path": row.get("filename") or "",
#             "status": row.get("status") or "modified",
#             "additions": row.get("additions") or 0,
#             "deletions": row.get("deletions") or 0,
#             "patch": (row.get("patch") or "")[:20000],
#         })

#     return {"files": files}

# @app.post("/api/pull-requests/resolve")
# def resolve_pull_request_conflicts(
#     request: ConflictResolveRequest,
#     _: None = Depends(verify_internal_request),
# ):
#     if not os.getenv("CONVEX_SITE_URL", "").strip():
#         raise HTTPException(status_code=503, detail="Set CONVEX_SITE_URL on the backend to solve conflicts.")

#     if request.backendWorkspaceId:
#         allowed, reason = check_run_allowed(request.backendWorkspaceId)

#         if not allowed:
#             raise HTTPException(status_code=402, detail=reason)

#     started = start_resolution(request.pullRequestId, request.repositoryUrl, request.installationId, request.number)
#     return {"started": started}

# # ---------------------------------------------------------
# # Workspace routes
# # ---------------------------------------------------------

# @app.post("/api/workspaces")
# def create_workspace(
#     request: WorkspaceRequest,
#     _: None = Depends(verify_internal_request),
# ):

#     print(
#         "[WORKSPACE API] Request received."
#     )

#     workspace_id = str(
#         uuid.uuid4()
#     )

#     repository_url = str(
#         request.repositoryUrl
#     )

#     print(
#         f"[WORKSPACE API] Creating workspace: "
#         f"{workspace_id}"
#     )

#     workspace_manager.register_workspace(
#         workspace_id=workspace_id,
#         repository_url=repository_url,
#     )

#     def clone_repository():

#         try:

#             print(
#                 f"[WORKSPACE] Background clone started: "
#                 f"{workspace_id}"
#             )

#             workspace_manager.clone_workspace(
#                 workspace_id=workspace_id,
#                 repository_url=repository_url,
#                 installation_id=request.installationId,
#             )

#             workspace_manager.update_status(
#                 workspace_id,
#                 "sandbox_creating",
#                 "Starting Docker sandbox...",
#             )

#             sandbox_manager.create(
#                 workspace_id=workspace_id,
#                 workspace_path=workspace_manager
#                     .get_workspace_path(
#                         workspace_id
#                     ).as_posix(),
#             )

#             workspace_manager.update_status(
#                 workspace_id,
#                 "ready",
#                 "Workspace and Docker sandbox ready.",
#             )

#             print(
#                 f"[WORKSPACE] Background clone completed: "
#                 f"{workspace_id}"
#             )

#         except Exception as error:

#             workspace_manager.update_status(
#                 workspace_id,
#                 "failed",
#                 "Workspace preparation failed.",
#                 str(error),
#             )

#             print(
#                 f"[WORKSPACE] Clone failed: "
#                 f"{workspace_id}: {error}"
#             )

#     thread = threading.Thread(
#         target=clone_repository,
#         daemon=True,
#     )

#     thread.start()

#     print(
#         f"[WORKSPACE API] Returning immediately: "
#         f"{workspace_id}"
#     )

#     return {
#         "success": True,

#         "workspace_id":
#             workspace_id,

#         "status":
#             "cloning",

#         "message":
#             "Workspace is being prepared.",
#     }

# @app.get("/api/workspaces/{workspace_id}/status")
# def get_workspace_status(
#     workspace_id: str,
#     _: None = Depends(verify_internal_request),
# ):

#     try:

#         status = (
#             workspace_manager
#             .get_status(
#                 workspace_id
#             )
#         )

#         return {
#             "success": True,
#             **status,
#         }

#     except FileNotFoundError:

#         raise HTTPException(
#             status_code=404,
#             detail="Workspace not found.",
#         )

#     except Exception as error:

#         raise HTTPException(
#             status_code=400,
#             detail=str(error),
#         )

# @app.get(
#     "/api/workspaces/{workspace_id}/preview"
# )
# def get_workspace_preview(
#     workspace_id: str,
# ):

#     try:

#         resolve_workspace(
#             workspace_id
#         )

#         mapped = sandbox_manager.get_ports(workspace_id)
#         listening = sandbox_manager.get_listening(workspace_id)

#         return {
#             "success": True,
#             "ports": {port: host for port, host in mapped.items() if listening.get(port) == "public"},
#             "listening": [{"port": port, "published": port in mapped, "loopback": scope == "loopback"} for port, scope in sorted(listening.items())],
#         }

#     except Exception as error:

#         raise HTTPException(
#             status_code=400,
#             detail=str(error),
#         )

# @app.get("/api/workspaces/{workspace_id}/run-configs")
# def get_workspace_run_configs(workspace_id: str):

#     try:
#         workspace = resolve_workspace(workspace_id)

#         return {"success": True, **detect_run_configs(workspace)}

#     except Exception as error:
#         raise HTTPException(status_code=400, detail=str(error))

# @app.get("/api/workspaces/{workspace_id}/tree")
# def get_workspace_tree(
#     workspace_id: str,
#     path: str = "",
# ):

#     try:

#         workspace_status = (
#             workspace_manager
#             .get_status(
#                 workspace_id
#             )
#         )

#         if workspace_status["status"] != "ready":

#             if workspace_status["status"] == "failed":

#                 raise HTTPException(
#                     status_code=500,
#                     detail=(
#                         workspace_status.get("error") or
#                         "Workspace preparation failed."
#                     ),
#                 )

#             raise HTTPException(
#                 status_code=409,
#                 detail=(
#                     workspace_status.get("message") or
#                     "Workspace is still being prepared."
#                 ),
#             )

#         tree = (
#             workspace_manager
#             .get_tree(
#                 workspace_id,
#                 path,
#             )
#         )

#         return {
#             "success": True,
#             "tree": tree,
#         }

#     except HTTPException:
#         raise

#     except Exception as error:

#         raise HTTPException(
#             status_code=400,
#             detail=str(error),
#         )

# @app.get("/api/workspaces/{workspace_id}/file")
# def get_workspace_file(
#     workspace_id: str,
#     path: str,
# ):

#     try:

#         if not workspace_manager.exists(
#             workspace_id
#         ):
#             raise HTTPException(
#                 status_code=404,
#                 detail="Workspace not found.",
#             )

#         content = (
#             workspace_manager
#             .read_file(
#                 workspace_id,
#                 path,
#             )
#         )

#         return {
#             "success": True,
#             "path": path,
#             "content": content,
#         }

#     except HTTPException:
#         raise

#     except Exception as error:

#         raise HTTPException(
#             status_code=400,
#             detail=str(error),
#         )


# class WriteFileRequest(BaseModel):
#     path: str
#     content: str


# @app.put("/api/workspaces/{workspace_id}/file")
# def save_workspace_file(
#     workspace_id: str,
#     request: WriteFileRequest,
# ):

#     try:

#         if not workspace_manager.exists(
#             workspace_id
#         ):
#             raise HTTPException(
#                 status_code=404,
#                 detail="Workspace not found.",
#             )

#         result = (
#             workspace_manager
#             .write_file(
#                 workspace_id,
#                 request.path,
#                 request.content,
#             )
#         )

#         return {
#             "success": True,
#             **result,
#         }

#     except HTTPException:
#         raise

#     except Exception as error:

#         raise HTTPException(
#             status_code=400,
#             detail=str(error),
#         )

# # ---------------------------------------------------------
# # IDE file operations (create / rename / delete / search / git)
# # ---------------------------------------------------------

# class CreateEntryRequest(BaseModel):
#     path: str
#     type: str = "file"
#     content: str = ""


# class RenameEntryRequest(BaseModel):
#     path: str
#     newPath: str


# def _raise_workspace_error(error: Exception):

#     if isinstance(error, HTTPException):
#         raise error

#     if isinstance(error, FileNotFoundError):
#         raise HTTPException(
#             status_code=404,
#             detail=str(error),
#         )

#     if isinstance(error, FileExistsError):
#         raise HTTPException(
#             status_code=409,
#             detail=str(error),
#         )

#     raise HTTPException(
#         status_code=400,
#         detail=str(error),
#     )


# def _require_workspace(workspace_id: str):

#     if not workspace_manager.exists(
#         workspace_id
#     ):
#         raise HTTPException(
#             status_code=404,
#             detail="Workspace not found.",
#         )


# @app.post("/api/workspaces/{workspace_id}/entries")
# def create_workspace_entry(
#     workspace_id: str,
#     request: CreateEntryRequest,
# ):

#     try:

#         _require_workspace(workspace_id)

#         result = workspace_manager.create_entry(
#             workspace_id,
#             request.path,
#             request.type,
#             request.content,
#         )

#         return {"success": True, **result}

#     except Exception as error:
#         _raise_workspace_error(error)


# @app.post("/api/workspaces/{workspace_id}/entries/rename")
# def rename_workspace_entry(
#     workspace_id: str,
#     request: RenameEntryRequest,
# ):

#     try:

#         _require_workspace(workspace_id)

#         result = workspace_manager.rename_entry(
#             workspace_id,
#             request.path,
#             request.newPath,
#         )

#         return {"success": True, **result}

#     except Exception as error:
#         _raise_workspace_error(error)


# @app.delete("/api/workspaces/{workspace_id}/entries")
# def delete_workspace_entry(
#     workspace_id: str,
#     path: str,
# ):

#     try:

#         _require_workspace(workspace_id)

#         result = workspace_manager.delete_entry(
#             workspace_id,
#             path,
#         )

#         return {"success": True, **result}

#     except Exception as error:
#         _raise_workspace_error(error)


# @app.get("/api/workspaces/{workspace_id}/search")
# def search_workspace(
#     workspace_id: str,
#     q: str,
#     caseSensitive: bool = False,
#     regex: bool = False,
# ):

#     try:

#         _require_workspace(workspace_id)

#         result = workspace_manager.search(
#             workspace_id,
#             q,
#             case_sensitive=caseSensitive,
#             use_regex=regex,
#         )

#         return {"success": True, **result}

#     except Exception as error:
#         _raise_workspace_error(error)


# @app.get("/api/workspaces/{workspace_id}/git/status")
# def get_workspace_git_status(
#     workspace_id: str,
# ):

#     try:

#         _require_workspace(workspace_id)

#         result = workspace_manager.git_status(
#             workspace_id
#         )

#         return {"success": True, **result}

#     except Exception as error:
#         _raise_workspace_error(error)

# @app.post("/api/run")
# def create_job(
#     request: RunRequest,
#     background_tasks: BackgroundTasks,
# ):
#     repository_url = str(request.repositoryUrl).strip()
#     issue_url = (
#         str(request.githubIssueUrl).strip()
#         if request.githubIssueUrl
#         else ""
#     )
#     user_task = request.task.strip()

#     if not repository_url:
#         raise HTTPException(
#             status_code=400,
#             detail="Repository URL is required.",
#         )

#     if not user_task and not issue_url:
#         raise HTTPException(
#             status_code=400,
#             detail="Provide a task or a GitHub issue URL.",
#         )

#     # Resolve the issue into task context before creating the job.
#     task = user_task

#     if issue_url:
#         try:
#             repository_owner, repository_name = (
#                 parse_github_repo_path(repository_url)
#             )

#             issue_owner, issue_name, issue_number = (
#                 parse_github_issue_path(issue_url)
#             )

#             if (
#                 repository_owner != issue_owner
#                 or repository_name != issue_name
#             ):
#                 raise HTTPException(
#                     status_code=400,
#                     detail=(
#                         "The GitHub issue must belong to the "
#                         "repository provided in repositoryUrl."
#                     ),
#                 )

#             github_client = GitHubClient()

#             issue = github_client.get_issue_from_url(issue_url)

#             if not isinstance(issue, dict):
#                 raise ValueError(
#                     "GitHub returned an invalid issue response."
#                 )

#             # Ensure the retrieved issue matches the requested issue.
#             # These fields should be available from the GitHub API.
#             actual_number = issue.get("number")
#             actual_url = issue.get("html_url", "")

#             if actual_number is not None and int(actual_number) != issue_number:
#                 raise ValueError(
#                     "The retrieved issue number does not match the URL."
#                 )

#             if actual_url:
#                 actual_owner, actual_repo, actual_issue_number = (
#                     parse_github_issue_path(actual_url)
#                 )

#                 if (
#                     actual_owner != repository_owner
#                     or actual_repo != repository_name
#                     or actual_issue_number != issue_number
#                 ):
#                     raise ValueError(
#                         "The retrieved issue does not match the requested repository."
#                     )

#             issue_task = build_task_from_issue(issue).strip()

#             if not issue_task:
#                 raise ValueError(
#                     "The GitHub issue did not contain usable task details."
#                 )

#             task = (
#                 f"{issue_task}\n\n"
#                 f"Additional user instructions:\n{user_task}"
#                 if user_task
#                 else issue_task
#             )

#         except HTTPException:
#             raise

#         except ValueError as error:
#             raise HTTPException(
#                 status_code=400,
#                 detail=str(error),
#             ) from error

#         except Exception as error:
#             # Avoid returning tokens, headers, or raw credentials.
#             raise HTTPException(
#                 status_code=502,
#                 detail=(
#                     "Could not retrieve the GitHub issue. "
#                     "Check the issue URL, repository access, "
#                     "and GitHub authentication configuration."
#                 ),
#             ) from error

#     job_id = str(uuid.uuid4())

#     with jobs_lock:
#         jobs[job_id] = {
#             "job_id": job_id,
#             "status": "queued",
#             "repository_url": repository_url,
#             "github_issue_url": issue_url or None,
#             "task": task,
#             "created_at": datetime.now(timezone.utc).isoformat(),
#             "events": [],
#             "commands": [],
#             "hunks": [],
#             "review_patch": "",
#             "branch": None,
#             "branch_name": None,
#             "pr_url": None,
#             "pr_number": None,
#             "evidence": None,
#             "evidence_report": None,
#         }

#     plan_approval_events[job_id] = threading.Event()
#     clarification_events[job_id] = threading.Event()

#     background_tasks.add_task(
#         execute_job,
#         job_id,
#         repository_url,
#         task,
#     )

#     return {
#         "success": True,
#         "job_id": job_id,
#         "status": "queued",
#     }

# @app.post(
#     "/api/workspaces/{workspace_id}/agent"
# )
# def run_agent_in_workspace(
#     workspace_id: str,
#     request: WorkspaceRunRequest,
#     background_tasks: BackgroundTasks,
# ):

#     if not request.task.strip():

#         return {
#             "success": False,
#             "error": "Task cannot be empty.",
#         }

#     try:

#         workspace = resolve_workspace(
#             workspace_id
#         )

#     except ValueError as error:

#         return {
#             "success": False,
#             "error": str(error),
#         }

#     if not os.path.isdir(
#         workspace
#     ):

#         return {
#             "success": False,
#             "error": "Workspace not found.",
#         }

#     # -----------------------------------------------------
#     # Verify this is actually a git repository
#     # -----------------------------------------------------

#     git_directory = os.path.join(workspace, ".git")

#     if not os.path.exists(git_directory):
#         return {
#             "success": False,
#             "error": "Workspace is not a Git repository.",
#         }

#     # The agent that does this entry stage must be switched on.
#     required_key, required_label = START_STAGE_AGENT[request.startStage]
#     required_config = (request.agentConfig or {}).get(required_key)

#     if required_config is not None and not required_config.isActive:
#         return {
#             "success": False,
#             "error": (
#                 f"The {required_label} agent is turned off, so this "
#                 "stage cannot run. Turn it on in AI Team and try again."
#             ),
#         }

#     # One run per workspace. Checked before anything is written, so a
#     # rejected request never touches a running job's settings.
#     active = find_active_job(workspace_id)

#     if active is not None:
#         can_replace = (
#             request.replaceActive
#             and active["status"] in WORKING_JOB_STATUSES + ("cancelled",)
#         )

#         if not can_replace:
#             return workspace_busy_response(active)

#         if active["status"] != "cancelled":
#             stop_job(active["job_id"])

#         if not wait_until_job_stopped(active["job_id"]):
#             return {
#                 "success": False,
#                 "code": "still_stopping",
#                 "error": (
#                     "The previous run is still stopping. "
#                     "Try again in a few seconds."
#                 ),
#             }

#     allowed, reason = check_run_allowed(workspace_id)

#     if not allowed:
#         return {"success": False, "error": reason}

#     try:
#         write_agent_config(
#             workspace,
#             build_run_config(request.agentConfig, request.model),
#         )
#     except OSError as error:
#         return {
#             "success": False,
#             "error": f"Could not save agent settings: {error}",
#         }

#     snapshot = safe_snapshot(workspace)
#     job_id = str(uuid.uuid4())

#     with jobs_lock:

#         # Check again while holding the lock, so two requests that
#         # arrive together cannot both get through.
#         racing = _active_job_unlocked(workspace_id)

#         if racing is not None:
#             return workspace_busy_response(racing)

#         jobs[job_id] = {

#             "job_id": job_id,

#             "workspace_id":
#                 workspace_id,

#             "workspace":
#                 workspace,

#             "status":
#                 "queued",

#             "start_stage":
#                 request.startStage,

#             "repository_url":
#                 "",

#             "task":
#                 request.task.strip(),

#             "board_task_id": request.boardTaskId,
#             "snapshot": snapshot,

#             "created_at":
#                 datetime.now(
#                     timezone.utc
#                 ).isoformat(),

#             "events":
#                 [],

#         }

#     plan_approval_events[job_id] = threading.Event()
#     clarification_events[job_id] = threading.Event()

#     background_tasks.add_task(

#         execute_job,

#         job_id,

#         "",

#         request.task.strip(),

#         workspace,

#         False,

#         request.startStage,

#     )

#     return {

#         "success": True,

#         "job_id":
#             job_id,

#         "workspace_id":
#             workspace_id,

#         "status":
#             "queued",
#         "start_stage": request.startStage,
#     }

# @app.post(
#     "/api/run/{job_id}/approve-plan"
# )
# def approve_plan(
#     job_id: str,
#     request: PlanApprovalRequest,
# ):

#     plan = request.plan.strip()

#     if not plan:
#         return {
#             "success": False,
#             "error": "Implementation plan cannot be empty.",
#         }

#     with jobs_lock:

#         job = jobs.get(job_id)

#         if job is None:
#             return {
#                 "success": False,
#                 "error": "Job not found.",
#             }

#         if job.get("status") != "awaiting_plan_approval":
#             return {
#                 "success": False,
#                 "error": (
#                     "This job is not waiting for "
#                     "plan approval."
#                 ),
#             }

#         job["approved_plan"] = plan
#         job["status"] = "running"

#     approval_event = (
#         plan_approval_events.get(job_id)
#     )

#     if approval_event is not None:
#         approval_event.set()

#     return {
#         "success": True,
#         "job_id": job_id,
#         "status": "plan_approved",
#         "plan": plan,
#     }

# @app.get("/api/run/{job_id}")
# def get_job(job_id: str):

#     with jobs_lock:
#         job = jobs.get(job_id)

#     if job is None:
#         return {
#             "success": False,
#             "error": "Job not found.",
#         }

#     return {
#         "success": True,
#         **job,
#         "branch": job.get("branch") or job.get("branch_name"),
#         "branch_name": job.get("branch_name") or job.get("branch"),
#         "pr_url": job.get("pr_url"),
#         "pr_number": job.get("pr_number"),
#         "evidence": job.get("evidence") or job.get("evidence_report"),
#         "evidence_report": job.get("evidence_report") or job.get("evidence"),
#         "commands": job.get("commands", []),
#     }

# # ---------------------------------------------------------
# # Hunk review
# # ---------------------------------------------------------

# @app.get("/api/run/{job_id}/hunks")
# def get_job_hunks(job_id: str):
#     with jobs_lock:
#         job = jobs.get(job_id)

#         if job is None:
#             raise HTTPException(
#                 status_code=404,
#                 detail="Job not found.",
#             )

#         patch = job.get("review_patch", "")
#         saved_hunks = job.get("hunks", [])
#         workspace = job.get("workspace")

#         status = job.get("status")

#     if status not in {
#         "awaiting_hunk_review",
#         "applying_hunks",
#         "final_verification",
#         "completed",
#     }:
#         raise HTTPException(
#             status_code=409,
#             detail="The job is not ready for hunk review.",
#         )

#     if not workspace:
#         workspace = os.path.join(WORKSPACE_DIR, job_id)

#     if status == "awaiting_hunk_review" and os.path.isdir(workspace):
#         try:
#             repository = RepositoryManager(workspace)
#             current_patch = repository.capture_review_patch()

#             if current_patch:
#                 patch = current_patch

#                 # Keep the patch used to generate review IDs as
#                 # the canonical patch for this review session.
#                 with jobs_lock:
#                     current_job = jobs.get(job_id)

#                     if current_job is not None:
#                         current_job["review_patch"] = current_patch
#                         current_job["hunks"] = [
#                             {
#                                 "id": str(hunk.id),
#                                 "file_path": hunk.file_path,
#                                 "header": hunk.header,
#                                 "content": hunk.content,
#                             }
#                             for hunk in parse_diff(current_patch)
#                         ]

#         except Exception as error:
#             traceback.print_exc()

#             # Fall back to the patch saved when the run finished.
#             if not patch and not saved_hunks:
#                 raise HTTPException(
#                     status_code=500,
#                     detail=f"Could not retrieve repository patch: {error}",
#                 ) from error

#     if patch:
#         parsed_hunks = parse_diff(patch)

#         hunks = [
#             {
#                 "id": str(hunk.id),
#                 "file_path": hunk.file_path,
#                 "header": hunk.header,
#                 "content": hunk.content,
#             }
#             for hunk in parsed_hunks
#         ]
#     else:
#         hunks = [
#             {
#                 "id": str(hunk.get("id", "")),
#                 "file_path": hunk.get("file_path", ""),
#                 "header": hunk.get("header", ""),
#                 "content": hunk.get("content", ""),
#             }
#             for hunk in saved_hunks
#         ]

#     # Do not expose hunks with missing IDs.
#     if any(not hunk["id"] for hunk in hunks):
#         raise HTTPException(
#             status_code=500,
#             detail="One or more review hunks are missing IDs.",
#         )

#     # IDs must be unique for reliable per-hunk approval.
#     ids = [hunk["id"] for hunk in hunks]

#     if len(ids) != len(set(ids)):
#         raise HTTPException(
#             status_code=500,
#             detail="Review hunk IDs are not unique.",
#         )

#     return {
#         "success": True,
#         "job_id": job_id,
#         "hunks": hunks,
#     }

# apply_locks: dict[str, threading.Lock] = {}


# @app.post("/api/run/{job_id}/apply-hunks")
# def apply_hunks(job_id: str, request: HunkReviewRequest):
#     accepted_hunks = request.accepted_hunks

#     if not accepted_hunks:
#         raise HTTPException(status_code=400, detail="Select at least one hunk to apply.")

#     if len(accepted_hunks) != len(set(accepted_hunks)):
#         raise HTTPException(status_code=400, detail="Duplicate hunk IDs are not allowed.")

#     with jobs_lock:
#         if job_id not in jobs:
#             raise HTTPException(status_code=404, detail="Job not found.")

#         apply_lock = apply_locks.setdefault(job_id, threading.Lock())

#     # A repeated request waits here, then gets the same result as the first one.
#     with apply_lock:
#         return _apply_hunks_once(job_id, accepted_hunks)


# def _apply_hunks_once(job_id: str, accepted_hunks: list[str]) -> dict:
#     with jobs_lock:
#         job = jobs[job_id]

#         if job.get("apply_response"):
#             return job["apply_response"]

#         if job.get("status") != "awaiting_hunk_review":
#             raise HTTPException(status_code=409, detail=f"This job cannot be applied because it is {job.get('status')}.")

#         job["status"] = "applying_hunks"
#         saved = dict(job)

#     def remember_commit(commit_sha, final_test_report, changed_files):
#         update_job(job_id, publish_commit=commit_sha, publish_report=final_test_report, publish_files=changed_files)

#     try:
#         workspace = saved.get("workspace") or os.path.join(WORKSPACE_DIR, job_id)

#         if not os.path.isdir(workspace):
#             raise HTTPException(status_code=404, detail="Workspace not found.")

#         repository = RepositoryManager(workspace)
#         repository_url = saved.get("repository_url") or repository.get_remote_url()
#         installation_id = repository.get_installation_id() or get_repository_installation_id(repository_url)

#         # Skip this step if the same selection is already applied or committed.
#         if not saved.get("publish_commit") and saved.get("applied_selection") != sorted(accepted_hunks):
#             repository.apply_selected_hunks(accepted_hunks)
#             update_job(job_id, applied_selection=sorted(accepted_hunks), review_patch=repository.capture_review_patch(), hunks=[])

#         update_job(job_id, status="final_verification", message="Running final verification.", error=None)

#         from app.runner import finalize_approved_changes

#         result = finalize_approved_changes(
#             repository_url=repository_url,
#             workspace_dir=workspace,
#             user_request=saved.get("task", ""),
#             job_id=job_id,
#             accepted_hunks=accepted_hunks,
#             github_token=get_github_token(repository_url, installation_id=installation_id),
#             baseline_test_report=saved.get("baseline_tests") or "",
#             previous_test_report=saved.get("after_tests") or "",
#             review_report=saved.get("review") or "",
#             commit_sha=saved.get("publish_commit"),
#             final_test_report=saved.get("publish_report") or "",
#             changed_files=saved.get("publish_files"),
#             on_commit=remember_commit,
#         )

#         if not result.get("success") or not result.get("pr_url"):
#             raise RuntimeError(result.get("error") or "No pull request was created.")

#         update_job(
#             job_id,
#             status="completed",
#             commit_sha=result.get("commit_sha"),
#             branch_name=result.get("branch_name"),
#             branch=result.get("branch_name"),
#             pr_url=result["pr_url"],
#             pull_request=result["pr_url"],
#             pr_number=result.get("pr_number"),
#             pr_title=result.get("pr_title"),
#             base_branch=result.get("base_branch"),
#             pr_additions=result.get("pr_additions"),
#             pr_deletions=result.get("pr_deletions"),
#             pr_files_changed=result.get("pr_files_changed"),
#             evidence_report=result.get("evidence_report"),
#             evidence=result.get("evidence_report"),
#             final_test_report=result.get("final_test_report"),
#             changed_files=result.get("changed_files", []),
#             finished_at=datetime.now(timezone.utc).isoformat(),
#             message="Changes verified and pull request created.",
#         )

#         response = {**result, "job_id": job_id, "status": "completed", "accepted_hunks": accepted_hunks, "branch": result.get("branch_name"), "pull_request": result["pr_url"], "evidence": result.get("evidence_report")}
#         update_job(job_id, apply_response=response)
#         return response

#     # Every failure reopens the review, so the Apply button can be used again.
#     except HTTPException as error:
#         update_job(job_id, status="awaiting_hunk_review", error=str(error.detail))
#         raise

#     except ValueError as error:
#         update_job(job_id, status="awaiting_hunk_review", error=str(error))
#         raise HTTPException(status_code=400, detail=str(error)) from error

#     except Exception as error:
#         traceback.print_exc()
#         detail = f"Could not finalize approved changes: {error}"
#         update_job(job_id, status="awaiting_hunk_review", error=detail)
#         raise HTTPException(status_code=500, detail=detail) from error

# @app.get("/api/run/{job_id}/events")
# def get_job_events(
#     job_id: str,
#     after: int = 0,
# ):

#     with jobs_lock:

#         job = jobs.get(job_id)

#         if job is None:
#             return {
#                 "success": False,
#                 "error": "Job not found.",
#             }

#         events = job.get("events", [])

#         return {
#             "success": True,
#             "job_id": job_id,
#             "events": events[after:],
#             "next_cursor": len(events),
#             "status": job["status"],
#         }

# @app.post("/api/run/{job_id}/undo")
# def undo_job(job_id: str):
#     with jobs_lock:
#         job = jobs.get(job_id)

#         if job is None or not job.get("snapshot"):
#             return {"success": False, "error": "There is nothing to undo for this run."}

#         workspace_id = job.get("workspace_id")
#         newest = max((item for item in jobs.values() if item.get("workspace_id") == workspace_id), key=lambda item: item.get("created_at") or "")

#         if newest["job_id"] != job_id:
#             return {"success": False, "error": "Only the latest run can be undone."}

#         status = job.get("status")

#         if status in ("completed", "applying_hunks", "final_verification"):
#             return {"success": False, "error": "These changes are already being published."}

#         if status == "awaiting_hunk_review":
#             job["status"] = "cancelled"

#     if status == "awaiting_hunk_review":
#         track_job_status(job_id, workspace_id, "cancelled", job.get("board_task_id"))
#     elif status in WORKING_JOB_STATUSES:
#         stop_job(job_id)

#     if not wait_until_job_stopped(job_id):
#         return {"success": False, "error": "The run is still stopping. Try again in a few seconds."}

#     try:
#         restored = restore_snapshot(job["workspace"], job["snapshot"])
#     except Exception as error:
#         traceback.print_exc()
#         return {"success": False, "error": f"Could not undo the changes: {error}"}

#     with jobs_lock:
#         job.update(snapshot=None, hunks=[], review_patch="", changed_files=[])

#     return {"success": True, "job_id": job_id, "files": restored}


# @app.post("/api/run/{job_id}/stop")
# def stop_job(job_id: str):

#     with jobs_lock:

#         job = jobs.get(job_id)

#         if job is None:
#             return {
#                 "success": False,
#                 "error": "Job not found.",
#             }

#         current_status = job.get("status")

#         if current_status in ("completed", "failed", "cancelled"):
#             return {
#                 "success": True,
#                 "job_id": job_id,
#                 "status": current_status,
#                 "already_finished": True,
#             }

#         emitter = job_emitters.get(job_id)

#         approval_event = (
#             plan_approval_events.get(job_id)
#         )

#         now = datetime.now(timezone.utc).isoformat()

#         job["status"] = "cancelled"
#         job["finished_at"] = now

#         # (don't call record_event here: it takes jobs_lock again)
#         job.setdefault("events", []).append({
#             "timestamp": now,
#             "stage": "execution",
#             "event_type": "execution_cancelled",
#             "message": "Execution stopped by user",
#             "metadata": {},
#         })

#     # Sets the cancel flag + kills any running sandbox command
#     if emitter is not None:
#         emitter.cancel()

#     if approval_event is not None:
#         approval_event.set()

#     return {
#         "success": True,
#         "job_id": job_id,
#         "status": "cancelled",
#     }

# # ---------------------------------------------------------
# # Workspace filesystem synchronization
# # ---------------------------------------------------------

# @app.websocket(
#     "/ws/workspaces/{workspace_id}/files"
# )
# async def workspace_files_websocket(
#     websocket: WebSocket,
#     workspace_id: str,
# ):

#     # -----------------------------------------------------
#     # Resolve workspace
#     # -----------------------------------------------------

#     try:

#         workspace = resolve_workspace(
#             workspace_id
#         )

#     except ValueError as error:

#         await websocket.accept()

#         await websocket.send_json({
#             "type":
#                 "error",

#             "message":
#                 str(error),
#         })

#         await websocket.close()

#         return

#     # -----------------------------------------------------
#     # Workspace validation
#     # -----------------------------------------------------

#     if not os.path.isdir(
#         workspace
#     ):

#         await websocket.accept()

#         await websocket.send_json({
#             "type":
#                 "error",

#             "message":
#                 "Workspace not found.",
#         })

#         await websocket.close()

#         return

#     # -----------------------------------------------------
#     # Accept connection
#     # -----------------------------------------------------

#     await websocket.accept()

#     # -----------------------------------------------------
#     # Subscribe to filesystem events
#     # -----------------------------------------------------

#     queue = await workspace_file_events.subscribe(
#         workspace_id,
#         workspace,
#     )

#     try:

#         await websocket.send_json({
#             "type":
#                 "ready",

#             "workspace_id":
#                 workspace_id,
#         })

#         # -------------------------------------------------
#         # Wait for filesystem events
#         # -------------------------------------------------

#         while True:

#             event = await queue.get()

#             await websocket.send_json({
#                 "type":
#                     "filesystem_change",

#                 **event,
#             })

#     except WebSocketDisconnect:

#         pass

#     except Exception as error:

#         try:

#             await websocket.send_json({
#                 "type":
#                     "error",

#                 "message":
#                     str(error),
#             })

#         except Exception:
#             pass

#     finally:

#         await workspace_file_events.unsubscribe(
#             workspace_id,
#             queue,
#         )

# # ---------------------------------------------------------
# # Interactive terminal
# # ---------------------------------------------------------

# @app.websocket(
#     "/ws/workspaces/{workspace_id}/terminal"
# )
# async def terminal_websocket(
#     websocket: WebSocket,
#     workspace_id: str,
# ):

#     await websocket.accept()

#     session_id = str(
#         uuid.uuid4()
#     )

#     workspace = os.path.abspath(
#         os.path.join(
#             WORKSPACE_DIR,
#             workspace_id,
#         )
#     )

#     workspace_root = os.path.abspath(
#         WORKSPACE_DIR
#     )

#     # -----------------------------------------------------
#     # Security
#     # -----------------------------------------------------

#     try:

#         if (
#             os.path.commonpath(
#                 [
#                     workspace,
#                     workspace_root,
#                 ]
#             )
#             != workspace_root
#         ):

#             await websocket.send_json({
#                 "type": "error",
#                 "message": "Invalid workspace.",
#             })

#             await websocket.close()

#             return

#     except ValueError:

#         await websocket.send_json({
#             "type": "error",
#             "message": "Invalid workspace.",
#         })

#         await websocket.close()

#         return

#     # -----------------------------------------------------
#     # Workspace validation
#     # -----------------------------------------------------

#     if not os.path.isdir(
#         workspace
#     ):

#         await websocket.send_json({
#             "type": "error",
#             "message": "Workspace not found.",
#         })

#         await websocket.close()

#         return

#     session = None

#     try:

#         await asyncio.to_thread(workspace_manager.require_ready, workspace_id)
#         session = await asyncio.to_thread(
#             terminal_manager.create,
#             session_id=session_id,
#             workspace_id=workspace_id,
#             workspace=workspace,
#         )

#         await websocket.send_json({
#             "type": "ready",
#             "session_id": session_id,
#             "workspace_id": workspace_id,
#         })

#         async def pump_output():
#             while True:
#                 data = await session.wait_for_output(0.05)
#                 if data:
#                     await websocket.send_bytes(data)
#                     continue
#                 if not session.is_alive():
#                     data = session.read_output()
#                     if data:
#                         await websocket.send_bytes(data)
#                     await websocket.send_json({"type": "exit", "message": "Shell process exited."})
#                     return

#         async def pump_input():
#             while True:
#                 message = await websocket.receive()
#                 if message["type"] == "websocket.disconnect":
#                     return
#                 text = message.get("text")
#                 if text is not None:
#                     await asyncio.to_thread(session.write, text)
#                 binary = message.get("bytes")
#                 if binary:
#                     await asyncio.to_thread(
#                         session.write, binary.decode("utf-8", errors="replace")
#                     )

#         output_task = asyncio.create_task(pump_output())
#         input_task = asyncio.create_task(pump_input())

#         try:
#             await asyncio.wait({output_task, input_task},
#                                 return_when=asyncio.FIRST_COMPLETED)
#         finally:
#             for task in (output_task, input_task):
#                 task.cancel()
#             await asyncio.gather(output_task, input_task, return_exceptions=True)

#     except Exception as error:

#         try:

#             await websocket.send_json({
#                 "type": "error",
#                 "message": str(error),
#             })

#         except Exception:
#             pass

#     finally:

#         await asyncio.to_thread(terminal_manager.remove, session_id)

# @app.get(
#     "/api/workspaces/{workspace_id}/sandbox"
# )
# def get_sandbox_status(
#     workspace_id: str,
# ):

#     try:

#         resolve_workspace(
#             workspace_id
#         )

#         status = sandbox_manager.status(
#             workspace_id
#         )

#         return {
#             "success": True,
#             "workspace_id": workspace_id,
#             **status,
#         }

#     except Exception as error:

#         raise HTTPException(
#             status_code=400,
#             detail=str(error),
#         )

# # ---------------------------------------------------------
# # Board dispatcher (runs the board queue without a browser)
# # ---------------------------------------------------------

# from app.board_dispatcher import start_board_dispatcher


# def _board_start_job(workspace_id, task, agent_config, start_stage, board_task_id=None):
#     run_config = (
#         {key: AgentRunConfig(**value) for key, value in agent_config.items()}
#         if agent_config
#         else None
#     )

#     request = WorkspaceRunRequest(
#         task=task,
#         agentConfig=run_config,
#         startStage=start_stage,
#         boardTaskId=board_task_id,
#     )

#     tasks = BackgroundTasks()
#     result = run_agent_in_workspace(workspace_id, request, tasks)

#     if result.get("success"):
#         for item in tasks.tasks:
#             threading.Thread(
#                 target=item.func,
#                 args=item.args,
#                 kwargs=item.kwargs,
#                 daemon=True,
#             ).start()

#     return result


# def _board_get_job(job_id):
#     with jobs_lock:
#         job = jobs.get(job_id)

#         if job is None:
#             return None

#         return {
#             "status": job.get("status"),
#             "clarification": job.get("clarification"),
#             "implementation_plan": job.get("implementation_plan"),
#             "error": job.get("error"),
#             "pr_url": job.get("pr_url"),
#             "pr_number": job.get("pr_number"),
#             "branch_name": job.get("branch_name") or job.get("branch"),
#         }


# def _board_approve_plan(job_id, plan):
#     return approve_plan(job_id, PlanApprovalRequest(plan=plan))

# def _board_answer_clarification(job_id, answer):
#     return answer_clarification(job_id, ClarificationRequest(answer=answer))

# @app.on_event("startup")
# def boot_board_dispatcher():
#     start_board_dispatcher(
#         start_job=_board_start_job,
#         get_job=_board_get_job,
#         approve_plan=_board_approve_plan,
#         stop_job=stop_job,
#         answer_clarification=_board_answer_clarification,
#     )

import os
import shutil
import uuid
import traceback
import re
import threading
from datetime import datetime, timezone
from typing import Any, Literal
import time
from app.core.diff_review import parse_diff
from app.core.repository import RepositoryManager

from fastapi import (
    BackgroundTasks,
    FastAPI,
    HTTPException,
    WebSocket,
    WebSocketDisconnect
)
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, HttpUrl

from app.config import WORKSPACE_DIR
from app.runner import run_autonomous_task
from app.events import ExecutionEventEmitter

from app.core.workspace import WorkspaceManager
from app.core.workspace_watcher import WorkspaceFileEventManager
from pathlib import Path

from app.core.terminal_session import (
    TerminalSessionManager,
)
import asyncio

from app.core.sandbox import (
    SandboxManager,
)

# from app.events import ExecutionEventEmitter
from app.events import ExecutionEventEmitter, JobCancelled

from app.integrations.github import (
    GitHubClient,
    build_task_from_issue,
    get_github_token,
    parse_repository_url,
    get_repository_installation_id
)

import hmac

from fastapi import Header, Depends

from app.config import (
    WORKSPACE_DIR,
    INTERNAL_API_KEY,
    GEMINI_MODELS,
)
from app.core.snapshot import safe_snapshot, restore_snapshot
from app.core.run_configs import detect_run_configs

from app.integrations.github import (
    verify_github_installation,
    list_installation_repositories,
)

from pydantic import Field

from app.crew.agent_settings import (
    AGENT_DEFAULTS,
    AGENT_KEYS,
    MAX_TURNS,
    MIN_TURNS,
    write_agent_config,
)

from app.integrations.convex_usage import (
    check_run_allowed,
    track_job_event,
    track_job_status,
    track_run_milestone
)

from app.crew.conflict_resolver import start_resolution

app = FastAPI(
    title="Autonomous Software Engineer API",
    version="1.0.0",
)

# ---------------------------------------------------------
# CORS
# ---------------------------------------------------------

frontend_url = os.getenv(
    "FRONTEND_URL",
    "http://localhost:3000"
)

allowed_origins = [
    origin.strip()
    for origin in frontend_url.split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def verify_internal_request(
    x_internal_api_key: str = Header(
        default=""
    ),
):
    if not hmac.compare_digest(
        x_internal_api_key,
        INTERNAL_API_KEY,
    ):
        raise HTTPException(
            status_code=401,
            detail="Unauthorized internal request.",
        )

# ---------------------------------------------------------
# In-memory job store
# ---------------------------------------------------------

jobs: dict[str, dict[str, Any]] = {}

jobs_lock = threading.Lock()

job_emitters: dict[str, ExecutionEventEmitter] = {}

plan_approval_events: dict[str, threading.Event] = {}

sandbox_manager = SandboxManager()

terminal_manager = (
    TerminalSessionManager(
        sandbox_manager
    )
)
workspace_manager = WorkspaceManager()
workspace_file_events = WorkspaceFileEventManager()

clarification_events: dict[str, threading.Event] = {}

class AgentRunConfig(BaseModel):
    instructions: str | None = Field(default=None, max_length=8000)
    maxTurns: int | None = Field(default=None, ge=MIN_TURNS, le=MAX_TURNS)
    skillPrompts: list[str] = Field(default_factory=list, max_length=20)
    isActive: bool = True


def build_agent_config_payload(agent_config):
    """Turns the request's agent settings into the file the sandbox reads."""
    if not agent_config:
        return None

    agents = {}

    for key, config in agent_config.items():
        if key not in AGENT_KEYS:
            continue

        agents[key] = {
            "instructions": config.instructions,
            "maxTurns": config.maxTurns,
            "skillPrompts": [
                prompt.strip()[:500]
                for prompt in config.skillPrompts
                if prompt.strip()
            ],
            "isActive": config.isActive,
        }

    return {"agents": agents} if agents else None


def build_run_config(agent_config, model):
    payload = build_agent_config_payload(agent_config)

    if model in GEMINI_MODELS:
        return {**(payload or {}), "preferredModel": model}

    return payload


@app.get("/api/models")
def list_models():
    return {"success": True, "models": GEMINI_MODELS}


@app.get("/api/agents/defaults")
def get_agent_defaults(
    _: None = Depends(verify_internal_request),
):
    return {
        "success": True,
        "agents": {
            key: {
                "instructions": AGENT_DEFAULTS[key]["instructions"],
                "maxTurns": AGENT_DEFAULTS[key]["max_turns"],
                "maxExecutionSeconds": AGENT_DEFAULTS[key]["max_execution_seconds"],
            }
            for key in AGENT_KEYS
        },
    }

# ---------------------------------------------------------
# Request models
# ---------------------------------------------------------

class RunRequest(BaseModel):
    repositoryUrl: HttpUrl
    task: str = ""
    githubIssueUrl: HttpUrl | None = None

class WorkspaceRunRequest(BaseModel):
    task: str
    agentConfig: dict[str, AgentRunConfig] | None = None

    # research = everything, development = Developer onward,
    # testing = Tester onward, review = Reviewer only.
    startStage: Literal[
        "research", "development", "testing", "review"
    ] = "research"

    # True = stop whatever is running in this workspace, then start this.
    replaceActive: bool = False
    boardTaskId: str | None = None
    model: str | None = None

class PlanApprovalRequest(BaseModel):
    plan: str

class WorkspaceRequest(BaseModel):
    repositoryUrl: HttpUrl
    installationId: str
    # Set when restoring a workspace that the server lost.
    workspaceId: uuid.UUID | None = None

class ClarificationRequest(BaseModel):
    answer: str

class HunkReviewRequest(BaseModel):
    accepted_hunks: list[str]

class PullRequestActionRequest(BaseModel):
    repositoryUrl: str
    installationId: str | None = None
    number: int
    mergeMethod: str = "squash"

class PullRequestListRequest(BaseModel):
    repositoryUrl: str
    installationId: str | None = None
    limit: int = 30

class ConflictResolveRequest(PullRequestActionRequest):
    pullRequestId: str
    backendWorkspaceId: str = ""

# ---------------------------------------------------------
# Helpers
# ---------------------------------------------------------

def parse_github_repo_path(url: str) -> tuple[str, str]:
    """Extract owner and repository from a GitHub URL."""
    match = re.fullmatch(
        r"https?://github\.com/([^/]+)/([^/]+)/?",
        url.strip().rstrip("/"),
        flags=re.IGNORECASE,
    )

    if not match:
        raise ValueError("A valid GitHub repository URL is required.")

    owner, repo = match.groups()
    repo = repo.removesuffix(".git")

    if not owner or not repo:
        raise ValueError("Invalid GitHub repository URL.")

    return owner.lower(), repo.lower()


def parse_github_issue_path(url: str) -> tuple[str, str, int]:
    """Extract owner, repository and issue number."""
    match = re.fullmatch(
        r"https?://github\.com/([^/]+)/([^/]+)/issues/([1-9]\d*)/?",
        url.strip().rstrip("/"),
        flags=re.IGNORECASE,
    )

    if not match:
        raise ValueError(
            "Provide a valid GitHub issue URL, such as "
            "https://github.com/owner/repo/issues/123."
        )

    owner, repo, issue_number = match.groups()

    return owner.lower(), repo.removesuffix(".git").lower(), int(issue_number)

def _build_result_summary(job: dict, task: str, files_changed) -> str:
    """Short text shown on the finished board card."""
    title = (job.get("pr_title") or task or "Changes").strip()
    lines = [title]

    stats = []

    if files_changed:
        stats.append(
            f"{files_changed} file{'s' if files_changed != 1 else ''} changed"
        )

    additions = job.get("pr_additions")
    deletions = job.get("pr_deletions")

    if additions is not None or deletions is not None:
        stats.append(f"+{additions or 0} / -{deletions or 0} lines")

    if stats:
        lines.append(" · ".join(stats))

    # A pull request is only opened after final verification passed.
    lines.append("Final verification passed and the pull request was opened.")

    return "\n".join(lines)[:1000]

def update_job(job_id: str, **values):
    with jobs_lock:
        job = jobs.get(job_id)

        if job is None:
            return

        # Once a job is cancelled it stays cancelled
        # (a dying thread must not overwrite it).
        if (
            job.get("status") == "cancelled"
            and values.get("status") != "cancelled"
        ):
            return

        job.update(values)

        if "status" in values:
            # jobs_lock is already held here. Taking it again would
            # block forever, so read the job directly.
            tracked = job
            workspace_id = tracked.get("workspace_id")
            task = (tracked.get("task") or "").strip()
            branch = tracked.get("branch_name") or tracked.get("branch")
            pr_url = tracked.get("pr_url")
            pr_number = tracked.get("pr_number")
            changed = tracked.get("changed_files") or []
            error_text = str(tracked.get("error") or "")
            board_task_id = tracked.get("board_task_id")

            status = values["status"]

            # Milestones first, then the status: the queue keeps this order,
            # so a failure is recorded before the agent is marked idle.
            if status == "running":
                track_run_milestone(
                    job_id, workspace_id, "run_started", task=task[:200], boardTaskId=board_task_id,
                )
            elif status == "completed" and pr_url:
                files_changed = (
                    tracked.get("pr_files_changed") or len(changed)
                )

                track_run_milestone(
                    job_id,
                    workspace_id,
                    "pull_request_opened",
                    branch=branch,
                    baseBranch=tracked.get("base_branch"),
                    pullRequestNumber=pr_number,
                    pullRequestUrl=pr_url,
                    pullRequestTitle=(
                        tracked.get("pr_title") or task[:80]
                    ),
                    filesChanged=files_changed,
                    additions=tracked.get("pr_additions"),
                    deletions=tracked.get("pr_deletions"),
                    resultSummary=_build_result_summary(tracked, task, files_changed),
                    boardTaskId=board_task_id,
                )
            elif status == "failed":
                track_run_milestone(
                    job_id,
                    workspace_id,
                    "run_failed",
                    branch=branch,
                    errorMessage=error_text[:300],
                    boardTaskId=board_task_id,
                )

            track_job_status(job_id, workspace_id, status, board_task_id)

# ---------------------------------------------------------
# One run per workspace
# ---------------------------------------------------------
# The agents of a workspace share one git working tree, so only one
# job may use it at a time.

WORKING_JOB_STATUSES = (
    "queued",
    "running",
    "awaiting_plan_approval",
    "awaiting_clarification",
)

# Agents are finished, but a person still has to approve the changes.
REVIEW_JOB_STATUSES = ("awaiting_hunk_review",)

# The agent that must be switched on for each entry stage.
START_STAGE_AGENT = {
    "research": ("developer", "Developer"),
    "development": ("developer", "Developer"),
    "testing": ("tester", "Tester"),
    "review": ("reviewer", "Reviewer"),
}


def _active_job_unlocked(workspace_id: str):
    """Newest unfinished job of a workspace. Caller holds jobs_lock."""
    unfinished = [
        job
        for job in jobs.values()
        if job.get("workspace_id") == workspace_id
        and (
            job.get("status") in WORKING_JOB_STATUSES + REVIEW_JOB_STATUSES
            # Stopped, but its thread has not let go of the workspace yet.
            or (
                job.get("status") == "cancelled"
                and job["job_id"] in job_emitters
            )
        )
    ]

    if not unfinished:
        return None

    newest = max(unfinished, key=lambda job: job.get("created_at") or "")

    return {
        "job_id": newest["job_id"],
        "status": newest["status"],
        "task": (newest.get("task") or "")[:120],
    }


def find_active_job(workspace_id: str):
    with jobs_lock:
        return _active_job_unlocked(workspace_id)


def workspace_busy_response(active: dict) -> dict:
    if active["status"] == "cancelled":
        return {
            "success": False,
            "code": "still_stopping",
            "error": (
                "The previous run is still stopping. "
                "Try again in a few seconds."
            ),
            "active_job_id": active["job_id"],
            "active_status": "cancelled",
            "active_task": active["task"],
        }
    
    waiting_for_person = active["status"] in REVIEW_JOB_STATUSES

    return {
        "success": False,
        "code": "awaiting_review" if waiting_for_person else "workspace_busy",
        "error": (
            "The previous task's changes are still waiting for your "
            "review. Approve or reject them before starting another task."
            if waiting_for_person
            else "An agent is already working on another task in this "
            "workspace. Wait for it to finish or stop it first."
        ),
        "active_job_id": active["job_id"],
        "active_status": active["status"],
        "active_task": active["task"],
    }


def wait_until_job_stopped(job_id: str, timeout: float = 20.0) -> bool:
    """After stop_job, wait until the job's thread has really let go."""
    deadline = time.monotonic() + timeout

    while time.monotonic() < deadline:
        with jobs_lock:
            if job_id not in job_emitters:
                return True

        time.sleep(0.25)

    return False

@app.get(
    "/api/internal/github/installations/{installation_id}"
)
def get_github_installation(
    installation_id: str,
    _: None = Depends(verify_internal_request),
):
    try:
        return {
            "success": True,
            "installation": verify_github_installation(
                installation_id
            ),
        }

    except Exception:
        import traceback
        traceback.print_exc()
        raise HTTPException(
            status_code=400,
            detail="Could not verify GitHub installation.",
        )

@app.get(
    "/api/internal/github/installations/"
    "{installation_id}/repositories"
)
def get_github_installation_repositories(
    installation_id: str,
    _: None = Depends(verify_internal_request),
):
    try:
        repositories = list_installation_repositories(
            installation_id
        )

        return {
            "success": True,
            "repositories": repositories,
        }

    except Exception:
        import traceback
        traceback.print_exc()
        raise HTTPException(
            status_code=400,
            detail="Could not fetch GitHub repositories.",
        )

@app.post("/api/run/{job_id}/clarification")
def answer_clarification(
    job_id: str,
    request: ClarificationRequest,
):
    answer = request.answer.strip()

    if not answer:
        return {
            "success": False,
            "error": "Clarification answer cannot be empty.",
        }

    with jobs_lock:
        job = jobs.get(job_id)

        if job is None:
            return {
                "success": False,
                "error": "Job not found.",
            }

        if job.get("status") != "awaiting_clarification":
            return {
                "success": False,
                "error": (
                    "This job is not waiting for clarification."
                ),
            }

        event = clarification_events.get(job_id)

        if event is None:
            return {
                "success": False,
                "error": "Clarification state is unavailable.",
            }

        job["clarification_answer"] = answer
        job["status"] = "running"

    event.set()

    return {
        "success": True,
        "job_id": job_id,
        "status": "clarification_answered",
        "answer": answer,
    }

def record_event(
    job_id: str,
    event: dict[str, Any],
):
    with jobs_lock:
        tracked_job = jobs.get(job_id)
        tracked_workspace_id = (
            tracked_job.get("workspace_id") if tracked_job else None
        )
        tracked_task = tracked_job.get("task") if tracked_job else None
        tracked_board_task_id = (
            tracked_job.get("board_task_id") if tracked_job else None
        )

    track_job_event(job_id, tracked_workspace_id, event, task=tracked_task, board_task_id=tracked_board_task_id)

    with jobs_lock:

        job = jobs.get(job_id)

        if job is None:
            return

        # Store every event so polling can retrieve it.
        # Command events are also summarized in job["commands"] below.
        job.setdefault("events", []).append(event)

        if event.get("event_type") in {
            "command_succeeded",
            "command_failed",
        }:
            metadata = event.get(
                "metadata",
                {}
            )

            command_record = {
                "command": metadata.get(
                    "command"
                ),
                "exit_code": metadata.get(
                    "exit_code"
                ),
                "status": (
                    "passed"
                    if event.get("event_type")
                    == "command_succeeded"
                    else "failed"
                ),
                "stage": event.get(
                    "stage"
                ),
                "timestamp": event.get(
                    "timestamp"
                ),
            }

            job.setdefault(
                "commands",
                []
            ).append(
                command_record
            )

def resolve_workspace(
    workspace_id: str,
) -> str:

    workspace_root = os.path.abspath(
        WORKSPACE_DIR
    )

    workspace = os.path.abspath(
        os.path.join(
            workspace_root,
            workspace_id,
        )
    )

    try:

        if (
            os.path.commonpath(
                [
                    workspace,
                    workspace_root,
                ]
            )
            != workspace_root
        ):

            raise ValueError(
                "Invalid workspace."
            )

    except ValueError:

        raise ValueError(
            "Invalid workspace."
        )

    return workspace

def execute_sandbox_job(
    job_id: str,
    workspace_id: str,
    task: str,
):

    workspace = resolve_workspace(
        workspace_id
    )

    try:

        sandbox_manager.ensure(
            workspace_id,
            workspace,
        )

        update_job(
            job_id,
            status="running",
            started_at=datetime.now(
                timezone.utc
            ).isoformat(),
        )

        process = sandbox_manager.exec(
            workspace_id,
            [
                "python",
                "-m",
                "app.sandbox_worker",
                task,
            ],
            interactive=False,
        )

        process.wait(
            timeout=3600
        )

        # Read events from .ase/events.jsonl
        # Read result from .ase/result.json
        # Update host job state

    except Exception as error:

        update_job(
            job_id,
            status="failed",
            error=str(error),
            finished_at=datetime.now(
                timezone.utc
            ).isoformat(),
        )

def execute_job(
    job_id: str,
    repository_url: str,
    task: str,
    workspace_dir: str | None = None,
    clone_repository: bool = True,
    start_stage: str = "research",
):
    emitter = ExecutionEventEmitter(
        callback=lambda event: record_event(
            job_id,
            event,
        )
    )

    with jobs_lock:
        job_emitters[job_id] = emitter
        cancelled_before_start = (
            jobs.get(job_id, {}).get("status") == "cancelled"
        )

    if cancelled_before_start:
        with jobs_lock:
            job_emitters.pop(job_id, None)
        return
    
    emitter.emit(
        stage="execution",
        event_type="job_started",
        message="Execution started",
        metadata={
            "repository_url": repository_url,
        },
    )
    """
    Runs the autonomous software engineer in the backend.

    This is deliberately NOT executed by the frontend.
    """

    update_job(
        job_id,
        status="running",
        started_at=datetime.now(timezone.utc).isoformat(),
    )

    # Every task gets its own workspace.
    #
    # Example:
    #
    # workspace/
    #   4f9d.../
    #   83ab.../
    #
    # This prevents two requests from deleting each other's
    # repositories.
    if workspace_dir is None:

        workspace = os.path.join(
            WORKSPACE_DIR,
            job_id,
        )

    else:

        workspace = workspace_dir

    update_job(
        job_id,
        workspace=workspace,
    )

    try:

        def wait_for_plan_approval(
            generated_plan
        ):

            update_job(
                job_id,
                status="awaiting_plan_approval",
                implementation_plan=generated_plan,
            )

            approval_event = (
                plan_approval_events.get(job_id)
            )

            if approval_event is None:
                raise RuntimeError(
                    "Plan approval state is unavailable."
                )

            # Wait in small intervals so cancellation
            # can be detected immediately.
            while True:

                if approval_event.wait(
                    timeout=1
                ):
                    break

                emitter.raise_if_cancelled()

            emitter.raise_if_cancelled()

            with jobs_lock:

                job = jobs.get(job_id)

                if job is None:
                    raise RuntimeError(
                        "Job no longer exists."
                    )

                approved_plan = job.get(
                    "approved_plan"
                )

            if not approved_plan:
                raise RuntimeError(
                    "No approved implementation plan was provided."
                )

            return approved_plan

        
        def wait_for_clarification(clarification):
            update_job(
                job_id,
                status="awaiting_clarification",
                clarification=clarification,
            )

            event = clarification_events.get(job_id)

            if event is None:
                raise RuntimeError(
                    "Clarification state is unavailable."
                )

            while not event.wait(1):
                emitter.raise_if_cancelled()

            emitter.raise_if_cancelled()

            with jobs_lock:
                job = jobs.get(job_id)

                if job is None:
                    raise RuntimeError(
                        "Job no longer exists."
                    )

                answer = job.get("clarification_answer")

            if not answer:
                raise RuntimeError(
                    "No clarification answer was provided."
                )

            return answer

        result = run_autonomous_task(
            repository_url=repository_url,
            user_request=task,
            workspace_dir=workspace,
            event_emitter=emitter,
            clone_repository=clone_repository,
            plan_approval_callback=(
                wait_for_plan_approval
            ),
            clarification_callback=(
                wait_for_clarification
            ),
            start_stage=start_stage,
        )

        if result.get("status") == "awaiting_hunk_review":
            if not result.get("hunks"):
                had_patch = bool((result.get("review_patch") or "").strip())

                if had_patch:
                    reason = (
                        "The AI team changed only binary or empty files, "
                        "which cannot be reviewed hunk by hunk."
                    )
                else:
                    reason = (
                        "The AI team finished but did not change any files. "
                        "Add more detail to the description (which files "
                        "or pages to create) and run it again."
                    )

                snippet = (
                    str(result.get("developer_report") or "")
                    .strip()
                    .replace("\n", " ")[:160]
                )

                if snippet:
                    reason = f"{reason} Developer said: {snippet}"

                emitter.emit(
                    stage="review",
                    event_type="no_reviewable_changes",
                    message="The run produced no reviewable changes.",
                    metadata={
                        "had_patch": had_patch,
                        "changed_file_count": len(
                            result.get("changed_files", [])
                        ),
                    },
                )

                update_job(
                    job_id,
                    status="failed",
                    error=reason,
                    review_patch=result.get("review_patch", ""),
                    changed_files=result.get("changed_files", []),
                    finished_at=datetime.now(timezone.utc).isoformat(),
                )
                return

            update_job(
                job_id,
                status="awaiting_hunk_review",
                workspace=workspace,
                hunks=result.get("hunks", []),
                review_patch=result.get("review_patch", ""),
                diff=result.get("diff", ""),
                changed_files=result.get("changed_files", []),

                # Keep the branch and verification information
                # available for the final PR evidence report.
                branch=result.get("branch") or result.get("branch_name"),
                branch_name=result.get("branch_name") or result.get("branch"),
                commands=result.get("commands", []),
                baseline_tests=result.get("baseline_test_report", ""),
                after_tests=result.get("test_report", ""),
                final_test_report=result.get("final_test_report", ""),
                review=result.get("review_report", ""),
                confidence=result.get("confidence"),
                evidence=result.get("evidence"),
                evidence_report=result.get("evidence_report"),

                message="Waiting for hunk approval.",
            )

            emitter.emit(
                stage="review",
                event_type="hunk_review_ready",
                message="Proposed changes are ready for your review.",
                metadata={
                    "hunk_count": len(result.get("hunks", [])),
                    "changed_file_count": len(result.get("changed_files", [])),
                },
            )
            return

        emitter.emit(
            stage="execution",
            event_type="execution_completed",
            message="Execution completed",
            metadata={
                "model": result.get("model", "Unknown"),
            },
        )

        # Persist a non-review result as well, if a pipeline path
        # returns one without entering hunk review.
        update_job(
            job_id,
            status=result.get("status", "completed"),
            branch=result.get("branch") or result.get("branch_name"),
            branch_name=result.get("branch_name") or result.get("branch"),
            commands=result.get("commands", []),
            baseline_tests=result.get("baseline_test_report", ""),
            after_tests=result.get("test_report", ""),
            final_test_report=result.get("final_test_report", ""),
            review=result.get("review_report", ""),
            confidence=result.get("confidence"),
            evidence=result.get("evidence"),
            evidence_report=result.get("evidence_report"),
            finished_at=datetime.now(timezone.utc).isoformat(),
        )

    except Exception as error:

        emitter.emit(
            stage="execution",
            event_type="execution_failed",
            message="Execution failed",
            metadata={
                "error": str(error),
            },
        )

        update_job(
            job_id,
            status="failed",
            error=str(error),
            finished_at=datetime.now(timezone.utc).isoformat(),
        )

    except JobCancelled:

        update_job(
            job_id,
            status="cancelled",
            finished_at=datetime.now(timezone.utc).isoformat(),
        )

    finally:

        with jobs_lock:
            job_emitters.pop(job_id, None)

        plan_approval_events.pop(
            job_id,
            None
        )
        clarification_events.pop(job_id, None)

# ---------------------------------------------------------
# Routes
# ---------------------------------------------------------

@app.get("/health")
def health():
    return {
        "success": True,
        "status": "healthy",
    }

def _github_for_pull_request(request: PullRequestActionRequest):
    owner, repo = parse_repository_url(request.repositoryUrl)
    token = get_github_token(
        request.repositoryUrl,
        request.installationId,
    )
    return GitHubClient(token=token), owner, repo


def _pull_request_state(pr: dict) -> str:
    if pr.get("merged"):
        return "merged"
    if pr.get("state") == "closed":
        return "closed"
    return "open"

def _conflict_state(pr: dict) -> bool | None:
    if pr.get("mergeable") is None:
        return None

    return pr["mergeable"] is False and pr.get("mergeable_state") == "dirty"

def _iso_to_ms(value: str | None) -> int | None:
    if not value:
        return None

    return int(datetime.fromisoformat(value.replace("Z", "+00:00")).timestamp() * 1000)

@app.post("/api/pull-requests/sync")
def sync_pull_request(
    request: PullRequestActionRequest,
    _: None = Depends(verify_internal_request),
):
    try:
        client, owner, repo = _github_for_pull_request(request)
        pr = client.get_pull_request(owner, repo, request.number)

        for _attempt in range(3):
            if pr.get("state") != "open" or pr.get("mergeable") is not None:
                break

            time.sleep(1.5)
            pr = client.get_pull_request(owner, repo, request.number)
    except Exception as error:
        raise HTTPException(status_code=400, detail=str(error))

    return {
        "state": _pull_request_state(pr),
        "additions": pr.get("additions") or 0,
        "deletions": pr.get("deletions") or 0,
        "filesChanged": pr.get("changed_files") or 0,
        "mergeable": pr.get("mergeable"),
        "hasConflicts": _conflict_state(pr),
    }


@app.post("/api/pull-requests/merge")
def merge_pull_request(
    request: PullRequestActionRequest,
    _: None = Depends(verify_internal_request),
):
    if request.mergeMethod not in {"squash", "merge", "rebase"}:
        raise HTTPException(
            status_code=400,
            detail="Invalid merge method.",
        )

    try:
        client, owner, repo = _github_for_pull_request(request)
    except Exception as error:
        raise HTTPException(status_code=400, detail=str(error))

    try:
        result = client.merge_pull_request(
            owner,
            repo,
            request.number,
            request.mergeMethod,
        )
    except Exception as error:
        raise HTTPException(status_code=409, detail=str(error))

    return {"merged": True, "sha": result.get("sha")}

@app.post("/api/pull-requests/list")
def list_repository_pull_requests(
    request: PullRequestListRequest,
    _: None = Depends(verify_internal_request),
):
    try:
        owner, repo = parse_repository_url(request.repositoryUrl)
        token = get_github_token(request.repositoryUrl, request.installationId)
        client = GitHubClient(token=token)
        rows = client.list_pull_requests(owner, repo, "all", min(max(request.limit, 1), 50))
    except Exception as error:
        raise HTTPException(status_code=400, detail=str(error))

    items = []

    for row in rows:
        detail = row

        try:
            detail = client.get_pull_request(owner, repo, row["number"])
        except Exception:
            pass

        item = {
            "number": row["number"],
            "title": row.get("title") or f"Pull request #{row['number']}",
            "url": row["html_url"],
            "baseBranch": (row.get("base") or {}).get("ref") or "main",
            "status": _pull_request_state(detail),
            "filesChanged": detail.get("changed_files") or 0,
            "additions": detail.get("additions") or 0,
            "deletions": detail.get("deletions") or 0,
            "checksPassed": detail.get("mergeable_state") != "unstable",
            "createdAt": _iso_to_ms(row.get("created_at")) or 0,
        }

        branch = (row.get("head") or {}).get("ref")
        merged_at = _iso_to_ms(detail.get("merged_at"))
        closed_at = _iso_to_ms(detail.get("closed_at"))

        conflicts = _conflict_state(detail)

        if conflicts is not None:
            item["hasConflicts"] = conflicts

        if branch:
            item["branch"] = branch

        if merged_at:
            item["mergedAt"] = merged_at

        if closed_at:
            item["closedAt"] = closed_at

        items.append(item)

    return {"items": items}

@app.post("/api/pull-requests/files")
def list_pull_request_changed_files(
    request: PullRequestActionRequest,
    _: None = Depends(verify_internal_request),
):
    try:
        client, owner, repo = _github_for_pull_request(request)
        rows = client.list_pull_request_files(owner, repo, request.number)
    except Exception as error:
        raise HTTPException(status_code=400, detail=str(error))

    files = []

    for row in rows:
        files.append({
            "path": row.get("filename") or "",
            "status": row.get("status") or "modified",
            "additions": row.get("additions") or 0,
            "deletions": row.get("deletions") or 0,
            "patch": (row.get("patch") or "")[:20000],
        })

    return {"files": files}

@app.post("/api/pull-requests/resolve")
def resolve_pull_request_conflicts(
    request: ConflictResolveRequest,
    _: None = Depends(verify_internal_request),
):
    if not os.getenv("CONVEX_SITE_URL", "").strip():
        raise HTTPException(status_code=503, detail="Set CONVEX_SITE_URL on the backend to solve conflicts.")

    if request.backendWorkspaceId:
        allowed, reason = check_run_allowed(request.backendWorkspaceId)

        if not allowed:
            raise HTTPException(status_code=402, detail=reason)

    started = start_resolution(request.pullRequestId, request.repositoryUrl, request.installationId, request.number)
    return {"started": started}

# ---------------------------------------------------------
# Workspace routes
# ---------------------------------------------------------

@app.post("/api/workspaces")
def create_workspace(
    request: WorkspaceRequest,
    _: None = Depends(verify_internal_request),
):

    print(
        "[WORKSPACE API] Request received."
    )

    workspace_id = str(
        request.workspaceId or uuid.uuid4()
    )

    if request.workspaceId:
        try:
            current = workspace_manager.get_status(workspace_id)
        except FileNotFoundError:
            current = None

        if current and current["status"] != "failed":
            return {"success": True, "workspace_id": workspace_id, **current}

        # Remove a half-finished clone before trying again.
        shutil.rmtree(
            workspace_manager.get_workspace_path(workspace_id),
            ignore_errors=True,
        )

    repository_url = str(
        request.repositoryUrl
    )

    print(
        f"[WORKSPACE API] Creating workspace: "
        f"{workspace_id}"
    )

    workspace_manager.register_workspace(
        workspace_id=workspace_id,
        repository_url=repository_url,
    )

    def clone_repository():

        try:

            print(
                f"[WORKSPACE] Background clone started: "
                f"{workspace_id}"
            )

            workspace_manager.clone_workspace(
                workspace_id=workspace_id,
                repository_url=repository_url,
                installation_id=request.installationId,
            )

            workspace_manager.update_status(
                workspace_id,
                "sandbox_creating",
                "Starting Docker sandbox...",
            )

            sandbox_manager.create(
                workspace_id=workspace_id,
                workspace_path=workspace_manager
                    .get_workspace_path(
                        workspace_id
                    ).as_posix(),
            )

            workspace_manager.update_status(
                workspace_id,
                "ready",
                "Workspace and Docker sandbox ready.",
            )

            print(
                f"[WORKSPACE] Background clone completed: "
                f"{workspace_id}"
            )

        except Exception as error:

            workspace_manager.update_status(
                workspace_id,
                "failed",
                "Workspace preparation failed.",
                str(error),
            )

            print(
                f"[WORKSPACE] Clone failed: "
                f"{workspace_id}: {error}"
            )

    thread = threading.Thread(
        target=clone_repository,
        daemon=True,
    )

    thread.start()

    print(
        f"[WORKSPACE API] Returning immediately: "
        f"{workspace_id}"
    )

    return {
        "success": True,

        "workspace_id":
            workspace_id,

        "status":
            "cloning",

        "message":
            "Workspace is being prepared.",
    }

@app.get("/api/workspaces/{workspace_id}/status")
def get_workspace_status(
    workspace_id: str,
    _: None = Depends(verify_internal_request),
):

    try:

        status = (
            workspace_manager
            .get_status(
                workspace_id
            )
        )

        return {
            "success": True,
            **status,
        }

    except FileNotFoundError:

        raise HTTPException(
            status_code=404,
            detail="Workspace not found.",
        )

    except Exception as error:

        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

@app.get(
    "/api/workspaces/{workspace_id}/preview"
)
def get_workspace_preview(
    workspace_id: str,
):

    try:

        resolve_workspace(
            workspace_id
        )

        mapped = sandbox_manager.get_ports(workspace_id)
        listening = sandbox_manager.get_listening(workspace_id)

        return {
            "success": True,
            "ports": {port: host for port, host in mapped.items() if listening.get(port) == "public"},
            "listening": [{"port": port, "published": port in mapped, "loopback": scope == "loopback"} for port, scope in sorted(listening.items())],
        }

    except Exception as error:

        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

@app.get("/api/workspaces/{workspace_id}/run-configs")
def get_workspace_run_configs(workspace_id: str):

    try:
        workspace = resolve_workspace(workspace_id)

        return {"success": True, **detect_run_configs(workspace)}

    except Exception as error:
        raise HTTPException(status_code=400, detail=str(error))

@app.get("/api/workspaces/{workspace_id}/tree")
def get_workspace_tree(
    workspace_id: str,
    path: str = "",
):

    try:

        workspace_status = (
            workspace_manager
            .get_status(
                workspace_id
            )
        )

        if workspace_status["status"] != "ready":

            if workspace_status["status"] == "failed":

                raise HTTPException(
                    status_code=500,
                    detail=(
                        workspace_status.get("error") or
                        "Workspace preparation failed."
                    ),
                )

            raise HTTPException(
                status_code=409,
                detail=(
                    workspace_status.get("message") or
                    "Workspace is still being prepared."
                ),
            )

        tree = (
            workspace_manager
            .get_tree(
                workspace_id,
                path,
            )
        )

        return {
            "success": True,
            "tree": tree,
        }

    except HTTPException:
        raise

    except Exception as error:

        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

@app.get("/api/workspaces/{workspace_id}/file")
def get_workspace_file(
    workspace_id: str,
    path: str,
):

    try:

        if not workspace_manager.exists(
            workspace_id
        ):
            raise HTTPException(
                status_code=404,
                detail="Workspace not found.",
            )

        content = (
            workspace_manager
            .read_file(
                workspace_id,
                path,
            )
        )

        return {
            "success": True,
            "path": path,
            "content": content,
        }

    except HTTPException:
        raise

    except Exception as error:

        raise HTTPException(
            status_code=400,
            detail=str(error),
        )


class WriteFileRequest(BaseModel):
    path: str
    content: str


@app.put("/api/workspaces/{workspace_id}/file")
def save_workspace_file(
    workspace_id: str,
    request: WriteFileRequest,
):

    try:

        if not workspace_manager.exists(
            workspace_id
        ):
            raise HTTPException(
                status_code=404,
                detail="Workspace not found.",
            )

        result = (
            workspace_manager
            .write_file(
                workspace_id,
                request.path,
                request.content,
            )
        )

        return {
            "success": True,
            **result,
        }

    except HTTPException:
        raise

    except Exception as error:

        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

# ---------------------------------------------------------
# IDE file operations (create / rename / delete / search / git)
# ---------------------------------------------------------

class CreateEntryRequest(BaseModel):
    path: str
    type: str = "file"
    content: str = ""


class RenameEntryRequest(BaseModel):
    path: str
    newPath: str


def _raise_workspace_error(error: Exception):

    if isinstance(error, HTTPException):
        raise error

    if isinstance(error, FileNotFoundError):
        raise HTTPException(
            status_code=404,
            detail=str(error),
        )

    if isinstance(error, FileExistsError):
        raise HTTPException(
            status_code=409,
            detail=str(error),
        )

    raise HTTPException(
        status_code=400,
        detail=str(error),
    )


def _require_workspace(workspace_id: str):

    if not workspace_manager.exists(
        workspace_id
    ):
        raise HTTPException(
            status_code=404,
            detail="Workspace not found.",
        )


@app.post("/api/workspaces/{workspace_id}/entries")
def create_workspace_entry(
    workspace_id: str,
    request: CreateEntryRequest,
):

    try:

        _require_workspace(workspace_id)

        result = workspace_manager.create_entry(
            workspace_id,
            request.path,
            request.type,
            request.content,
        )

        return {"success": True, **result}

    except Exception as error:
        _raise_workspace_error(error)


@app.post("/api/workspaces/{workspace_id}/entries/rename")
def rename_workspace_entry(
    workspace_id: str,
    request: RenameEntryRequest,
):

    try:

        _require_workspace(workspace_id)

        result = workspace_manager.rename_entry(
            workspace_id,
            request.path,
            request.newPath,
        )

        return {"success": True, **result}

    except Exception as error:
        _raise_workspace_error(error)


@app.delete("/api/workspaces/{workspace_id}/entries")
def delete_workspace_entry(
    workspace_id: str,
    path: str,
):

    try:

        _require_workspace(workspace_id)

        result = workspace_manager.delete_entry(
            workspace_id,
            path,
        )

        return {"success": True, **result}

    except Exception as error:
        _raise_workspace_error(error)


@app.get("/api/workspaces/{workspace_id}/search")
def search_workspace(
    workspace_id: str,
    q: str,
    caseSensitive: bool = False,
    regex: bool = False,
):

    try:

        _require_workspace(workspace_id)

        result = workspace_manager.search(
            workspace_id,
            q,
            case_sensitive=caseSensitive,
            use_regex=regex,
        )

        return {"success": True, **result}

    except Exception as error:
        _raise_workspace_error(error)


@app.get("/api/workspaces/{workspace_id}/git/status")
def get_workspace_git_status(
    workspace_id: str,
):

    try:

        _require_workspace(workspace_id)

        result = workspace_manager.git_status(
            workspace_id
        )

        return {"success": True, **result}

    except Exception as error:
        _raise_workspace_error(error)

@app.post("/api/run")
def create_job(
    request: RunRequest,
    background_tasks: BackgroundTasks,
):
    repository_url = str(request.repositoryUrl).strip()
    issue_url = (
        str(request.githubIssueUrl).strip()
        if request.githubIssueUrl
        else ""
    )
    user_task = request.task.strip()

    if not repository_url:
        raise HTTPException(
            status_code=400,
            detail="Repository URL is required.",
        )

    if not user_task and not issue_url:
        raise HTTPException(
            status_code=400,
            detail="Provide a task or a GitHub issue URL.",
        )

    # Resolve the issue into task context before creating the job.
    task = user_task

    if issue_url:
        try:
            repository_owner, repository_name = (
                parse_github_repo_path(repository_url)
            )

            issue_owner, issue_name, issue_number = (
                parse_github_issue_path(issue_url)
            )

            if (
                repository_owner != issue_owner
                or repository_name != issue_name
            ):
                raise HTTPException(
                    status_code=400,
                    detail=(
                        "The GitHub issue must belong to the "
                        "repository provided in repositoryUrl."
                    ),
                )

            github_client = GitHubClient()

            issue = github_client.get_issue_from_url(issue_url)

            if not isinstance(issue, dict):
                raise ValueError(
                    "GitHub returned an invalid issue response."
                )

            # Ensure the retrieved issue matches the requested issue.
            # These fields should be available from the GitHub API.
            actual_number = issue.get("number")
            actual_url = issue.get("html_url", "")

            if actual_number is not None and int(actual_number) != issue_number:
                raise ValueError(
                    "The retrieved issue number does not match the URL."
                )

            if actual_url:
                actual_owner, actual_repo, actual_issue_number = (
                    parse_github_issue_path(actual_url)
                )

                if (
                    actual_owner != repository_owner
                    or actual_repo != repository_name
                    or actual_issue_number != issue_number
                ):
                    raise ValueError(
                        "The retrieved issue does not match the requested repository."
                    )

            issue_task = build_task_from_issue(issue).strip()

            if not issue_task:
                raise ValueError(
                    "The GitHub issue did not contain usable task details."
                )

            task = (
                f"{issue_task}\n\n"
                f"Additional user instructions:\n{user_task}"
                if user_task
                else issue_task
            )

        except HTTPException:
            raise

        except ValueError as error:
            raise HTTPException(
                status_code=400,
                detail=str(error),
            ) from error

        except Exception as error:
            # Avoid returning tokens, headers, or raw credentials.
            raise HTTPException(
                status_code=502,
                detail=(
                    "Could not retrieve the GitHub issue. "
                    "Check the issue URL, repository access, "
                    "and GitHub authentication configuration."
                ),
            ) from error

    job_id = str(uuid.uuid4())

    with jobs_lock:
        jobs[job_id] = {
            "job_id": job_id,
            "status": "queued",
            "repository_url": repository_url,
            "github_issue_url": issue_url or None,
            "task": task,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "events": [],
            "commands": [],
            "hunks": [],
            "review_patch": "",
            "branch": None,
            "branch_name": None,
            "pr_url": None,
            "pr_number": None,
            "evidence": None,
            "evidence_report": None,
        }

    plan_approval_events[job_id] = threading.Event()
    clarification_events[job_id] = threading.Event()

    background_tasks.add_task(
        execute_job,
        job_id,
        repository_url,
        task,
    )

    return {
        "success": True,
        "job_id": job_id,
        "status": "queued",
    }

@app.post(
    "/api/workspaces/{workspace_id}/agent"
)
def run_agent_in_workspace(
    workspace_id: str,
    request: WorkspaceRunRequest,
    background_tasks: BackgroundTasks,
):

    if not request.task.strip():

        return {
            "success": False,
            "error": "Task cannot be empty.",
        }

    try:

        workspace = resolve_workspace(
            workspace_id
        )

    except ValueError as error:

        return {
            "success": False,
            "error": str(error),
        }

    if not os.path.isdir(
        workspace
    ):

        return {
            "success": False,
            "error": "Workspace not found.",
        }

    # -----------------------------------------------------
    # Verify this is actually a git repository
    # -----------------------------------------------------

    git_directory = os.path.join(workspace, ".git")

    if not os.path.exists(git_directory):
        return {
            "success": False,
            "error": "Workspace is not a Git repository.",
        }

    # The agent that does this entry stage must be switched on.
    required_key, required_label = START_STAGE_AGENT[request.startStage]
    required_config = (request.agentConfig or {}).get(required_key)

    if required_config is not None and not required_config.isActive:
        return {
            "success": False,
            "error": (
                f"The {required_label} agent is turned off, so this "
                "stage cannot run. Turn it on in AI Team and try again."
            ),
        }

    # One run per workspace. Checked before anything is written, so a
    # rejected request never touches a running job's settings.
    active = find_active_job(workspace_id)

    if active is not None:
        can_replace = (
            request.replaceActive
            and active["status"] in WORKING_JOB_STATUSES + ("cancelled",)
        )

        if not can_replace:
            return workspace_busy_response(active)

        if active["status"] != "cancelled":
            stop_job(active["job_id"])

        if not wait_until_job_stopped(active["job_id"]):
            return {
                "success": False,
                "code": "still_stopping",
                "error": (
                    "The previous run is still stopping. "
                    "Try again in a few seconds."
                ),
            }

    allowed, reason = check_run_allowed(workspace_id)

    if not allowed:
        return {"success": False, "error": reason}

    try:
        write_agent_config(
            workspace,
            build_run_config(request.agentConfig, request.model),
        )
    except OSError as error:
        return {
            "success": False,
            "error": f"Could not save agent settings: {error}",
        }

    snapshot = safe_snapshot(workspace)
    job_id = str(uuid.uuid4())

    with jobs_lock:

        # Check again while holding the lock, so two requests that
        # arrive together cannot both get through.
        racing = _active_job_unlocked(workspace_id)

        if racing is not None:
            return workspace_busy_response(racing)

        jobs[job_id] = {

            "job_id": job_id,

            "workspace_id":
                workspace_id,

            "workspace":
                workspace,

            "status":
                "queued",

            "start_stage":
                request.startStage,

            "repository_url":
                "",

            "task":
                request.task.strip(),

            "board_task_id": request.boardTaskId,
            "snapshot": snapshot,

            "created_at":
                datetime.now(
                    timezone.utc
                ).isoformat(),

            "events":
                [],

        }

    plan_approval_events[job_id] = threading.Event()
    clarification_events[job_id] = threading.Event()

    background_tasks.add_task(

        execute_job,

        job_id,

        "",

        request.task.strip(),

        workspace,

        False,

        request.startStage,

    )

    return {

        "success": True,

        "job_id":
            job_id,

        "workspace_id":
            workspace_id,

        "status":
            "queued",
        "start_stage": request.startStage,
    }

@app.post(
    "/api/run/{job_id}/approve-plan"
)
def approve_plan(
    job_id: str,
    request: PlanApprovalRequest,
):

    plan = request.plan.strip()

    if not plan:
        return {
            "success": False,
            "error": "Implementation plan cannot be empty.",
        }

    with jobs_lock:

        job = jobs.get(job_id)

        if job is None:
            return {
                "success": False,
                "error": "Job not found.",
            }

        if job.get("status") != "awaiting_plan_approval":
            return {
                "success": False,
                "error": (
                    "This job is not waiting for "
                    "plan approval."
                ),
            }

        job["approved_plan"] = plan
        job["status"] = "running"

    approval_event = (
        plan_approval_events.get(job_id)
    )

    if approval_event is not None:
        approval_event.set()

    return {
        "success": True,
        "job_id": job_id,
        "status": "plan_approved",
        "plan": plan,
    }

@app.get("/api/run/{job_id}")
def get_job(job_id: str):

    with jobs_lock:
        job = jobs.get(job_id)

    if job is None:
        return {
            "success": False,
            "error": "Job not found.",
        }

    return {
        "success": True,
        **job,
        "branch": job.get("branch") or job.get("branch_name"),
        "branch_name": job.get("branch_name") or job.get("branch"),
        "pr_url": job.get("pr_url"),
        "pr_number": job.get("pr_number"),
        "evidence": job.get("evidence") or job.get("evidence_report"),
        "evidence_report": job.get("evidence_report") or job.get("evidence"),
        "commands": job.get("commands", []),
    }

# ---------------------------------------------------------
# Hunk review
# ---------------------------------------------------------

@app.get("/api/run/{job_id}/hunks")
def get_job_hunks(job_id: str):
    with jobs_lock:
        job = jobs.get(job_id)

        if job is None:
            raise HTTPException(
                status_code=404,
                detail="Job not found.",
            )

        patch = job.get("review_patch", "")
        saved_hunks = job.get("hunks", [])
        workspace = job.get("workspace")

        status = job.get("status")

    if status not in {
        "awaiting_hunk_review",
        "applying_hunks",
        "final_verification",
        "completed",
    }:
        raise HTTPException(
            status_code=409,
            detail="The job is not ready for hunk review.",
        )

    if not workspace:
        workspace = os.path.join(WORKSPACE_DIR, job_id)

    if status == "awaiting_hunk_review" and os.path.isdir(workspace):
        try:
            repository = RepositoryManager(workspace)
            current_patch = repository.capture_review_patch()

            if current_patch:
                patch = current_patch

                # Keep the patch used to generate review IDs as
                # the canonical patch for this review session.
                with jobs_lock:
                    current_job = jobs.get(job_id)

                    if current_job is not None:
                        current_job["review_patch"] = current_patch
                        current_job["hunks"] = [
                            {
                                "id": str(hunk.id),
                                "file_path": hunk.file_path,
                                "header": hunk.header,
                                "content": hunk.content,
                            }
                            for hunk in parse_diff(current_patch)
                        ]

        except Exception as error:
            traceback.print_exc()

            # Fall back to the patch saved when the run finished.
            if not patch and not saved_hunks:
                raise HTTPException(
                    status_code=500,
                    detail=f"Could not retrieve repository patch: {error}",
                ) from error

    if patch:
        parsed_hunks = parse_diff(patch)

        hunks = [
            {
                "id": str(hunk.id),
                "file_path": hunk.file_path,
                "header": hunk.header,
                "content": hunk.content,
            }
            for hunk in parsed_hunks
        ]
    else:
        hunks = [
            {
                "id": str(hunk.get("id", "")),
                "file_path": hunk.get("file_path", ""),
                "header": hunk.get("header", ""),
                "content": hunk.get("content", ""),
            }
            for hunk in saved_hunks
        ]

    # Do not expose hunks with missing IDs.
    if any(not hunk["id"] for hunk in hunks):
        raise HTTPException(
            status_code=500,
            detail="One or more review hunks are missing IDs.",
        )

    # IDs must be unique for reliable per-hunk approval.
    ids = [hunk["id"] for hunk in hunks]

    if len(ids) != len(set(ids)):
        raise HTTPException(
            status_code=500,
            detail="Review hunk IDs are not unique.",
        )

    return {
        "success": True,
        "job_id": job_id,
        "hunks": hunks,
    }

apply_locks: dict[str, threading.Lock] = {}


@app.post("/api/run/{job_id}/apply-hunks")
def apply_hunks(job_id: str, request: HunkReviewRequest):
    accepted_hunks = request.accepted_hunks

    if not accepted_hunks:
        raise HTTPException(status_code=400, detail="Select at least one hunk to apply.")

    if len(accepted_hunks) != len(set(accepted_hunks)):
        raise HTTPException(status_code=400, detail="Duplicate hunk IDs are not allowed.")

    with jobs_lock:
        if job_id not in jobs:
            raise HTTPException(status_code=404, detail="Job not found.")

        apply_lock = apply_locks.setdefault(job_id, threading.Lock())

    # A repeated request waits here, then gets the same result as the first one.
    with apply_lock:
        return _apply_hunks_once(job_id, accepted_hunks)


def _apply_hunks_once(job_id: str, accepted_hunks: list[str]) -> dict:
    with jobs_lock:
        job = jobs[job_id]

        if job.get("apply_response"):
            return job["apply_response"]

        if job.get("status") != "awaiting_hunk_review":
            raise HTTPException(status_code=409, detail=f"This job cannot be applied because it is {job.get('status')}.")

        job["status"] = "applying_hunks"
        saved = dict(job)

    def remember_commit(commit_sha, final_test_report, changed_files):
        update_job(job_id, publish_commit=commit_sha, publish_report=final_test_report, publish_files=changed_files)

    try:
        workspace = saved.get("workspace") or os.path.join(WORKSPACE_DIR, job_id)

        if not os.path.isdir(workspace):
            raise HTTPException(status_code=404, detail="Workspace not found.")

        repository = RepositoryManager(workspace)
        repository_url = saved.get("repository_url") or repository.get_remote_url()
        installation_id = repository.get_installation_id() or get_repository_installation_id(repository_url)

        # Skip this step if the same selection is already applied or committed.
        if not saved.get("publish_commit") and saved.get("applied_selection") != sorted(accepted_hunks):
            repository.apply_selected_hunks(accepted_hunks)
            update_job(job_id, applied_selection=sorted(accepted_hunks), review_patch=repository.capture_review_patch(), hunks=[])

        update_job(job_id, status="final_verification", message="Running final verification.", error=None)

        from app.runner import finalize_approved_changes

        result = finalize_approved_changes(
            repository_url=repository_url,
            workspace_dir=workspace,
            user_request=saved.get("task", ""),
            job_id=job_id,
            accepted_hunks=accepted_hunks,
            github_token=get_github_token(repository_url, installation_id=installation_id),
            baseline_test_report=saved.get("baseline_tests") or "",
            previous_test_report=saved.get("after_tests") or "",
            review_report=saved.get("review") or "",
            commit_sha=saved.get("publish_commit"),
            final_test_report=saved.get("publish_report") or "",
            changed_files=saved.get("publish_files"),
            on_commit=remember_commit,
        )

        if not result.get("success") or not result.get("pr_url"):
            raise RuntimeError(result.get("error") or "No pull request was created.")

        update_job(
            job_id,
            status="completed",
            commit_sha=result.get("commit_sha"),
            branch_name=result.get("branch_name"),
            branch=result.get("branch_name"),
            pr_url=result["pr_url"],
            pull_request=result["pr_url"],
            pr_number=result.get("pr_number"),
            pr_title=result.get("pr_title"),
            base_branch=result.get("base_branch"),
            pr_additions=result.get("pr_additions"),
            pr_deletions=result.get("pr_deletions"),
            pr_files_changed=result.get("pr_files_changed"),
            evidence_report=result.get("evidence_report"),
            evidence=result.get("evidence_report"),
            final_test_report=result.get("final_test_report"),
            changed_files=result.get("changed_files", []),
            finished_at=datetime.now(timezone.utc).isoformat(),
            message="Changes verified and pull request created.",
        )

        response = {**result, "job_id": job_id, "status": "completed", "accepted_hunks": accepted_hunks, "branch": result.get("branch_name"), "pull_request": result["pr_url"], "evidence": result.get("evidence_report")}
        update_job(job_id, apply_response=response)
        return response

    # Every failure reopens the review, so the Apply button can be used again.
    except HTTPException as error:
        update_job(job_id, status="awaiting_hunk_review", error=str(error.detail))
        raise

    except ValueError as error:
        update_job(job_id, status="awaiting_hunk_review", error=str(error))
        raise HTTPException(status_code=400, detail=str(error)) from error

    except Exception as error:
        traceback.print_exc()
        detail = f"Could not finalize approved changes: {error}"
        update_job(job_id, status="awaiting_hunk_review", error=detail)
        raise HTTPException(status_code=500, detail=detail) from error

@app.get("/api/run/{job_id}/events")
def get_job_events(
    job_id: str,
    after: int = 0,
):

    with jobs_lock:

        job = jobs.get(job_id)

        if job is None:
            return {
                "success": False,
                "error": "Job not found.",
            }

        events = job.get("events", [])

        return {
            "success": True,
            "job_id": job_id,
            "events": events[after:],
            "next_cursor": len(events),
            "status": job["status"],
        }

@app.post("/api/run/{job_id}/undo")
def undo_job(job_id: str):
    with jobs_lock:
        job = jobs.get(job_id)

        if job is None or not job.get("snapshot"):
            return {"success": False, "error": "There is nothing to undo for this run."}

        workspace_id = job.get("workspace_id")
        newest = max((item for item in jobs.values() if item.get("workspace_id") == workspace_id), key=lambda item: item.get("created_at") or "")

        if newest["job_id"] != job_id:
            return {"success": False, "error": "Only the latest run can be undone."}

        status = job.get("status")

        if status in ("completed", "applying_hunks", "final_verification"):
            return {"success": False, "error": "These changes are already being published."}

        if status == "awaiting_hunk_review":
            job["status"] = "cancelled"

    if status == "awaiting_hunk_review":
        track_job_status(job_id, workspace_id, "cancelled", job.get("board_task_id"))
    elif status in WORKING_JOB_STATUSES:
        stop_job(job_id)

    if not wait_until_job_stopped(job_id):
        return {"success": False, "error": "The run is still stopping. Try again in a few seconds."}

    try:
        restored = restore_snapshot(job["workspace"], job["snapshot"])
    except Exception as error:
        traceback.print_exc()
        return {"success": False, "error": f"Could not undo the changes: {error}"}

    with jobs_lock:
        job.update(snapshot=None, hunks=[], review_patch="", changed_files=[])

    return {"success": True, "job_id": job_id, "files": restored}


@app.post("/api/run/{job_id}/stop")
def stop_job(job_id: str):

    with jobs_lock:

        job = jobs.get(job_id)

        if job is None:
            return {
                "success": False,
                "error": "Job not found.",
            }

        current_status = job.get("status")

        if current_status in ("completed", "failed", "cancelled"):
            return {
                "success": True,
                "job_id": job_id,
                "status": current_status,
                "already_finished": True,
            }

        emitter = job_emitters.get(job_id)

        approval_event = (
            plan_approval_events.get(job_id)
        )

        now = datetime.now(timezone.utc).isoformat()

        job["status"] = "cancelled"
        job["finished_at"] = now

        # (don't call record_event here: it takes jobs_lock again)
        job.setdefault("events", []).append({
            "timestamp": now,
            "stage": "execution",
            "event_type": "execution_cancelled",
            "message": "Execution stopped by user",
            "metadata": {},
        })

    # Sets the cancel flag + kills any running sandbox command
    if emitter is not None:
        emitter.cancel()

    if approval_event is not None:
        approval_event.set()

    return {
        "success": True,
        "job_id": job_id,
        "status": "cancelled",
    }

# ---------------------------------------------------------
# Workspace filesystem synchronization
# ---------------------------------------------------------

@app.websocket(
    "/ws/workspaces/{workspace_id}/files"
)
async def workspace_files_websocket(
    websocket: WebSocket,
    workspace_id: str,
):

    # -----------------------------------------------------
    # Resolve workspace
    # -----------------------------------------------------

    try:

        workspace = resolve_workspace(
            workspace_id
        )

    except ValueError as error:

        await websocket.accept()

        await websocket.send_json({
            "type":
                "error",

            "message":
                str(error),
        })

        await websocket.close()

        return

    # -----------------------------------------------------
    # Workspace validation
    # -----------------------------------------------------

    if not os.path.isdir(
        workspace
    ):

        await websocket.accept()

        await websocket.send_json({
            "type":
                "error",

            "message":
                "Workspace not found.",
        })

        await websocket.close()

        return

    # -----------------------------------------------------
    # Accept connection
    # -----------------------------------------------------

    await websocket.accept()

    # -----------------------------------------------------
    # Subscribe to filesystem events
    # -----------------------------------------------------

    queue = await workspace_file_events.subscribe(
        workspace_id,
        workspace,
    )

    try:

        await websocket.send_json({
            "type":
                "ready",

            "workspace_id":
                workspace_id,
        })

        # -------------------------------------------------
        # Wait for filesystem events
        # -------------------------------------------------

        while True:

            event = await queue.get()

            await websocket.send_json({
                "type":
                    "filesystem_change",

                **event,
            })

    except WebSocketDisconnect:

        pass

    except Exception as error:

        try:

            await websocket.send_json({
                "type":
                    "error",

                "message":
                    str(error),
            })

        except Exception:
            pass

    finally:

        await workspace_file_events.unsubscribe(
            workspace_id,
            queue,
        )

# ---------------------------------------------------------
# Interactive terminal
# ---------------------------------------------------------

@app.websocket(
    "/ws/workspaces/{workspace_id}/terminal"
)
async def terminal_websocket(
    websocket: WebSocket,
    workspace_id: str,
):

    await websocket.accept()

    session_id = str(
        uuid.uuid4()
    )

    workspace = os.path.abspath(
        os.path.join(
            WORKSPACE_DIR,
            workspace_id,
        )
    )

    workspace_root = os.path.abspath(
        WORKSPACE_DIR
    )

    # -----------------------------------------------------
    # Security
    # -----------------------------------------------------

    try:

        if (
            os.path.commonpath(
                [
                    workspace,
                    workspace_root,
                ]
            )
            != workspace_root
        ):

            await websocket.send_json({
                "type": "error",
                "message": "Invalid workspace.",
            })

            await websocket.close()

            return

    except ValueError:

        await websocket.send_json({
            "type": "error",
            "message": "Invalid workspace.",
        })

        await websocket.close()

        return

    # -----------------------------------------------------
    # Workspace validation
    # -----------------------------------------------------

    if not os.path.isdir(
        workspace
    ):

        await websocket.send_json({
            "type": "error",
            "message": "Workspace not found.",
        })

        await websocket.close()

        return

    session = None

    try:

        await asyncio.to_thread(workspace_manager.require_ready, workspace_id)
        session = await asyncio.to_thread(
            terminal_manager.create,
            session_id=session_id,
            workspace_id=workspace_id,
            workspace=workspace,
        )

        await websocket.send_json({
            "type": "ready",
            "session_id": session_id,
            "workspace_id": workspace_id,
        })

        async def pump_output():
            while True:
                data = await session.wait_for_output(0.05)
                if data:
                    await websocket.send_bytes(data)
                    continue
                if not session.is_alive():
                    data = session.read_output()
                    if data:
                        await websocket.send_bytes(data)
                    await websocket.send_json({"type": "exit", "message": "Shell process exited."})
                    return

        async def pump_input():
            while True:
                message = await websocket.receive()
                if message["type"] == "websocket.disconnect":
                    return
                text = message.get("text")
                if text is not None:
                    await asyncio.to_thread(session.write, text)
                binary = message.get("bytes")
                if binary:
                    await asyncio.to_thread(
                        session.write, binary.decode("utf-8", errors="replace")
                    )

        output_task = asyncio.create_task(pump_output())
        input_task = asyncio.create_task(pump_input())

        try:
            await asyncio.wait({output_task, input_task},
                                return_when=asyncio.FIRST_COMPLETED)
        finally:
            for task in (output_task, input_task):
                task.cancel()
            await asyncio.gather(output_task, input_task, return_exceptions=True)

    except Exception as error:

        try:

            await websocket.send_json({
                "type": "error",
                "message": str(error),
            })

        except Exception:
            pass

    finally:

        await asyncio.to_thread(terminal_manager.remove, session_id)

@app.get(
    "/api/workspaces/{workspace_id}/sandbox"
)
def get_sandbox_status(
    workspace_id: str,
):

    try:

        resolve_workspace(
            workspace_id
        )

        status = sandbox_manager.status(
            workspace_id
        )

        return {
            "success": True,
            "workspace_id": workspace_id,
            **status,
        }

    except Exception as error:

        raise HTTPException(
            status_code=400,
            detail=str(error),
        )

# ---------------------------------------------------------
# Board dispatcher (runs the board queue without a browser)
# ---------------------------------------------------------

from app.board_dispatcher import start_board_dispatcher


def _board_start_job(workspace_id, task, agent_config, start_stage, board_task_id=None):
    run_config = (
        {key: AgentRunConfig(**value) for key, value in agent_config.items()}
        if agent_config
        else None
    )

    request = WorkspaceRunRequest(
        task=task,
        agentConfig=run_config,
        startStage=start_stage,
        boardTaskId=board_task_id,
    )

    tasks = BackgroundTasks()
    result = run_agent_in_workspace(workspace_id, request, tasks)

    if result.get("success"):
        for item in tasks.tasks:
            threading.Thread(
                target=item.func,
                args=item.args,
                kwargs=item.kwargs,
                daemon=True,
            ).start()

    return result


def _board_get_job(job_id):
    with jobs_lock:
        job = jobs.get(job_id)

        if job is None:
            return None

        return {
            "status": job.get("status"),
            "clarification": job.get("clarification"),
            "implementation_plan": job.get("implementation_plan"),
            "error": job.get("error"),
            "pr_url": job.get("pr_url"),
            "pr_number": job.get("pr_number"),
            "branch_name": job.get("branch_name") or job.get("branch"),
        }


def _board_approve_plan(job_id, plan):
    return approve_plan(job_id, PlanApprovalRequest(plan=plan))

def _board_answer_clarification(job_id, answer):
    return answer_clarification(job_id, ClarificationRequest(answer=answer))

@app.on_event("startup")
def boot_board_dispatcher():
    start_board_dispatcher(
        start_job=_board_start_job,
        get_job=_board_get_job,
        approve_plan=_board_approve_plan,
        stop_job=stop_job,
        answer_clarification=_board_answer_clarification,
    )