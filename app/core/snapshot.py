import os
import subprocess
import tempfile

from app.core.repository import _ensure_local_excludes


def _git(workspace: str, args: list[str], env: dict | None = None) -> str:
    result = subprocess.run(["git", "--literal-pathspecs", *args], cwd=workspace, env=env, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=120)

    if result.returncode != 0:
        raise RuntimeError(result.stderr.strip() or "Git command failed.")

    return result.stdout


def take_snapshot(workspace: str) -> str:
    _ensure_local_excludes(workspace)

    with tempfile.TemporaryDirectory() as folder:
        env = {**os.environ, "GIT_INDEX_FILE": os.path.join(folder, "index")}
        _git(workspace, ["read-tree", "HEAD"], env)
        _git(workspace, ["add", "-A"], env)

        return _git(workspace, ["write-tree"], env).strip()


def safe_snapshot(workspace: str) -> str | None:
    try:
        return take_snapshot(workspace)
    except Exception as error:
        print(f"[UNDO] Could not snapshot the workspace: {error}")
        return None


def restore_snapshot(workspace: str, tree: str) -> list[str]:
    current = take_snapshot(workspace)
    parts = _git(workspace, ["diff", "--name-status", "--no-renames", "-z", tree, current]).split("\0")
    changes = list(zip(parts[::2], parts[1::2]))

    for status, path in sorted(changes, key=lambda change: change[0] != "A"):
        if status == "A":
            target = os.path.join(workspace, path)

            if os.path.lexists(target):
                os.remove(target)

            _git(workspace, ["rm", "--cached", "--quiet", "--ignore-unmatch", "--", path])
        else:
            _git(workspace, ["checkout", tree, "--", path])
            _git(workspace, ["reset", "--quiet", "HEAD", "--", path])

    return [path for _, path in changes]