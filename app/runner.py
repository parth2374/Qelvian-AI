# from app.config import GEMINI_MODELS, SANDBOX_ENABLED
# from app.core.repository import RepositoryManager
# import os
# import uuid
# from app.core.diff_review import parse_diff

# from app.crew.crew import (
#     build_research_stage,
#     build_development_stage,
#     build_test_stage,
#     build_review_stage,
# )

# from datetime import datetime, timezone

# from app.integrations.github import (
#     GitHubClient,
#     parse_repository_url,
#     get_github_token,
# )

# from app.core.progress import get_tracker

# from app.crew.agent_settings import (
#     AGENT_LABELS,
#     STAGE_TO_AGENT,
#     is_agent_active,
#     skipped_stage_result,
#     ordered_models,
# )

# from time import monotonic as _monotonic
# from time import monotonic as _monotonic
# from time import sleep as _sleep
# from app.core.usage_cost import read_token_usage

# # =========================================================
# # LLM ERROR DETECTION
# # =========================================================

# def is_llm_retryable_error(error: Exception) -> bool:

#     message = str(error).lower()

#     retryable_errors = [
#         "429",
#         "resource_exhausted",
#         "quota exceeded",
#         "rate limit",
#         "too many requests",

#         "503",
#         "service unavailable",
#         "unavailable",
#         "currently experiencing high demand",
#         "spikes in demand are usually temporary",

#         "invalid response from llm call",
#         "none or empty",
#         "requests ending with a model turn",
#     ]

#     return any(
#         error_text in message
#         for error_text in retryable_errors
#     )

# def is_fatal_stage_error(error: Exception) -> bool:
#     """
#     Errors that no other model can fix (a bad API key). Every
#     other error (rate limits, overload, a model that does not exist,
#     an empty answer, a crashed tool) just moves the stage on to the
#     next model instead of failing the whole task.
#     """
#     message = str(error).lower()

#     return any(
#         text in message
#         for text in (
#             "api key not valid",
#             "api_key_invalid",
#             "invalid api key",
#             "incorrect api key",
#         )
#     )

# # =========================================================
# # EVENT HELPER
# # =========================================================

# def emit(
#     event_emitter,
#     stage,
#     event_type,
#     message,
#     metadata=None,
# ):

#     if event_emitter:

#         event_emitter.emit(
#             stage=stage,
#             event_type=event_type,
#             message=message,
#             metadata=metadata,
#         )

# def extract_clarification(
#     research_report: str,
# ):
#     marker = "## CLARIFICATION NEEDED"

#     if marker not in research_report:
#         return None

#     section = research_report.split(
#         marker,
#         1,
#     )[1]

#     # The model often writes the label on one line and the text on the
#     # next ("Question:" / blank / "What is ...?"), so collect every line
#     # until the next label instead of only reading the label's own line.
#     current = None
#     parts = {"question": [], "reason": []}

#     for line in section.splitlines():
#         stripped = line.strip()

#         if stripped.startswith("## "):
#             break

#         if stripped.startswith("Question:"):
#             current = "question"
#             stripped = stripped[len("Question:"):].strip()

#         elif stripped.startswith("Why:"):
#             current = "reason"
#             stripped = stripped[len("Why:"):].strip()

#         if current and stripped:
#             parts[current].append(stripped)

#     question = " ".join(parts["question"]).strip()
#     reason = " ".join(parts["reason"]).strip()

#     if not question:
#         return None

#     return {
#         "question": question,
#         "reason": reason,
#     }

# def extract_review_status(
#     review_report: str,
# ) -> str:
#     """Extract the reviewer's structured verdict."""

#     allowed_statuses = {
#         "APPROVED",
#         "NEEDS_ATTENTION",
#         "FAILED",
#     }

#     for line in review_report.splitlines():
#         stripped = line.strip()

#         if stripped.upper().startswith("REVIEW STATUS:"):
#             status = stripped.split(":", 1)[1].strip().upper()

#             if status in allowed_statuses:
#                 return status

#         if stripped.upper().startswith(
#             "FINAL RECOMMENDATION:"
#         ):
#             status = stripped.split(":", 1)[1].strip().upper()

#             if status in allowed_statuses:
#                 return status

#     # Fail closed: never treat an unparseable review as approved.
#     return "NEEDS_ATTENTION"

# # =========================================================
# # IMPLEMENTATION PLAN EXTRACTION
# # =========================================================

# def extract_implementation_plan(
#     research_report: str,
# ) -> str:

#     marker = "## IMPLEMENTATION PLAN"

#     if marker in research_report:

#         plan = research_report.split(
#             marker,
#             1
#         )[1]

#         # Stop at the next top-level markdown section.
#         next_section = plan.find("\n## ")

#         if next_section != -1:
#             plan = plan[:next_section]

#         plan = plan.strip()

#         if plan:
#             return (
#                 marker
#                 + "\n\n"
#                 + plan
#             )

#     # Fallback if the model did not follow the requested format.
#     return DIRECT_DEVELOPMENT_PLAN

# # =========================================================
# # RUN ONE STAGE WITH MODEL FALLBACK
# # =========================================================

# def run_stage_with_fallback(
#     *,
#     stage_name,
#     build_stage,
#     event_emitter,
#     workspace_id=None,
#     workspace_dir=None,
# ):

#     agent_key = STAGE_TO_AGENT.get(stage_name)

#     if (
#         agent_key
#         and workspace_dir
#         and not is_agent_active(workspace_dir, agent_key)
#     ):
#         skip_message = (
#             f"{AGENT_LABELS[agent_key]} is turned off, "
#             f"so the {stage_name} stage was skipped"
#         )

#         emit(event_emitter, stage_name, "stage_started", skip_message, {"skipped": True})
#         emit(
#             event_emitter,
#             stage_name,
#             "stage_completed",
#             skip_message,
#             {"model": "skipped", "skipped": True},
#         )

#         return {
#             "result": skipped_stage_result(stage_name),
#             "model": "skipped",
#         }

#     tracker = (
#         get_tracker(workspace_id, workspace_dir)
#         if workspace_id
#         else None
#     )

#     if tracker:
#         tracker.begin_stage(stage_name)

#     last_error = None

#     models = ordered_models(workspace_dir, GEMINI_MODELS)

#     for index, model in enumerate(models):

#         attempt = index + 1
#         total = len(models)

#         emit(
#             event_emitter,
#             stage_name,
#             "model_started",
#             f"Starting {stage_name} with {model}",
#             {
#                 "stage": stage_name,
#                 "model": model,
#                 "attempt": attempt,
#                 "total_attempts": total,
#             },
#         )

#         print("\n")
#         print("=" * 70)
#         print(
#             f"{stage_name.upper()} "
#             f"MODEL ATTEMPT {attempt}/{total}"
#         )
#         print(
#             f"Using: {model}"
#         )
#         print("=" * 70)

#         try:

#             crew = build_stage(
#                 model=model
#             )

#             # On model fallback, give the new model the
#             # actions already recorded by the tracker.
#             if tracker and index > 0:
#                 note = tracker.resume_note()

#                 if note:
#                     for crew_task in crew.tasks:
#                         crew_task.description += note

#             kickoff_started = _monotonic()

#             result = crew.kickoff()

#             usage = read_token_usage(crew, result)

#             emit(
#                 event_emitter,
#                 stage_name,
#                 "stage_completed",
#                 f"{stage_name} completed",
#                 {
#                     "model": model,
#                     "duration_seconds": round(_monotonic() - kickoff_started, 2),
#                     **usage,
#                 },
#             )

#             print(
#                 f"\n[{stage_name}] SUCCESS"
#             )

#             print(
#                 f"Model used: {model}"
#             )

#             return {
#                 "result": result,
#                 "model": model,
#             }

#         except Exception as error:

#             last_error = error

#             emit(
#                 event_emitter,
#                 stage_name,
#                 "model_failed",
#                 f"{stage_name} model failed: {model}",
#                 {
#                     "stage": stage_name,
#                     "model": model,
#                     "error": str(error),
#                 },
#             )

#             print("\n")
#             print("=" * 70)
#             print(
#                 f"{stage_name.upper()} MODEL FAILED"
#             )
#             print("=" * 70)

