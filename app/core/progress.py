"""
Per-workspace progress tracking and workspace-aware tool memoization.

Why this exists
---------------
1. When a model hits a rate limit, run_stage_with_fallback() builds a brand
   new Crew for the next model. The new agent has no memory of what the old
   one already did, so it re-lists, re-reads and re-runs everything.
   -> StageTracker records every tool call; resume_note() is appended to the
      next model's task so it can continue instead of restarting.

2. Agents repeat identical read_file / npm test calls even when nothing in
   the workspace changed.
   -> @tracked_tool() returns the previous result when the same call is made
      against an identical workspace state (the "fingerprint").
"""

import functools
import hashlib
import json
import os
import re
import subprocess
import threading

_TRACKERS: dict[str, "StageTracker"] = {}
_TRACKERS_LOCK = threading.Lock()

# Commands whose result can change even if no workspace file changed
# (network, installs, remote git). Never serve these from the cache.
_NEVER_CACHE = re.compile(
    r"\b(install|ci|add|update|upgrade|pip|apt|apt-get|curl|wget|"
    r"git\s+(clone|fetch|pull|push))\b",
    re.IGNORECASE,
)

_MAX_JOURNAL_ENTRIES = 80


def get_tracker(workspace_id: str, workspace: str | None = None) -> "StageTracker":
    with _TRACKERS_LOCK:
        tracker = _TRACKERS.get(workspace_id)
        if tracker is None:
            tracker = StageTracker(workspace)
            _TRACKERS[workspace_id] = tracker
        elif workspace and not tracker.workspace:
            tracker.workspace = workspace
        return tracker


def drop_tracker(workspace_id: str) -> None:
    with _TRACKERS_LOCK:
        _TRACKERS.pop(workspace_id, None)


class StageTracker:
    def __init__(self, workspace: str | None):
        self.workspace = workspace
        self.stage: str | None = None
        self.journal: list[dict] = []
        self._cache: dict[tuple, str] = {}
        self._lock = threading.Lock()

    # ------------------------------------------------------------------
    # Stage handling
    # ------------------------------------------------------------------

    def begin_stage(self, stage: str) -> None:
        """Call ONCE before the model-fallback loop, never per attempt."""
        with self._lock:
            self.stage = stage
            self.journal = []

    # ------------------------------------------------------------------
    # Workspace fingerprint
    # ------------------------------------------------------------------

    def fingerprint(self) -> str | None:
        """
        Hash of HEAD + every modified / deleted / untracked (non-ignored)
        file's path, mtime and size. Changes whenever the agent edits
        anything, including brand-new files. Returns None if unavailable,
        in which case caching is simply skipped (fails open).
        """
        if not self.workspace or not os.path.isdir(self.workspace):
            return None

        try:
            head = subprocess.run(
                ["git", "-C", self.workspace, "rev-parse", "HEAD"],
                capture_output=True, text=True, timeout=10,
            ).stdout.strip()

            listing = subprocess.run(
                ["git", "-C", self.workspace, "ls-files",
                 "-z", "-m", "-d", "-o", "--exclude-standard"],
                capture_output=True, timeout=20,
            )
            if listing.returncode != 0:
                return None

            digest = hashlib.sha1(head.encode())
            paths = sorted(
                p for p in listing.stdout.decode("utf-8", "replace").split("\0") if p
            )
            for rel in paths:
                full = os.path.join(self.workspace, rel)
                try:
                    st = os.stat(full)
                    digest.update(f"{rel}|{st.st_mtime_ns}|{st.st_size}\n".encode())
                except OSError:
                    digest.update(f"{rel}|deleted\n".encode())
            return digest.hexdigest()
        except Exception:
            return None

    # ------------------------------------------------------------------
    # Cache
    # ------------------------------------------------------------------

    @staticmethod
    def _key(tool: str, args: dict, fingerprint: str) -> tuple:
        return (tool, json.dumps(args, sort_keys=True, default=str), fingerprint)

    def lookup(self, tool: str, args: dict, fingerprint: str | None) -> str | None:
        if fingerprint is None:
            return None
        with self._lock:
            return self._cache.get(self._key(tool, args, fingerprint))

    def store(self, tool: str, args: dict, fingerprint: str | None, result: str) -> None:
        if fingerprint is None:
            return
        with self._lock:
            self._cache[self._key(tool, args, fingerprint)] = result

    # ------------------------------------------------------------------
    # Journal
    # ------------------------------------------------------------------

    def record(self, tool: str, args: dict, result: str, cached: bool) -> None:
        text = str(result)
        if tool == "run_terminal_command":
            flat = text.replace("\n", " ")
            summary = flat if len(flat) <= 300 else flat[:60] + " ... " + flat[-240:]
        elif tool == "read_file":
            summary = f"{len(text)} characters"
        else:
            summary = text[:150].replace("\n", " ")

        short_args = {
            k: (v if len(str(v)) <= 120 else str(v)[:120] + "...")
            for k, v in args.items()
            if k != "content"
        }

        with self._lock:
            self.journal.append(
                {"tool": tool, "args": short_args, "summary": summary, "cached": cached}
            )
            del self.journal[:-_MAX_JOURNAL_ENTRIES]

    def resume_note(self) -> str:
        with self._lock:
            entries = list(self.journal)

        if not entries:
            return ""

        lines = []
        seen = set()
        for e in entries:
            if e["cached"]:
                continue
            args = ", ".join(f"{k}={v!r}" for k, v in e["args"].items())
            line = f"- {e['tool']}({args}) -> {e['summary']}"
            if line in seen:
                continue
            seen.add(line)
            lines.append(line)

        diff_stat = ""
        if self.workspace and os.path.isdir(self.workspace):
            try:
                diff_stat = subprocess.run(
                    ["git", "-C", self.workspace, "status", "--short"],
                    capture_output=True, text=True, timeout=15,
                ).stdout.strip()
            except Exception:
                pass

        return (
            "\n\n================ RESUME NOTICE ================\n"
            "A previous model already worked on THIS stage and was interrupted "
            "(rate limit / quota). You are CONTINUING, not starting over.\n\n"
            "Actions already performed by the previous model:\n"
            + "\n".join(lines)
            + "\n\nCurrent workspace changes (git status --short):\n"
            + (diff_stat or "(no changes yet)")
            + "\n\nRULES:\n"
            "1. Do NOT repeat the actions listed above. Read-only tools and "
            "test commands return the saved result instantly if the workspace "
            "has not changed since.\n"
            "2. Only read a file again if you truly need its content in order "
            "to edit it.\n"
            "3. Do NOT re-run a test/build command that already ran against "
            "the current workspace; use the result summarised above.\n"
            "4. Pick up from the first step that is NOT done yet and finish "
            "the task.\n"
            "===============================================\n"
        )