#             print(
#                 f"Model: {model}"
#             )

#             print(
#                 f"Error: {error}"
#             )

#             if is_fatal_stage_error(error):

#                 raise

#             if index + 1 >= total:

#                 break

#             # Give a rate-limited or overloaded API a moment first.
#             if is_llm_retryable_error(error):
#                 _sleep(3)

#             next_model = models[index + 1]

#             emit(
#                 event_emitter,
#                 stage_name,
#                 "model_fallback",
#                 (
#                     f"{stage_name} failed. "
#                     f"Continuing this stage with {next_model}"
#                 ),
#                 {
#                     "stage": stage_name,
#                     "from_model": model,
#                     "to_model": next_model,
#                 },
#             )

#             print(
#                 "\n[STAGE FALLBACK]"
#             )

#             print(
#                 f"{stage_name} will continue "
#                 f"with: {next_model}"
#             )

#     raise RuntimeError(
#         f"{stage_name} failed on all {len(models)} models. "
#         f"Last error: {str(last_error)[:240]}"
#     ) from last_error


# def run_optional_stage(*, fallback_report: str, **kwargs):
#     """
#     Same as run_stage_with_fallback, but a failure never stops the task.
#     Used for stages that only check the work (baseline tests, tests,
#     review) and for research. The run continues with a note instead.
#     """
#     try:
#         return run_stage_with_fallback(**kwargs)
#     except Exception as error:
#         stage_name = kwargs.get("stage_name")

#         emit(
#             kwargs.get("event_emitter"),
#             stage_name,
#             "model_failed",
#             f"{stage_name} could not be completed, continuing without it",
#             {
#                 "stage": stage_name,
#                 "model": "none",
#                 "error": str(error)[:300],
#             },
#         )

#         print(f"[{stage_name}] FAILED, continuing: {error}")

#         return {
#             "result": fallback_report.format(error=str(error)[:240]),
#             "model": "failed",
#         }


# def make_pr_title(user_request: str, max_length: int = 70) -> str:
#     """Create a short, single-line pull request title."""
#     short_task_title = " ".join(user_request.split())

#     prefix = "fix: "
#     available = max_length - len(prefix)

#     if len(short_task_title) > available:
#         short_task_title = short_task_title[:available - 3].rstrip() + "..."

#     return f"{prefix}{short_task_title}"


# def build_evidence_report(
#     *,
#     user_request: str,
#     changed_files: list[str],
#     baseline_test_report: str,
#     test_report: str,
#     final_test_report: str,
#     command_results: list[dict],
#     review_report: str,
#     confidence: str,
# ) -> str:
#     """Build the evidence report included in the pull request."""

#     files_text = (
#         "\n".join(f"- `{path}`" for path in changed_files)
#         if changed_files
#         else "- No changed files were reported."
#     )

#     commands_text = (
#         "\n".join(
#             f"- `{item.get('command', 'Unknown command')}` "
#             f"— exit code: {item.get('exit_code', 'unknown')}"
#             for item in command_results
#         )
#         if command_results
#         else "- No structured command results were recorded."
#     )

#     return f"""## Summary

# {user_request}

# ## Files Changed

# {files_text}

# ## Verification

# ### Before

# {baseline_test_report or "No baseline test report available."}

# ### After

# {test_report or "No post-change test report available."}

# ### Final

# {final_test_report or "No final verification report available."}

# ## Commands

# {commands_text}

# ## Review

# {review_report or "No review report available."}

# ## Confidence

# {confidence}

# ## Generated By

# Autonomous Software Engineer
# """

# def publish_approved_changes(
#     *,
#     repository: RepositoryManager,
#     repository_url: str,
#     user_request: str,
#     branch_name: str,
#     commit_sha: str,
#     baseline_test_report: str,
#     test_report: str,
#     final_test_report: str,
#     changed_files: list[str],
#     review_report: str,
#     command_results: list[dict] | None = None,
#     confidence: str = "Medium",
#     github_token: str | None = None,
# ) -> dict:
#     """
#     Publish changes only after the platform has approved the hunks
#     and final verification has passed.
#     """

#     if not final_test_report:
#         raise RuntimeError(
#             "Cannot publish changes without final verification."
#         )

#     owner, repo_name = parse_repository_url(repository_url)

#     token = github_token or get_github_token(repository_url)

#     github_client = GitHubClient(token=token)

#     default_branch = github_client.get_default_branch(
#         owner=owner,
#         repo=repo_name,
#     )

#     if branch_name in {"main", "master", default_branch}:
#         raise RuntimeError(
#             f"Refusing to publish from protected/default branch "
#             f"'{branch_name}'."
#         )

#     pr_title = make_pr_title(user_request)

#     evidence_report = build_evidence_report(
#         user_request=user_request,
#         changed_files=changed_files,
#         baseline_test_report=baseline_test_report,
#         test_report=test_report,
#         final_test_report=final_test_report,
#         command_results=command_results or [],
#         review_report=review_report,
#         confidence=confidence,
#     )

#     # Empty repository: the default branch does not exist on GitHub
#     # yet, and a pull request cannot target a missing branch.
#     if repository.ensure_remote_base_branch(
#         default_branch,
#         github_token=token,
#     ):
#         print(
#             f"[GIT] Created base branch '{default_branch}' "
#             f"on GitHub (repository was empty)."
#         )

#     # Push only this job's commit, on its own branch.
#     repository.publish_commit(commit_sha, branch_name, default_branch, github_token=token)

#     # Create the pull request after the branch has been pushed.
#     pull_request = github_client.create_pull_request(
#         owner=owner,
#         repo=repo_name,
#         title=pr_title,
#         body=evidence_report,
#         head=branch_name,
#         base=default_branch,
#     )

#     return {
#         "commit_sha": commit_sha,
#         "branch_name": branch_name,
#         "pr_url": pull_request["html_url"],
#         "pr_number": pull_request["number"],
#         "pr_title": pr_title,
#         "base_branch": default_branch,
#         "pr_additions": pull_request.get("additions"),
#         "pr_deletions": pull_request.get("deletions"),
#         "pr_files_changed": pull_request.get("changed_files"),
#         "evidence_report": evidence_report,
#     }

# def finalize_approved_changes(
#     *,
#     repository_url: str,
#     workspace_dir: str,
#     user_request: str,
#     job_id: str,
#     accepted_hunks: list[str],
#     github_token: str | None = None,
#     workspace_id: str | None = None,
#     event_emitter=None,
#     baseline_test_report: str = "",
#     previous_test_report: str = "",
#     review_report: str = "",
#     commit_sha: str | None = None,
#     final_test_report: str = "",
#     changed_files: list[str] | None = None,
#     on_commit=None,
# ) -> dict:
#     """Verify the approved workspace and publish its changes."""

#     from app.core.repository import RepositoryManager

#     workspace_id = workspace_id or job_id
#     repository = RepositoryManager(workspace_dir)

#     # A retry after the commit was made goes straight to publishing.
#     if not commit_sha:
#         changed_files = repository.get_changed_files()

#         if not changed_files:
#             return {"success": False, "error": "No approved changes remain in the workspace."}

#         # Board runs can sit on the default branch, so never commit there.
#         if repository.get_current_branch() in {"main", "master"}:
#             repository.create_branch(f"ase/{workspace_id}-{uuid.uuid4().hex[:8]}")

#         if SANDBOX_ENABLED:
#             final_result = run_stage_with_fallback(
#                 stage_name="final_verification",
#                 event_emitter=event_emitter,
#                 workspace_id=workspace_id,
#                 workspace_dir=workspace_dir,
#                 build_stage=lambda model: build_test_stage(
#                     workspace=workspace_dir,
#                     workspace_id=workspace_id,
#                     user_request=user_request,
#                     research_report="",
#                     developer_report=(
#                         "The user approved these hunks: "
#                         + ", ".join(accepted_hunks)
#                         + ". Run final verification only. Do not edit files."
#                     ),
#                     model=model,
#                     event_emitter=event_emitter,
#                     verification_phase="after_change",
#                 ),
#             )

#             final_test_report = str(final_result["result"])

#             # Do not publish when the tester reports a failure.
#             failure_markers = (
#                 "verification failed",
#                 "tests failed",
#                 "test suite failed",
#                 "exit code: 1",
#                 "exit code: 2",
#                 "could not run tests",
#                 "unable to run tests",
#             )

#             report_lower = final_test_report.lower()

#             if any(marker in report_lower for marker in failure_markers):
#                 return {
#                     "success": False,
#                     "error": (
#                         "Final verification did not pass. "
#                         "No pull request was created. "
#                         + final_test_report[:3000]
#                     ),
#                     "final_test_report": final_test_report,
#                 }

#         else:
#             final_test_report = (
#                 "NOT RUN: command execution is disabled on this server. "
#                 "These changes have not been tested."
#             )

#         commit_sha = repository.commit(make_pr_title(user_request))

#         if on_commit:
#             on_commit(commit_sha, final_test_report, changed_files)

#     published = publish_approved_changes(
#         repository=repository,
#         repository_url=repository_url,
#         user_request=user_request,
#         branch_name=f"ase/{job_id}-{commit_sha[:8]}",
#         commit_sha=commit_sha,
#         baseline_test_report=baseline_test_report,
#         test_report=previous_test_report,
#         final_test_report=final_test_report,
#         changed_files=changed_files,
#         review_report=review_report,
#         command_results=[],
#         confidence="Medium",
#         github_token=github_token,
#     )

#     return {
#         "success": True,
#         **published,
#         "final_test_report": final_test_report,
#         "changed_files": changed_files,
#         "review": review_report,
#         "confidence": "Medium",
#         "commands": [],
#         "baseline_tests": baseline_test_report,
#         "after_tests": final_test_report,
#     }

# # =========================================================
# # MAIN AUTONOMOUS PIPELINE
# # =========================================================

# # The stages run in this order. `start_stage` decides where a task
# # enters the pipeline; every stage before it is skipped.
# #
# #   research     full pipeline (baseline tests, Researcher, plan,
# #                Developer, Tester, Reviewer)   <- a Todo card
# #   development  Developer, Tester, Reviewer    <- "In development"
# #   testing      Tester, Reviewer               <- "Testing"
# #   review       Reviewer only                  <- "In review"
# PIPELINE_STAGES = ("research", "development", "testing", "review")

# # These entry points work on changes that already exist in the
# # workspace, so there must be something to test or review.
# STAGES_NEEDING_CHANGES = ("testing", "review")

# # Used when the Researcher did not run, so the Developer still gets
# # a plan section in its prompt.
# DIRECT_DEVELOPMENT_PLAN = (
#     "## IMPLEMENTATION PLAN\n\n"
#     "No separate research phase was run for this task. Explore the "
#     "repository yourself to find the relevant code, then make the "
#     "smallest correct change that completes the request."
# )


# def stage_enabled(stage: str, start_stage: str) -> bool:
#     """True when `stage` comes at or after the chosen entry point."""
#     return PIPELINE_STAGES.index(stage) >= PIPELINE_STAGES.index(start_stage)


# def run_autonomous_task(
#     repository_url: str,
#     user_request: str,
#     workspace_dir: str,
#     workspace_id: str = None,
#     event_emitter=None,
#     clone_repository: bool = True,
#     plan_approval_callback=None,
#     clarification_callback=None,
#     github_token: str | None = None,
#     start_stage: str = "research",
# ):

#     if start_stage not in PIPELINE_STAGES:
#         raise ValueError(
#             f"Unknown start stage '{start_stage}'. "
#             f"Use one of: {', '.join(PIPELINE_STAGES)}."
#         )

#     if clone_repository and start_stage != "research":
#         raise ValueError(
#             "A fresh clone has no changes yet, so it can only "
#             "start at the research stage."
#         )

#     repository = RepositoryManager(
#         workspace_dir
#     )

#     if workspace_id is None:
#         workspace_id = os.path.basename(workspace_dir)

#     print("\n")
#     print("=" * 70)
#     print("AUTONOMOUS SOFTWARE ENGINEER")
#     print("=" * 70)

#     print("\nRepository:")
#     print(repository_url)

#     print("\nTask:")
#     print(user_request)

#     print(f"\nStart stage: {start_stage}")

#     # =====================================================
#     # REPOSITORY PREPARATION
#     # =====================================================

#     if clone_repository:

#         emit(
#             event_emitter,
#             "repository",
#             "repository_prepare",
#             "Preparing repository workspace",
#         )

#         print(
#             "\nPreparing workspace..."
#         )

#         repository.clone(
#             repository_url,
#             github_token=github_token,
#         )

#         branch_name = (
#             f"ase/{workspace_id}"
#         )

#         repository.create_branch(
#             branch_name
#         )

#         emit(
#             event_emitter,
#             "repository",
#             "branch_created",
#             f"Created isolated branch {branch_name}",
#             {
#                 "branch": branch_name,
#             },
#         )

#         emit(
#             event_emitter,
#             "repository",
#             "repository_cloned",
#             "Repository cloned",
#             {
#                 "repository": repository_url,
#                 "workspace": workspace_dir,
#             },
#         )

#         print(
#             f"\nRepository cloned to:\n{workspace_dir}"
#         )

#     else:

#         emit(
#             event_emitter,
#             "repository",
#             "workspace_ready",
#             "Using existing IDE workspace",
#             {
#                 "workspace": workspace_dir,
#             },
#         )

#         branch_name = repository.get_current_branch()

#         # Never let the agent work directly on the default branch.
#         if branch_name in {"main", "master"}:
#             branch_name = repository.create_branch(
#                 f"ase/{workspace_id}-{uuid.uuid4().hex[:8]}"
#             )

#             emit(
#                 event_emitter,
#                 "repository",
#                 "branch_created",
#                 f"Created isolated branch {branch_name}",
#                 {
#                     "branch": branch_name,
#                 },
#             )

#         print(
#             f"\nUsing existing workspace:\n"
#             f"{workspace_dir}"
#         )

#     # =====================================================
#     # ENTRY CHECK
#     # =====================================================

#     if (
#         start_stage in STAGES_NEEDING_CHANGES
#         and not repository.get_changed_files()
#     ):
#         agent_name = "Tester" if start_stage == "testing" else "Reviewer"

#         raise RuntimeError(
#             f"There are no code changes in the workspace for the "
#             f"{agent_name} to work on. Move this task to "
#             f"In development so the Developer can make the changes "
#             f"first."
#         )

#     # =====================================================
#     # PIPELINE START
#     # =====================================================

#     emit(
#         event_emitter,
#         "pipeline",
#         "pipeline_started",
#         "Starting multi-agent software engineering pipeline",
#         {
#             "start_stage": start_stage,
#         },
#     )

#     # Placeholders for stages that do not run, so later stages and
#     # the final report always have something to read.
#     baseline_test_report = ""
#     research_report = (
#         "No research was done for this task. "
#         f"It started at the {start_stage} stage."
#     )
#     research_model = "skipped"
#     approved_plan = DIRECT_DEVELOPMENT_PLAN
#     developer_report = (
#         "The Developer did not run for this task. The changes "
#         "already in the workspace were made earlier."
#     )
#     developer_model = "skipped"
#     test_report = ""
#     tester_model = "skipped"

#     # =====================================================
#     # BASELINE TESTS + STAGE 1 — RESEARCH
#     # =====================================================

#     if stage_enabled("research", start_stage):

#         baseline_testing = run_optional_stage(
#             fallback_report=(
#                 "Baseline verification could not be completed "
#                 "({error}). Treat the baseline as unknown."
#             ),
#             stage_name="baseline_testing",
#             event_emitter=event_emitter,
#             workspace_id=workspace_id,
#             workspace_dir=workspace_dir,
#             build_stage=lambda model: build_test_stage(
#                 workspace=workspace_dir,
#                 workspace_id=workspace_id,
#                 user_request=user_request,
#                 research_report="",
#                 developer_report=(
#                     "This is the BASELINE verification. "
#                     "No implementation changes have been made."
#                 ),
#                 model=model,
#                 event_emitter=event_emitter,
#             ),
#         )

#         baseline_test_report = str(
#             baseline_testing["result"]
#         )

#         emit(
#             event_emitter,
#             "research",
#             "stage_started",
#             "Researcher stage started",
#         )