# ----------------------------------------------------------------------
# Decorator applied to each tool's _run
# ----------------------------------------------------------------------

def tracked_tool(kind: str):
    """
    kind = "read"     read-only tool: cache while workspace is unchanged
    kind = "terminal" shell command: cache while workspace is unchanged
    kind = "mutate"   changes the workspace: never cached, only journaled
    """

    def decorator(run):
        @functools.wraps(run)
        def wrapper(self, *args, **kwargs):
            # crewai may call _run positionally or by keyword.
            names = list(run.__code__.co_varnames[1:run.__code__.co_argcount])
            call_args = dict(zip(names, args))
            call_args.update(kwargs)

            workspace_id = getattr(self, "workspace_id", None)
            if not workspace_id:
                return run(self, *args, **kwargs)

            tracker = get_tracker(workspace_id, getattr(self, "workspace", None))
            tool = getattr(self, "name", run.__name__)

            cacheable = kind in ("read", "terminal")
            if kind == "terminal" and _NEVER_CACHE.search(str(call_args.get("command", ""))):
                cacheable = False

            fingerprint = tracker.fingerprint() if cacheable else None

            if cacheable:
                hit = tracker.lookup(tool, call_args, fingerprint)
                if hit is not None:
                    tracker.record(tool, call_args, hit, cached=True)
                    return (
                        "[Saved result: this exact call already ran and the "
                        "workspace has not changed since. Do not repeat it.]\n"
                        + hit
                    )

            result = run(self, *args, **kwargs)

            if cacheable:
                text = str(result)
                transient = (
                    text.startswith("Command timed out")
                    or text.startswith("Command failed:")
                    or text.startswith("Command blocked")
                )
                if not transient:
                    tracker.store(tool, call_args, fingerprint, text)

            tracker.record(tool, call_args, result, cached=False)
            return result

        return wrapper

    return decorator