#         research = run_optional_stage(
#             fallback_report=(
#                 "No research report is available ({error}). Explore "
#                 "the repository yourself and implement the request."
#             ),
#             stage_name="research",
#             event_emitter=event_emitter,
#             workspace_id=workspace_id,
#             workspace_dir=workspace_dir,
#             build_stage=lambda model: build_research_stage(
#                 workspace=workspace_dir,
#                 workspace_id=workspace_id,
#                 user_request=user_request,
#                 model=model,
#                 event_emitter=event_emitter,
#             ),
#         )

#         research_report = str(
#             research["result"]
#         )

#         clarification = extract_clarification(
#             research_report
#         )

#         if clarification:
#             emit(
#                 event_emitter,
#                 "research",
#                 "clarification_needed",
#                 "The agent needs clarification before implementation",
#                 {
#                     "question": clarification["question"],
#                     "reason": clarification["reason"],
#                 },
#             )

#             if clarification_callback is None:
#                 raise RuntimeError(
#                     "Task requires clarification."
#                 )

#             user_answer = (
#                 clarification_callback(
#                     clarification
#                 )
#             )

#             if not user_answer:
#                 raise RuntimeError(
#                     "Clarification was cancelled."
#                 )

#             user_request = (
#                 user_request
#                 + "\n\nUser clarification:\n"
#                 + user_answer
#             )

#             # Re-run research with the answer, so the plan is based
#             # on it and not on the "clarification needed" report.
#             research = run_optional_stage(
#                 fallback_report=(
#                     "No research report is available ({error}). "
#                     "Explore the repository yourself and implement "
#                     "the request."
#                 ),
#                 stage_name="research",
#                 event_emitter=event_emitter,
#                 workspace_id=workspace_id,
#                 workspace_dir=workspace_dir,
#                 build_stage=lambda model: build_research_stage(
#                     workspace=workspace_dir,
#                     workspace_id=workspace_id,
#                     user_request=user_request,
#                     model=model,
#                     event_emitter=event_emitter,
#                 ),
#             )

#             research_report = str(
#                 research["result"]
#             )

#         research_model = research["model"]

#         # -------------------------------------------------
#         # Implementation plan + approval gate
#         # -------------------------------------------------

#         implementation_plan = extract_implementation_plan(
#             research_report
#         )

#         emit(
#             event_emitter,
#             "research",
#             "stage_checkpoint",
#             "Research completed and checkpoint saved",
#             {
#                 "model": research_model,
#             },
#         )

#         emit(
#             event_emitter,
#             "planning",
#             "plan_ready",
#             "Implementation plan is ready for approval",
#             {
#                 "model": research_model,
#                 "plan": implementation_plan,
#             },
#         )

#         approved_plan = implementation_plan

#         if plan_approval_callback is not None:

#             emit(
#                 event_emitter,
#                 "planning",
#                 "plan_waiting",
#                 "Waiting for user approval of the implementation plan",
#                 {
#                     "plan": implementation_plan,
#                 },
#             )

#             approved_plan = plan_approval_callback(
#                 implementation_plan
#             )

#             if not approved_plan:
#                 raise RuntimeError(
#                     "Implementation plan approval was cancelled."
#                 )

#             emit(
#                 event_emitter,
#                 "planning",
#                 "plan_approved",
#                 "Implementation plan approved by user",
#                 {
#                     "plan": approved_plan,
#                 },
#             )

#     # =====================================================
#     # STAGE 2 — DEVELOPMENT
#     # =====================================================

#     if stage_enabled("development", start_stage):

#         emit(
#             event_emitter,
#             "development",
#             "stage_started",
#             "Developer stage started",
#         )

#         development = run_stage_with_fallback(
#             stage_name="development",
#             event_emitter=event_emitter,
#             workspace_id=workspace_id,
#             workspace_dir=workspace_dir,
#             build_stage=lambda model: build_development_stage(
#                 workspace=workspace_dir,
#                 workspace_id=workspace_id,
#                 user_request=user_request,
#                 research_report=research_report,
#                 approved_plan=approved_plan,
#                 model=model,
#                 event_emitter=event_emitter,
#             ),
#         )

#         developer_report = str(
#             development["result"]
#         )

#         developer_model = development["model"]

#         emit(
#             event_emitter,
#             "development",
#             "stage_checkpoint",
#             "Development completed and checkpoint saved",
#             {
#                 "model": developer_model,
#             },
#         )

#     # =====================================================
#     # STAGE 3 — TESTING
#     # =====================================================

#     if stage_enabled("testing", start_stage):

#         emit(
#             event_emitter,
#             "testing",
#             "stage_started",
#             "Tester stage started",
#         )

#         testing = run_optional_stage(
#             fallback_report=(
#                 "Testing could not be completed ({error}). The changes "
#                 "were NOT verified automatically. Please check them "
#                 "manually."
#             ),
#             stage_name="testing",
#             event_emitter=event_emitter,
#             workspace_id=workspace_id,
#             workspace_dir=workspace_dir,
#             build_stage=lambda model: build_test_stage(
#                 workspace=workspace_dir,
#                 workspace_id=workspace_id,
#                 user_request=user_request,
#                 research_report=research_report,
#                 developer_report=developer_report,
#                 model=model,
#                 event_emitter=event_emitter,
#             ),
#         )

#         test_report = str(
#             testing["result"]
#         )

#         tester_model = testing["model"]

#         emit(
#             event_emitter,
#             "testing",
#             "stage_checkpoint",
#             "Testing completed and checkpoint saved",
#             {
#                 "model": tester_model,
#             },
#         )

#     # =====================================================
#     # STAGE 4 — REVIEW (always runs: every entry point ends here)
#     # =====================================================

#     emit(
#         event_emitter,
#         "review",
#         "stage_started",
#         "Reviewer stage started",
#     )

#     review = run_optional_stage(
#         fallback_report=(
#             "REVIEW STATUS: NEEDS_ATTENTION\n\n"
#             "The automated review could not be completed ({error}). "
#             "Please review the changes manually."
#         ),
#         stage_name="review",
#         event_emitter=event_emitter,
#         workspace_id=workspace_id,
#         workspace_dir=workspace_dir,
#         build_stage=lambda model: build_review_stage(
#             workspace=workspace_dir,
#             workspace_id=workspace_id,
#             user_request=user_request,
#             research_report=research_report,
#             developer_report=developer_report,
#             test_report=test_report,
#             model=model,
#             event_emitter=event_emitter,
#         ),
#     )

#     review_report = str(
#         review["result"]
#     )

#     reviewer_model = review["model"]

#     review_status = extract_review_status(
#         review_report
#     )

#     emit(
#         event_emitter,
#         "review",
#         "stage_checkpoint",
#         "Review completed and checkpoint saved",
#         {
#             "model": reviewer_model,
#             "review_status": review_status,
#         },
#     )

#     # =====================================================
#     # GIT REVIEW
#     # =====================================================

#     emit(
#         event_emitter,
#         "review",
#         "review_started",
#         "Reviewing final workspace changes",
#     )

#     # Capture the complete patch before any reset or cleanup.
#     patch = repository.capture_review_patch()

#     # Parse the patch into individual reviewable hunks.
#     hunks = parse_diff(patch)

#     diff = repository.get_diff()

#     changed_files = (
#         repository.get_changed_files()
#     )

#     emit(
#         event_emitter,
#         "review",
#         "review_completed",
#         "Final workspace review completed",
#         {
#             "diff_size": len(diff),
#             "changed_files": len(changed_files),
#         },
#     )

#     # =====================================================
#     # PIPELINE COMPLETE
#     # =====================================================

#     emit(
#         event_emitter,
#         "review",
#         "awaiting_hunk_review",
#         "Agent work and initial review completed. Waiting for user approval.",
#         {
#             "research_model": research_model,
#             "developer_model": developer_model,
#             "tester_model": tester_model,
#             "reviewer_model": reviewer_model,
#             "review_status": review_status,
#             "hunk_count": len(hunks),
#         },
#     )

#     output = (
#         "## 🔍 Research report\n\n" + research_report
#         + "\n\n---\n\n## 🛠️ Developer report\n\n" + developer_report
#         + "\n\n---\n\n## 🧪 Test report\n\n" + test_report
#         + "\n\n---\n\n## ✅ Review report\n\n" + review_report
#     )

#     return {
#         "success": True,
#         "status": "awaiting_hunk_review",
#         "message": "Waiting for the user to approve code changes.",
#         "start_stage": start_stage,

#         # Repository review
#         "diff": diff,
#         "changed_files": changed_files,
#         "review_patch": patch,
#         "hunks": [
#             {
#                 "id": hunk.id,
#                 "file_path": hunk.file_path,
#                 "header": hunk.header,
#                 "content": hunk.content,
#             }
#             for hunk in hunks
#         ],

#         # Review verdict and evidence for the approval stage
#         "review_status": review_status,
#         "review_report": review_report,

#         # Existing agent-generated reports
#         "research_report": research_report,
#         "developer_report": developer_report,
#         "baseline_test_report": baseline_test_report,
#         "test_report": test_report,

#         # Models used
#         "models": {
#             "research": research_model,
#             "developer": developer_model,
#             "tester": tester_model,
#             "reviewer": reviewer_model,
#         },
#         "repository_url": repository_url,
#         "workspace_dir": workspace_dir,
#         "branch_name": branch_name,
#         "user_request": user_request,
#     }

from app.config import GEMINI_MODELS
from app.core.repository import RepositoryManager
import os
import uuid
from app.core.diff_review import parse_diff
from app.core.snapshot import safe_snapshot

from app.crew.crew import (
    build_research_stage,
    build_development_stage,
    build_test_stage,
    build_review_stage,
)

from datetime import datetime, timezone

from app.integrations.github import (
    GitHubClient,
    parse_repository_url,
    get_github_token,
)

from app.core.progress import get_tracker

from app.crew.agent_settings import (
    AGENT_LABELS,
    STAGE_TO_AGENT,
    is_agent_active,
    skipped_stage_result,
    ordered_models,
)

from time import monotonic as _monotonic
from time import monotonic as _monotonic
from time import sleep as _sleep
from app.core.usage_cost import read_token_usage

# =========================================================
# LLM ERROR DETECTION
# =========================================================

def is_llm_retryable_error(error: Exception) -> bool:

    message = str(error).lower()

    retryable_errors = [
        "429",
        "resource_exhausted",
        "quota exceeded",
        "rate limit",
        "too many requests",

        "503",
        "service unavailable",
        "unavailable",
        "currently experiencing high demand",
        "spikes in demand are usually temporary",

        "invalid response from llm call",
        "none or empty",
        "requests ending with a model turn",
    ]

    return any(
        error_text in message
        for error_text in retryable_errors
    )

def is_fatal_stage_error(error: Exception) -> bool:
    """
    Errors that no other model can fix (a bad API key). Every
    other error (rate limits, overload, a model that does not exist,
    an empty answer, a crashed tool) just moves the stage on to the
    next model instead of failing the whole task.
    """
    message = str(error).lower()

    return any(
        text in message
        for text in (
            "api key not valid",
            "api_key_invalid",
            "invalid api key",
            "incorrect api key",
        )
    )

# =========================================================
# EVENT HELPER
# =========================================================

def emit(
    event_emitter,
    stage,
    event_type,
    message,
    metadata=None,
):

    if event_emitter:

        event_emitter.emit(
            stage=stage,
            event_type=event_type,
            message=message,
            metadata=metadata,
        )

def extract_clarification(
    research_report: str,
):
    marker = "## CLARIFICATION NEEDED"

    if marker not in research_report:
        return None

    section = research_report.split(
        marker,
        1,
    )[1]

    # The model often writes the label on one line and the text on the
    # next ("Question:" / blank / "What is ...?"), so collect every line
    # until the next label instead of only reading the label's own line.
    current = None
    parts = {"question": [], "reason": []}

    for line in section.splitlines():
        stripped = line.strip()

        if stripped.startswith("## "):
            break

        if stripped.startswith("Question:"):
            current = "question"
            stripped = stripped[len("Question:"):].strip()

        elif stripped.startswith("Why:"):
            current = "reason"
            stripped = stripped[len("Why:"):].strip()

        if current and stripped:
            parts[current].append(stripped)

    question = " ".join(parts["question"]).strip()
    reason = " ".join(parts["reason"]).strip()

    if not question:
        return None

    return {
        "question": question,
        "reason": reason,
    }

def extract_review_status(
    review_report: str,
) -> str:
    """Extract the reviewer's structured verdict."""

    allowed_statuses = {
        "APPROVED",
        "NEEDS_ATTENTION",
        "FAILED",
    }

    for line in review_report.splitlines():
        stripped = line.strip()

        if stripped.upper().startswith("REVIEW STATUS:"):
            status = stripped.split(":", 1)[1].strip().upper()

            if status in allowed_statuses:
                return status

        if stripped.upper().startswith(
            "FINAL RECOMMENDATION:"
        ):
            status = stripped.split(":", 1)[1].strip().upper()

            if status in allowed_statuses:
                return status

    # Fail closed: never treat an unparseable review as approved.
    return "NEEDS_ATTENTION"

# =========================================================
# IMPLEMENTATION PLAN EXTRACTION
# =========================================================

def extract_implementation_plan(
    research_report: str,
) -> str:

    marker = "## IMPLEMENTATION PLAN"

    if marker in research_report:

        plan = research_report.split(
            marker,
            1
        )[1]

        # Stop at the next top-level markdown section.
        next_section = plan.find("\n## ")

        if next_section != -1:
            plan = plan[:next_section]

        plan = plan.strip()

        if plan:
            return (
                marker
                + "\n\n"
                + plan
            )

    # Fallback if the model did not follow the requested format.
    return DIRECT_DEVELOPMENT_PLAN

# =========================================================
# RUN ONE STAGE WITH MODEL FALLBACK
# =========================================================

def run_stage_with_fallback(
    *,
    stage_name,
    build_stage,
    event_emitter,
    workspace_id=None,
    workspace_dir=None,
):

    agent_key = STAGE_TO_AGENT.get(stage_name)

    if (
        agent_key
        and workspace_dir
        and not is_agent_active(workspace_dir, agent_key)
    ):
        skip_message = (
            f"{AGENT_LABELS[agent_key]} is turned off, "
            f"so the {stage_name} stage was skipped"
        )

        emit(event_emitter, stage_name, "stage_started", skip_message, {"skipped": True})
        emit(
            event_emitter,
            stage_name,
            "stage_completed",
            skip_message,
            {"model": "skipped", "skipped": True},
        )

        return {
            "result": skipped_stage_result(stage_name),
            "model": "skipped",
        }

    tracker = (
        get_tracker(workspace_id, workspace_dir)
        if workspace_id
        else None
    )

    if tracker:
        tracker.begin_stage(stage_name)

    last_error = None

    models = ordered_models(workspace_dir, GEMINI_MODELS)

    for index, model in enumerate(models):

        attempt = index + 1
        total = len(models)

        emit(
            event_emitter,
            stage_name,
            "model_started",
            f"Starting {stage_name} with {model}",
            {
                "stage": stage_name,
                "model": model,
                "attempt": attempt,
                "total_attempts": total,
            },
        )

        print("\n")
        print("=" * 70)
        print(
            f"{stage_name.upper()} "
            f"MODEL ATTEMPT {attempt}/{total}"
        )
        print(
            f"Using: {model}"
        )
        print("=" * 70)

        try:

            crew = build_stage(
                model=model
            )

            # On model fallback, give the new model the
            # actions already recorded by the tracker.
            if tracker and index > 0:
                note = tracker.resume_note()

                if note:
                    for crew_task in crew.tasks:
                        crew_task.description += note

            kickoff_started = _monotonic()

            result = crew.kickoff()

            usage = read_token_usage(crew, result)

            emit(
                event_emitter,
                stage_name,
                "stage_completed",
                f"{stage_name} completed",
                {
                    "model": model,
                    "duration_seconds": round(_monotonic() - kickoff_started, 2),
                    **usage,
                },
            )

            print(
                f"\n[{stage_name}] SUCCESS"
            )

            print(
                f"Model used: {model}"
            )

            return {
                "result": result,
                "model": model,
            }

        except Exception as error:

            last_error = error

            emit(
                event_emitter,
                stage_name,
                "model_failed",
                f"{stage_name} model failed: {model}",
                {
                    "stage": stage_name,
                    "model": model,
                    "error": str(error),
                },
            )

            print("\n")
            print("=" * 70)
            print(
                f"{stage_name.upper()} MODEL FAILED"
            )
            print("=" * 70)

            print(
                f"Model: {model}"
            )

            print(
                f"Error: {error}"
            )

            if is_fatal_stage_error(error):

                raise

            if index + 1 >= total:

                break

            # Give a rate-limited or overloaded API a moment first.
            if is_llm_retryable_error(error):
                _sleep(3)

            next_model = models[index + 1]

            emit(
                event_emitter,
                stage_name,
                "model_fallback",
                (
                    f"{stage_name} failed. "
                    f"Continuing this stage with {next_model}"
                ),
                {
                    "stage": stage_name,
                    "from_model": model,
                    "to_model": next_model,
                },
            )

            print(
                "\n[STAGE FALLBACK]"
            )

            print(
                f"{stage_name} will continue "
                f"with: {next_model}"
            )

    raise RuntimeError(
        f"{stage_name} failed on all {len(models)} models. "
        f"Last error: {str(last_error)[:240]}"
    ) from last_error


def run_optional_stage(*, fallback_report: str, **kwargs):
    """
    Same as run_stage_with_fallback, but a failure never stops the task.
    Used for stages that only check the work (baseline tests, tests,
    review) and for research. The run continues with a note instead.
    """
    try:
        return run_stage_with_fallback(**kwargs)
    except Exception as error:
        stage_name = kwargs.get("stage_name")

        emit(
            kwargs.get("event_emitter"),
            stage_name,
            "model_failed",
            f"{stage_name} could not be completed, continuing without it",
            {
                "stage": stage_name,
                "model": "none",
                "error": str(error)[:300],
            },
        )

        print(f"[{stage_name}] FAILED, continuing: {error}")

        return {
            "result": fallback_report.format(error=str(error)[:240]),
            "model": "failed",
        }


def make_pr_title(user_request: str, max_length: int = 70) -> str:
    """Create a short, single-line pull request title."""
    short_task_title = " ".join(user_request.split())

    prefix = "fix: "
    available = max_length - len(prefix)

    if len(short_task_title) > available:
        short_task_title = short_task_title[:available - 3].rstrip() + "..."

    return f"{prefix}{short_task_title}"


def build_evidence_report(
    *,
    user_request: str,
    changed_files: list[str],
    baseline_test_report: str,
    test_report: str,
    final_test_report: str,
    command_results: list[dict],
    review_report: str,
    confidence: str,
) -> str:
    """Build the evidence report included in the pull request."""

    files_text = (
        "\n".join(f"- `{path}`" for path in changed_files)
        if changed_files
        else "- No changed files were reported."
    )

    commands_text = (
        "\n".join(
            f"- `{item.get('command', 'Unknown command')}` "
            f"— exit code: {item.get('exit_code', 'unknown')}"
            for item in command_results
        )
        if command_results
        else "- No structured command results were recorded."
    )

    return f"""## Summary

{user_request}

## Files Changed

{files_text}

## Verification

### Before

{baseline_test_report or "No baseline test report available."}

### After

{test_report or "No post-change test report available."}

### Final

{final_test_report or "No final verification report available."}

## Commands

{commands_text}

## Review

{review_report or "No review report available."}

## Confidence

{confidence}

## Generated By

Autonomous Software Engineer
"""

def publish_approved_changes(
    *,
    repository: RepositoryManager,
    repository_url: str,
    user_request: str,
    branch_name: str,
    commit_sha: str,
    baseline_test_report: str,
    test_report: str,
    final_test_report: str,
    changed_files: list[str],
    review_report: str,
    command_results: list[dict] | None = None,
    confidence: str = "Medium",
    github_token: str | None = None,
) -> dict:
    """
    Publish changes only after the platform has approved the hunks
    and final verification has passed.
    """

    if not final_test_report:
        raise RuntimeError(
            "Cannot publish changes without final verification."
        )

    owner, repo_name = parse_repository_url(repository_url)

    token = github_token or get_github_token(repository_url)

    github_client = GitHubClient(token=token)

    default_branch = github_client.get_default_branch(
        owner=owner,
        repo=repo_name,
    )

    if branch_name in {"main", "master", default_branch}:
        raise RuntimeError(
            f"Refusing to publish from protected/default branch "
            f"'{branch_name}'."
        )

    pr_title = make_pr_title(user_request)

    evidence_report = build_evidence_report(
        user_request=user_request,
        changed_files=changed_files,
        baseline_test_report=baseline_test_report,
        test_report=test_report,
        final_test_report=final_test_report,
        command_results=command_results or [],
        review_report=review_report,
        confidence=confidence,
    )

    # Empty repository: the default branch does not exist on GitHub
    # yet, and a pull request cannot target a missing branch.
    if repository.ensure_remote_base_branch(
        default_branch,
        github_token=token,
    ):
        print(
            f"[GIT] Created base branch '{default_branch}' "
            f"on GitHub (repository was empty)."
        )

    # Push only this job's commit, on its own branch.
    repository.publish_commit(commit_sha, branch_name, default_branch, github_token=token)

    # Create the pull request after the branch has been pushed.
    pull_request = github_client.create_pull_request(
        owner=owner,
        repo=repo_name,
        title=pr_title,
        body=evidence_report,
        head=branch_name,
        base=default_branch,
    )

    return {
        "commit_sha": commit_sha,
        "branch_name": branch_name,
        "pr_url": pull_request["html_url"],
        "pr_number": pull_request["number"],
        "pr_title": pr_title,
        "base_branch": default_branch,
        "pr_additions": pull_request.get("additions"),
        "pr_deletions": pull_request.get("deletions"),
        "pr_files_changed": pull_request.get("changed_files"),
        "evidence_report": evidence_report,
    }

def finalize_approved_changes(
    *,
    repository_url: str,
    workspace_dir: str,
    user_request: str,
    job_id: str,
    accepted_hunks: list[str],
    github_token: str | None = None,
    workspace_id: str | None = None,
    event_emitter=None,
    baseline_test_report: str = "",
    previous_test_report: str = "",
    review_report: str = "",
    commit_sha: str | None = None,
    final_test_report: str = "",
    changed_files: list[str] | None = None,
    on_commit=None,
) -> dict:
    """Verify the approved workspace and publish its changes."""

    from app.core.repository import RepositoryManager

    workspace_id = workspace_id or job_id
    repository = RepositoryManager(workspace_dir)

    # A retry after the commit was made goes straight to publishing.
    if not commit_sha:
        changed_files = repository.get_changed_files()

        if not changed_files:
            return {"success": False, "error": "No approved changes remain in the workspace."}

        # Board runs can sit on the default branch, so never commit there.
        if repository.get_current_branch() in {"main", "master"}:
            repository.create_branch(f"ase/{workspace_id}-{uuid.uuid4().hex[:8]}")

        final_result = run_stage_with_fallback(
            stage_name="final_verification",
            event_emitter=event_emitter,
            workspace_id=workspace_id,
            workspace_dir=workspace_dir,
            build_stage=lambda model: build_test_stage(
                workspace=workspace_dir,
                workspace_id=workspace_id,
                user_request=user_request,
                research_report="",
                developer_report=(
                    "The user approved these hunks: "
                    + ", ".join(accepted_hunks)
                    + ". Run final verification only. Do not edit files."
                ),
                model=model,
                event_emitter=event_emitter,
                verification_phase="after_change",
            ),
        )

        final_test_report = str(final_result["result"])

        # Do not publish when the tester reports a failure.
        failure_markers = (
            "verification failed",
            "tests failed",
            "test suite failed",
            "exit code: 1",
            "exit code: 2",
            "could not run tests",
            "unable to run tests",
        )

        report_lower = final_test_report.lower()

        if any(marker in report_lower for marker in failure_markers):
            return {
                "success": False,
                "error": (
                    "Final verification did not pass. "
                    "No pull request was created. "
                    + final_test_report[:3000]
                ),
                "final_test_report": final_test_report,
            }

        commit_sha = repository.commit(make_pr_title(user_request))

        if on_commit:
            on_commit(commit_sha, final_test_report, changed_files)

    published = publish_approved_changes(
        repository=repository,
        repository_url=repository_url,
        user_request=user_request,
        branch_name=f"ase/{job_id}-{commit_sha[:8]}",
        commit_sha=commit_sha,
        baseline_test_report=baseline_test_report,
        test_report=previous_test_report,
        final_test_report=final_test_report,
        changed_files=changed_files,
        review_report=review_report,
        command_results=[],
        confidence="Medium",
        github_token=github_token,
    )

    return {
        "success": True,
        **published,
        "final_test_report": final_test_report,
        "changed_files": changed_files,
        "review": review_report,
        "confidence": "Medium",
        "commands": [],
        "baseline_tests": baseline_test_report,
        "after_tests": final_test_report,
    }

# =========================================================
# MAIN AUTONOMOUS PIPELINE
# =========================================================

# The stages run in this order. `start_stage` decides where a task
# enters the pipeline; every stage before it is skipped.
#
#   research     full pipeline (baseline tests, Researcher, plan,
#                Developer, Tester, Reviewer)   <- a Todo card
#   development  Developer, Tester, Reviewer    <- "In development"
#   testing      Tester, Reviewer               <- "Testing"
#   review       Reviewer only                  <- "In review"
PIPELINE_STAGES = ("research", "development", "testing", "review")

# These entry points work on changes that already exist in the
# workspace, so there must be something to test or review.
STAGES_NEEDING_CHANGES = ("testing", "review")

# Used when the Researcher did not run, so the Developer still gets
# a plan section in its prompt.
DIRECT_DEVELOPMENT_PLAN = (
    "## IMPLEMENTATION PLAN\n\n"
    "No separate research phase was run for this task. Explore the "
    "repository yourself to find the relevant code, then make the "
    "smallest correct change that completes the request."
)


def stage_enabled(stage: str, start_stage: str) -> bool:
    """True when `stage` comes at or after the chosen entry point."""
    return PIPELINE_STAGES.index(stage) >= PIPELINE_STAGES.index(start_stage)


def run_autonomous_task(
    repository_url: str,
    user_request: str,
    workspace_dir: str,
    workspace_id: str = None,
    event_emitter=None,
    clone_repository: bool = True,
    plan_approval_callback=None,
    clarification_callback=None,
    github_token: str | None = None,
    start_stage: str = "research",
):

    if start_stage not in PIPELINE_STAGES:
        raise ValueError(
            f"Unknown start stage '{start_stage}'. "
            f"Use one of: {', '.join(PIPELINE_STAGES)}."
        )

    if clone_repository and start_stage != "research":
        raise ValueError(
            "A fresh clone has no changes yet, so it can only "
            "start at the research stage."
        )

    repository = RepositoryManager(
        workspace_dir
    )

    if workspace_id is None:
        workspace_id = os.path.basename(workspace_dir)

    print("\n")
    print("=" * 70)
    print("AUTONOMOUS SOFTWARE ENGINEER")
    print("=" * 70)

    print("\nRepository:")
    print(repository_url)

    print("\nTask:")
    print(user_request)

    print(f"\nStart stage: {start_stage}")

    # =====================================================
    # REPOSITORY PREPARATION
    # =====================================================

    if clone_repository:

        emit(
            event_emitter,
            "repository",
            "repository_prepare",
            "Preparing repository workspace",
        )

        print(
            "\nPreparing workspace..."
        )

        repository.clone(
            repository_url,
            github_token=github_token,
        )

        branch_name = (
            f"ase/{workspace_id}"
        )

        repository.create_branch(
            branch_name
        )

        emit(
            event_emitter,
            "repository",
            "branch_created",
            f"Created isolated branch {branch_name}",
            {
                "branch": branch_name,
            },
        )

        emit(
            event_emitter,
            "repository",
            "repository_cloned",
            "Repository cloned",
            {
                "repository": repository_url,
                "workspace": workspace_dir,
            },
        )

        print(
            f"\nRepository cloned to:\n{workspace_dir}"
        )

    else:

        emit(
            event_emitter,
            "repository",
            "workspace_ready",
            "Using existing IDE workspace",
            {
                "workspace": workspace_dir,
            },
        )

        branch_name = repository.get_current_branch()

        # Never let the agent work directly on the default branch.
        if branch_name in {"main", "master"}:
            branch_name = repository.create_branch(
                f"ase/{workspace_id}-{uuid.uuid4().hex[:8]}"
            )

            emit(
                event_emitter,
                "repository",
                "branch_created",
                f"Created isolated branch {branch_name}",
                {
                    "branch": branch_name,
                },
            )

        print(
            f"\nUsing existing workspace:\n"
            f"{workspace_dir}"
        )

    # =====================================================
    # ENTRY CHECK
    # =====================================================

    if (
        start_stage in STAGES_NEEDING_CHANGES
        and not repository.get_changed_files()
    ):
        agent_name = "Tester" if start_stage == "testing" else "Reviewer"

        raise RuntimeError(
            f"There are no code changes in the workspace for the "
            f"{agent_name} to work on. Move this task to "
            f"In development so the Developer can make the changes "
            f"first."
        )

    # =====================================================
    # PIPELINE START
    # =====================================================

    emit(
        event_emitter,
        "pipeline",
        "pipeline_started",
        "Starting multi-agent software engineering pipeline",
        {
            "start_stage": start_stage,
        },
    )

    # Placeholders for stages that do not run, so later stages and
    # the final report always have something to read.
    baseline_test_report = ""
    research_report = (
        "No research was done for this task. "
        f"It started at the {start_stage} stage."
    )
    research_model = "skipped"
    approved_plan = DIRECT_DEVELOPMENT_PLAN
    developer_report = (
        "The Developer did not run for this task. The changes "
        "already in the workspace were made earlier."
    )
    developer_model = "skipped"
    test_report = ""
    tester_model = "skipped"

    # =====================================================
    # BASELINE TESTS + STAGE 1 — RESEARCH
    # =====================================================

    if stage_enabled("research", start_stage):

        baseline_testing = run_optional_stage(
            fallback_report=(
                "Baseline verification could not be completed "
                "({error}). Treat the baseline as unknown."
            ),
            stage_name="baseline_testing",
            event_emitter=event_emitter,
            workspace_id=workspace_id,
            workspace_dir=workspace_dir,
            build_stage=lambda model: build_test_stage(
                workspace=workspace_dir,
                workspace_id=workspace_id,
                user_request=user_request,
                research_report="",
                developer_report=(
                    "This is the BASELINE verification. "
                    "No implementation changes have been made."
                ),
                model=model,
                event_emitter=event_emitter,
            ),
        )

        baseline_test_report = str(
            baseline_testing["result"]
        )

        emit(
            event_emitter,
            "research",
            "stage_started",
            "Researcher stage started",
        )

        research = run_optional_stage(
            fallback_report=(
                "No research report is available ({error}). Explore "
                "the repository yourself and implement the request."
            ),
            stage_name="research",
            event_emitter=event_emitter,
            workspace_id=workspace_id,
            workspace_dir=workspace_dir,
            build_stage=lambda model: build_research_stage(
                workspace=workspace_dir,
                workspace_id=workspace_id,
                user_request=user_request,
                model=model,
                event_emitter=event_emitter,
            ),
        )

        research_report = str(
            research["result"]
        )

        clarification = extract_clarification(
            research_report
        )

        if clarification:
            emit(
                event_emitter,
                "research",
                "clarification_needed",
                "The agent needs clarification before implementation",
                {
                    "question": clarification["question"],
                    "reason": clarification["reason"],
                },
            )

            if clarification_callback is None:
                raise RuntimeError(
                    "Task requires clarification."
                )

            user_answer = (
                clarification_callback(
                    clarification
                )
            )

            if not user_answer:
                raise RuntimeError(
                    "Clarification was cancelled."
                )

            user_request = (
                user_request
                + "\n\nUser clarification:\n"
                + user_answer
            )

            # Re-run research with the answer, so the plan is based
            # on it and not on the "clarification needed" report.
            research = run_optional_stage(
                fallback_report=(
                    "No research report is available ({error}). "
                    "Explore the repository yourself and implement "
                    "the request."
                ),
                stage_name="research",
                event_emitter=event_emitter,
                workspace_id=workspace_id,
                workspace_dir=workspace_dir,
                build_stage=lambda model: build_research_stage(
                    workspace=workspace_dir,
                    workspace_id=workspace_id,
                    user_request=user_request,
                    model=model,
                    event_emitter=event_emitter,
                ),
            )

            research_report = str(
                research["result"]
            )

        research_model = research["model"]

        # -------------------------------------------------
        # Implementation plan + approval gate
        # -------------------------------------------------

        implementation_plan = extract_implementation_plan(
            research_report
        )

        emit(
            event_emitter,
            "research",
            "stage_checkpoint",
            "Research completed and checkpoint saved",
            {
                "model": research_model,
            },
        )

        emit(
            event_emitter,
            "planning",
            "plan_ready",
            "Implementation plan is ready for approval",
            {
                "model": research_model,
                "plan": implementation_plan,
            },
        )

        approved_plan = implementation_plan

        if plan_approval_callback is not None:

            emit(
                event_emitter,
                "planning",
                "plan_waiting",
                "Waiting for user approval of the implementation plan",
                {
                    "plan": implementation_plan,
                },
            )

            approved_plan = plan_approval_callback(
                implementation_plan
            )

            if not approved_plan:
                raise RuntimeError(
                    "Implementation plan approval was cancelled."
                )

            emit(
                event_emitter,
                "planning",
                "plan_approved",
                "Implementation plan approved by user",
                {
                    "plan": approved_plan,
                },
            )

    # =====================================================
    # STAGE 2 — DEVELOPMENT
    # =====================================================

    if stage_enabled("development", start_stage):

        emit(
            event_emitter,
            "development",
            "stage_started",
            "Developer stage started",
        )

        before_development = safe_snapshot(workspace_dir)

        development = run_stage_with_fallback(
            stage_name="development",
            event_emitter=event_emitter,
            workspace_id=workspace_id,
            workspace_dir=workspace_dir,
            build_stage=lambda model: build_development_stage(
                workspace=workspace_dir,
                workspace_id=workspace_id,
                user_request=user_request,
                research_report=research_report,
                approved_plan=approved_plan,
                model=model,
                event_emitter=event_emitter,
            ),
        )

        developer_report = str(
            development["result"]
        )

        developer_model = development["model"]

        # The model sometimes reports success without writing anything.
        # If the files are unchanged, ask it once more.
        if (
            developer_model != "skipped"
            and before_development is not None
            and safe_snapshot(workspace_dir) == before_development
        ):
            retry_request = (
                f"{user_request}\n\n"
                "Your previous attempt changed no files. You must now call "
                "the write_file tool to make the changes. Creating new files "
                "that this request needs is allowed. Do not report success "
                "unless write_file succeeded."
            )
            development = run_stage_with_fallback(
                stage_name="development",
                event_emitter=event_emitter,
                workspace_id=workspace_id,
                workspace_dir=workspace_dir,
                build_stage=lambda model: build_development_stage(
                    workspace=workspace_dir,
                    workspace_id=workspace_id,
                    user_request=retry_request,
                    research_report=research_report,
                    approved_plan=approved_plan,
                    model=model,
                    event_emitter=event_emitter,
                ),
            )
            developer_report = str(development["result"])
            developer_model = development["model"]

        emit(
            event_emitter,
            "development",
            "stage_checkpoint",
            "Development completed and checkpoint saved",
            {
                "model": developer_model,
            },
        )

    # =====================================================
    # STAGE 3 — TESTING
    # =====================================================

    if stage_enabled("testing", start_stage):

        emit(
            event_emitter,
            "testing",
            "stage_started",
            "Tester stage started",
        )

        testing = run_optional_stage(
            fallback_report=(
                "Testing could not be completed ({error}). The changes "
                "were NOT verified automatically. Please check them "
                "manually."
            ),
            stage_name="testing",
            event_emitter=event_emitter,
            workspace_id=workspace_id,
            workspace_dir=workspace_dir,
            build_stage=lambda model: build_test_stage(
                workspace=workspace_dir,
                workspace_id=workspace_id,
                user_request=user_request,
                research_report=research_report,
                developer_report=developer_report,
                model=model,
                event_emitter=event_emitter,
            ),
        )

        test_report = str(
            testing["result"]
        )

        tester_model = testing["model"]

        emit(
            event_emitter,
            "testing",
            "stage_checkpoint",
            "Testing completed and checkpoint saved",
            {
                "model": tester_model,
            },
        )

    # =====================================================
    # STAGE 4 — REVIEW (always runs: every entry point ends here)
    # =====================================================

    emit(
        event_emitter,
        "review",
        "stage_started",
        "Reviewer stage started",
    )

    review = run_optional_stage(
        fallback_report=(
            "REVIEW STATUS: NEEDS_ATTENTION\n\n"
            "The automated review could not be completed ({error}). "
            "Please review the changes manually."
        ),
        stage_name="review",
        event_emitter=event_emitter,
        workspace_id=workspace_id,
        workspace_dir=workspace_dir,
        build_stage=lambda model: build_review_stage(
            workspace=workspace_dir,
            workspace_id=workspace_id,
            user_request=user_request,
            research_report=research_report,
            developer_report=developer_report,
            test_report=test_report,
            model=model,
            event_emitter=event_emitter,
        ),
    )

    review_report = str(
        review["result"]
    )

    reviewer_model = review["model"]

    review_status = extract_review_status(
        review_report
    )

    emit(
        event_emitter,
        "review",
        "stage_checkpoint",
        "Review completed and checkpoint saved",
        {
            "model": reviewer_model,
            "review_status": review_status,
        },
    )

    # =====================================================
    # GIT REVIEW
    # =====================================================

    emit(
        event_emitter,
        "review",
        "review_started",
        "Reviewing final workspace changes",
    )

    # Capture the complete patch before any reset or cleanup.
    patch = repository.capture_review_patch()

    # Parse the patch into individual reviewable hunks.
    hunks = parse_diff(patch)

    diff = repository.get_diff()

    changed_files = (
        repository.get_changed_files()
    )

    emit(
        event_emitter,
        "review",
        "review_completed",
        "Final workspace review completed",
        {
            "diff_size": len(diff),
            "changed_files": len(changed_files),
        },
    )

    # =====================================================
    # PIPELINE COMPLETE
    # =====================================================

    emit(
        event_emitter,
        "review",
        "awaiting_hunk_review",
        "Agent work and initial review completed. Waiting for user approval.",
        {
            "research_model": research_model,
            "developer_model": developer_model,
            "tester_model": tester_model,
            "reviewer_model": reviewer_model,
            "review_status": review_status,
            "hunk_count": len(hunks),
        },
    )

    output = (
        "## 🔍 Research report\n\n" + research_report
        + "\n\n---\n\n## 🛠️ Developer report\n\n" + developer_report
        + "\n\n---\n\n## 🧪 Test report\n\n" + test_report
        + "\n\n---\n\n## ✅ Review report\n\n" + review_report
    )

    return {
        "success": True,
        "status": "awaiting_hunk_review",
        "message": "Waiting for the user to approve code changes.",
        "start_stage": start_stage,

        # Repository review
        "diff": diff,
        "changed_files": changed_files,
        "review_patch": patch,
        "hunks": [
            {
                "id": hunk.id,
                "file_path": hunk.file_path,
                "header": hunk.header,
                "content": hunk.content,
            }
            for hunk in hunks
        ],

        # Review verdict and evidence for the approval stage
        "review_status": review_status,
        "review_report": review_report,

        # Existing agent-generated reports
        "research_report": research_report,
        "developer_report": developer_report,
        "baseline_test_report": baseline_test_report,
        "test_report": test_report,

        # Models used
        "models": {
            "research": research_model,
            "developer": developer_model,
            "tester": tester_model,
            "reviewer": reviewer_model,
        },
        "repository_url": repository_url,
        "workspace_dir": workspace_dir,
        "branch_name": branch_name,
        "user_request": user_request,
    }