import re
import os
import shutil
import stat
import time
import subprocess
import tempfile
from pathlib import Path
from app.core.diff_review import parse_diff
from git import Repo
from dotenv import load_dotenv
import threading

load_dotenv()

PROTECTED_BRANCHES = {
    "main",
    "master",
}

# Git's well-known empty tree. Diffing against it shows every file
# as "new", which is what a repository with no commits needs.
EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904"
_WORKSPACE_LOCKS: dict[str, threading.RLock] = {}
_WORKSPACE_LOCKS_GUARD = threading.Lock()


def _workspace_lock(path) -> threading.RLock:
    """One re-entrant lock per workspace, so two git operations on the
    same workspace never overlap (git add -N / reset / apply all take
    .git/index.lock)."""
    key = str(path)

    with _WORKSPACE_LOCKS_GUARD:
        lock = _WORKSPACE_LOCKS.get(key)

        if lock is None:
            lock = threading.RLock()
            _WORKSPACE_LOCKS[key] = lock

        return lock

def _has_head(repo: Repo) -> bool:
    """False for a repository with no commits yet (HEAD is unborn)."""
    try:
        return repo.head.is_valid()
    except Exception:
        return False

def _base_ref(repo: Repo) -> str:
    """What changes are measured against: HEAD, or the empty tree."""
    return "HEAD" if _has_head(repo) else EMPTY_TREE

def _auth_env(token: str | None) -> dict[str, str]:
    """Per-command git env that authenticates against github.com
    without storing the token in the remote URL or git config."""
    if not token:
        return {}

    import base64

    credentials = base64.b64encode(
        f"x-access-token:{token}".encode()
    ).decode()

    return {
        "GIT_TERMINAL_PROMPT": "0",
        "GIT_CONFIG_COUNT": "2",
        "GIT_CONFIG_KEY_0": "http.https://github.com/.extraheader",
        "GIT_CONFIG_VALUE_0": f"AUTHORIZATION: basic {credentials}",
        # Ignore stored logins (e.g. Windows Credential Manager).
        "GIT_CONFIG_KEY_1": "credential.helper",
        "GIT_CONFIG_VALUE_1": "",
    }

LOCAL_EXCLUDES = (
    ".ase/",
    "node_modules/",
    ".next/",
    ".turbo/",
    ".vercel/",
    ".cache/",
    ".parcel-cache/",
    "__pycache__/",
    ".pytest_cache/",
    ".mypy_cache/",
    ".ruff_cache/",
    "*.tsbuildinfo",
    "*.pyc",
    "/dist/",
    "/build/",
    "/out/",
    "/coverage/",
    "/.venv/",
    "/venv/",
)

DIFF_PATHSPEC = (
    ".",
    ":(exclude,glob)**/node_modules/**",
    ":(exclude,glob)**/.next/**",
    ":(exclude,glob)**/.turbo/**",
    ":(exclude,glob)**/.vercel/**",
    ":(exclude,glob)**/.cache/**",
    ":(exclude,glob)**/__pycache__/**",
    ":(exclude,glob)**/*.tsbuildinfo",
    ":(exclude,glob)**/.ase/**",
)

_GENERATED_INDEX_PATHS = (
    ".next",
    ".turbo",
    ".vercel",
    ".cache",
    "node_modules",
    "__pycache__",
)


def _run_git(
    workspace,
    args: list[str],
    input_bytes: bytes | None = None,
    ok_codes: tuple[int, ...] = (0,),
) -> str:
    """Run git directly. Raises RuntimeError with git's own message."""
    result = subprocess.run(
        ["git", *args],
        cwd=str(workspace),
        input=input_bytes,
        capture_output=True,
    )

    if result.returncode not in ok_codes:
        raise RuntimeError(
            f"git {' '.join(args[:2])} failed "
            f"(exit {result.returncode}): "
            f"{result.stderr.decode('utf-8', 'replace').strip()[:300]}"
        )

    return result.stdout.decode("utf-8", "replace")


def _ensure_local_excludes(workspace) -> None:
    """Add the generated folders to .git/info/exclude (never committed)."""
    info_dir = Path(workspace) / ".git" / "info"

    try:
        info_dir.mkdir(parents=True, exist_ok=True)

        exclude_file = info_dir / "exclude"
        existing = (
            exclude_file.read_text(encoding="utf-8")
            if exclude_file.exists()
            else ""
        )
        present = set(existing.splitlines())
        missing = [line for line in LOCAL_EXCLUDES if line not in present]

        if missing:
            with open(exclude_file, "a", encoding="utf-8") as file:
                if existing and not existing.endswith("\n"):
                    file.write("\n")
                file.write("\n".join(missing) + "\n")
    except OSError:
        # Not fatal: the pathspec exclusions below still apply.
        pass


def _drop_generated_from_index(repo: Repo) -> None:
    """
    An earlier failed attempt may have left `git add -N` entries for
    generated files in the index. Reset those paths to HEAD so they
    disappear from the diff (a no-op for paths that really are tracked).
    """
    if not _has_head(repo):
        return

    for path in _GENERATED_INDEX_PATHS:
        try:
            _run_git(repo.working_dir, ["reset", "-q", "HEAD", "--", path])
        except Exception:
            pass


def _list_untracked(workspace) -> list[str]:
    output = _run_git(
        workspace,
        ["ls-files", "--others", "--exclude-standard", "-z"],
    )

    return [item for item in output.split("\0") if item]


def _intent_to_add_untracked(workspace) -> None:
    """
    Make new files visible to `git diff HEAD` (intent-to-add). A file
    that vanishes while this runs (a dev server rewriting a cache) is
    skipped instead of failing the whole run.
    """
    paths = _list_untracked(workspace)

    if not paths:
        return

    payload = ("\0".join(paths) + "\0").encode("utf-8")

    try:
        _run_git(
            workspace,
            ["add", "-N", "--pathspec-from-file=-", "--pathspec-file-nul"],
            input_bytes=payload,
        )
        return
    except Exception:
        pass

    for path in paths:
        try:
            _run_git(workspace, ["add", "-N", "--", path])
        except Exception:
            continue


def _fallback_patch(workspace, base: str) -> str:
    """
    Last resort that cannot fail on one bad file: the tracked changes
    plus every new file, each diffed on its own.
    """
    parts: list[str] = []

    try:
        parts.append(
            _run_git(
                workspace,
                ["diff", "--binary", base, "--", *DIFF_PATHSPEC],
            )
        )
    except Exception:
        pass

    try:
        untracked = _list_untracked(workspace)
    except Exception:
        untracked = []

    for path in untracked:
        try:
            # --no-index exits with 1 when the files differ.
            parts.append(
                _run_git(
                    workspace,
                    [
                        "diff",
                        "--no-index",
                        "--binary",
                        "--",
                        os.devnull,
                        path,
                    ],
                    ok_codes=(0, 1),
                )
            )
        except Exception:
            continue

    return "".join(
        part if part.endswith("\n") else part + "\n"
        for part in parts
        if part.strip()
    )

class RepositoryManager:

    def __init__(self, workspace_dir: str):

        self.workspace_dir = Path(
            workspace_dir
        ).resolve()

    def ensure_agent_branch(
        self,
        branch_name: str,
    ) -> str:

        repo = Repo(
            str(self.workspace_dir)
        )

        current_branch = (
            repo.active_branch.name
        )

        if current_branch in PROTECTED_BRANCHES:
            repo.git.checkout(
                "-b",
                branch_name,
            )
        else:
            repo.git.checkout(
                "-b",
                branch_name,
            )

        return branch_name

    def get_installation_id(self) -> str | None:
        """The GitHub App installation saved when the workspace was cloned."""
        repo = Repo(str(self.workspace_dir))

        try:
            value = repo.git.config("--get", "ase.installationId").strip()
        except Exception:
            return None

        return value or None

    def get_remote_url(self) -> str:
        """The workspace's origin URL, with any embedded credentials removed."""
        repo = Repo(str(self.workspace_dir))
        url = repo.remotes.origin.url

        return re.sub(r"^(https?://)[^/@]+@", r"\1", url)

    def get_current_branch(self) -> str:
        repo = Repo(str(self.workspace_dir))
        return repo.active_branch.name

    def capture_review_patch(self) -> str:
        with _workspace_lock(self.workspace_dir):
            repo = Repo(str(self.workspace_dir))
            base = _base_ref(repo)

            _ensure_local_excludes(self.workspace_dir)
            _drop_generated_from_index(repo)

            last_error: Exception | None = None

            for attempt in range(3):
                try:
                    _intent_to_add_untracked(self.workspace_dir)

                    return _run_git(
                        self.workspace_dir,
                        ["diff", "--binary", base, "--", *DIFF_PATHSPEC],
                    )
                except Exception as error:
                    last_error = error
                    print(
                        f"[GIT] Review diff attempt {attempt + 1}/3 "
                        f"failed: {error}"
                    )
                    time.sleep(0.5 * (attempt + 1))

            print(
                "[GIT] Using the per-file fallback for the review "
                f"patch. Last error: {last_error}"
            )

            return _fallback_patch(self.workspace_dir, base)

    def reset_to_head(self) -> None:
        """
        Reset tracked files and the index to HEAD, then remove
        untracked files from this disposable agent workspace.
        """
        repo = Repo(str(self.workspace_dir))

        if _has_head(repo):
            repo.git.reset(
                "--hard",
                "HEAD",
            )
        else:
            # No commits yet: nothing to reset to, so just empty the
            # index. The git clean right below removes the files.
            repo.git.read_tree("--empty")

        # Required so newly created files from the agent's patch
        # do not conflict when the approved patch is reapplied.
        repo.git.clean(
            "-fd",
        )


    def apply_selected_hunks(
        self,
        accepted_hunk_ids: list[str],
    ) -> None:
        with _workspace_lock(self.workspace_dir):
            self._apply_selected_hunks_unlocked(accepted_hunk_ids)

    def _apply_selected_hunks_unlocked(
        self,
        accepted_hunk_ids: list[str],
    ) -> None:
        """
        Capture the complete patch, retain only approved hunks,
        reset the workspace, and apply the selected patch.

        Hunk IDs are matched against parse_diff(original_patch).
        Do not reparse individual hunks to generate their IDs,
        because their IDs may differ from the original full diff.
        """
        repo = Repo(str(self.workspace_dir))

        # 1. Capture the complete patch before changing the workspace.
        original_patch = self.capture_review_patch()

        if not original_patch.strip():
            if accepted_hunk_ids:
                raise ValueError(
                    "No changes are available for review."
                )

            self.reset_to_head()
            return

        # 2. Parse the complete patch exactly once for ID validation.
        parsed_hunks = parse_diff(original_patch)

        hunks_by_id = {
            str(hunk.id): hunk
            for hunk in parsed_hunks
        }

        accepted_ids = set(accepted_hunk_ids)

        unknown_ids = accepted_ids - set(hunks_by_id)

        if unknown_ids:
            raise ValueError(
                "Unknown or outdated hunk IDs: "
                + ", ".join(sorted(unknown_ids))
            )

        # If nothing was approved, discard the proposed changes.
        if not accepted_ids:
            self.reset_to_head()
            return

        # 3. Split the original patch into individual file sections.
        sections: list[list[str]] = []
        current_section: list[str] = []

        patch_lines = original_patch.split("\n")
        if patch_lines and patch_lines[-1] == "":
            patch_lines.pop()

        for line in patch_lines:
            if line.startswith("diff --git "):
                if current_section:
                    sections.append(current_section)

                current_section = [line]
            elif current_section:
                current_section.append(line)

        if current_section:
            sections.append(current_section)

        # 4. Reconstruct the approved patch using the IDs from the
        #    original full diff. Never generate IDs from isolated hunks.
        selected_sections: list[str] = []
        parsed_hunk_index = 0
        reconstructed_ids: set[str] = set()

        for section in sections:
            first_hunk_index = next(
                (
                    index
                    for index, line in enumerate(section)
                    if line.startswith("@@ ")
                ),
                None,
            )

            # Skip sections without ordinary unified-diff hunks.
            if first_hunk_index is None:
                continue

            preamble = section[:first_hunk_index]
            hunk_lines = section[first_hunk_index:]

            chunks: list[list[str]] = []
            current_chunk: list[str] = []

            for line in hunk_lines:
                if line.startswith("@@ "):
                    if current_chunk:
                        chunks.append(current_chunk)

                    current_chunk = [line]
                elif current_chunk:
                    current_chunk.append(line)

            if current_chunk:
                chunks.append(current_chunk)

            selected_chunks: list[str] = []

            for chunk in chunks:
                # Match each raw hunk to the corresponding hunk parsed
                # from the complete original patch, in diff order.
                if parsed_hunk_index >= len(parsed_hunks):
                    raise ValueError(
                        "The original patch could not be matched "
                        "to its parsed hunks. Please regenerate "
                        "the review diff and try again."
                    )

                hunk = parsed_hunks[parsed_hunk_index]
                parsed_hunk_index += 1
                hunk_id = str(hunk.id)

                if hunk_id in accepted_ids:
                    selected_chunks.extend(chunk)
                    reconstructed_ids.add(hunk_id)

            if selected_chunks:
                selected_sections.append(
                    "\n".join(preamble + selected_chunks)
                )

        # 5. Validate the complete reconstruction before resetting.
        missing_ids = accepted_ids - reconstructed_ids

        if missing_ids:
            raise ValueError(
                "Could not reconstruct these hunks from the "
                "original patch: "
                + ", ".join(sorted(missing_ids))
                + ". Regenerate the review diff and try again."
            )

        selected_patch = "\n".join(selected_sections)

        if not selected_patch.strip():
            raise ValueError(
                "The approved hunks produced an empty patch."
            )

        # 6. Only now reset the workspace to HEAD.
        self.reset_to_head()

        # 7. Apply the approved patch.
        patch_path = None

        try:
            with tempfile.NamedTemporaryFile(
                mode="w",
                suffix=".patch",
                encoding="utf-8",
                newline="\n",
                delete=False,
            ) as patch_file:
                patch_file.write(selected_patch)
                patch_file.write("\n")
                patch_path = patch_file.name

            # The file is now closed, so git can read it on Windows too.
            try:
                repo.git.apply(
                    "--whitespace=nowarn",
                    patch_path,
                )
            except Exception as error:
                # Restore the agent's original changes so nothing is lost.
                self.reset_to_head()
                with tempfile.NamedTemporaryFile(
                    mode="w",
                    suffix=".patch",
                    encoding="utf-8",
                    newline="\n",
                    delete=False,
                ) as restore_file:
                    restore_file.write(original_patch)
                    if not original_patch.endswith("\n"):
                        restore_file.write("\n")
                    restore_path = restore_file.name
                try:
                    repo.git.apply("--whitespace=nowarn", restore_path)
                finally:
                    os.unlink(restore_path)

                raise ValueError(
                    "Git could not apply the approved hunks. "
                    f"Your original changes were restored: {error}"
                ) from error
        finally:
            if patch_path and os.path.exists(patch_path):
                os.unlink(patch_path)

    # -----------------------------------------------------
    # Workspace cleanup
    # -----------------------------------------------------

    def _remove_readonly(
        self,
        func,
        path,
        exc_info,
    ):

        try:

            os.chmod(
                path,
                stat.S_IWRITE
            )

            func(path)

        except Exception:

            raise

    def reset_workspace(self):

        workspace = self.workspace_dir

        # Never delete filesystem root accidentally.
        if workspace == workspace.parent:
            raise RuntimeError(
                "Refusing to delete filesystem root."
            )

        # Remove an existing workspace.
        if workspace.exists():

            print(
                f"[WORKSPACE] Removing existing workspace: "
                f"{workspace}"
            )

            last_error = None

            for attempt in range(3):

                try:

                    shutil.rmtree(
                        workspace,
                        onerror=self._remove_readonly,
                    )

                    break

                except Exception as error:

                    last_error = error

                    print(
                        f"[WORKSPACE] Cleanup attempt "
                        f"{attempt + 1}/3 failed: "
                        f"{error}"
                    )

                    time.sleep(1)

            else:

                raise RuntimeError(
                    f"Could not remove existing workspace: "
                    f"{workspace}"
                ) from last_error

        # Re-create the clean workspace parent.
        workspace.parent.mkdir(
            parents=True,
            exist_ok=True,
        )

    # -----------------------------------------------------
    # Clone
    # -----------------------------------------------------

    def clone(
        self,
        repo_url: str,
        installation_id: str | None = None,
        github_token: str | None = None,
    ) -> str:

        from app.integrations.github import (
            get_github_token,
        )

        self.reset_workspace()

        token = github_token or get_github_token(
            repo_url,
            installation_id=installation_id,
        )

        clone_env = os.environ.copy()

        if token:
            import base64

            credentials = base64.b64encode(
                f"x-access-token:{token}".encode()
            ).decode()

            clone_env.update({
                "GIT_CONFIG_COUNT": "1",
                "GIT_CONFIG_KEY_0":
                    "http.https://github.com/.extraheader",
                "GIT_CONFIG_VALUE_0":
                    f"AUTHORIZATION: basic {credentials}",
            })

        print(
            f"[GIT] Cloning repository into: "
            f"{self.workspace_dir}"
        )

        repo = Repo.clone_from(
            repo_url,
            str(self.workspace_dir),
            env=clone_env,
        )

        self._bootstrap_empty_repository(repo)
        _ensure_local_excludes(self.workspace_dir)

        if installation_id:
            repo.git.config("ase.installationId", str(installation_id))

        return str(self.workspace_dir)

    def _bootstrap_empty_repository(self, repo: Repo) -> None:
        """
        A brand-new GitHub repository has no commits, so HEAD does not
        exist and every `git diff HEAD` / `git reset HEAD` fails with
        "bad revision 'HEAD'". Give it a local, empty root commit so
        all the normal diff / reset / branch logic works. Nothing is
        pushed here; see ensure_remote_base_branch().
        """
        if _has_head(repo):
            return

        print(
            "[GIT] Repository has no commits. "
            "Creating a local empty root commit."
        )

        repo.index.commit("Initial commit")

    def _ensure_root_commit(self, repo: Repo) -> str:
        """
        Return the SHA of the root commit. If the repository has no
        commits yet (unborn HEAD), create an empty root commit on the
        current branch first.

        commit-tree + update-ref are used on purpose: they do not touch
        the index or the working tree, so the agent's uncommitted files
        stay exactly as they are.
        """
        if _has_head(repo):
            return repo.git.rev_list(
                "--max-parents=0",
                "HEAD",
            ).splitlines()[-1].strip()

        identity = {
            "GIT_AUTHOR_NAME": "Qelvian AI",
            "GIT_AUTHOR_EMAIL": "ai@qelvian.local",
            "GIT_COMMITTER_NAME": "Qelvian AI",
            "GIT_COMMITTER_EMAIL": "ai@qelvian.local",
        }

        with repo.git.custom_environment(**identity):
            root_sha = repo.git.commit_tree(
                EMPTY_TREE,
                "-m",
                "Initial commit",
            ).strip()

        # HEAD is a symbolic ref to the (unborn) current branch, so this
        # creates that branch pointing at the empty root commit.
        repo.git.update_ref("HEAD", root_sha)

        return root_sha

    def ensure_remote_base_branch(
        self,
        base_branch: str,
        github_token: str | None = None,
    ) -> bool:
        """
        A pull request needs its base branch to exist on GitHub. For an
        empty repository it does not, so push the empty root commit as
        that branch. Returns True if it had to be created. Does nothing
        for repositories that already have the branch.
        """
        repo = Repo(str(self.workspace_dir))

        with repo.git.custom_environment(**_auth_env(github_token)):
            remote_heads = repo.git.ls_remote(
                "--heads",
                "origin",
                base_branch,
            ).strip()

        if remote_heads:
            return False

        root_sha = self._ensure_root_commit(repo)

        # Only ever publish OUR empty root commit as the base branch.
        # A workspace cloned before this fix has no such commit (its
        # root commit holds real files), and pushing that as the base
        # branch would put the agent's work straight on it.
        if repo.git.rev_parse(f"{root_sha}^{{tree}}").strip() != EMPTY_TREE:
            raise RuntimeError(
                f"The repository has no '{base_branch}' branch on GitHub "
                "and this workspace was created before empty "
                "repositories were supported. Delete the workspace, "
                "create it again, and re-run the task."
            )

        with repo.git.custom_environment(**_auth_env(github_token)):
            repo.git.push(
                "origin",
                f"{root_sha}:refs/heads/{base_branch}",
            )

        return True

    # -----------------------------------------------------
    # Git status
    # -----------------------------------------------------

    def get_status(self) -> str:

        repo = Repo(
            str(self.workspace_dir)
        )

        return repo.git.status()

    # -----------------------------------------------------
    # Git diff
    # -----------------------------------------------------

    def get_diff(self) -> str:

        repo = Repo(
            str(self.workspace_dir)
        )

        _ensure_local_excludes(self.workspace_dir)

        status = repo.git.status(
            "--short"
        )

        try:
            diff = repo.git.diff(
                _base_ref(repo),
                "--",
                *DIFF_PATHSPEC,
            )
        except Exception:
            diff = ""

        result = []

        if status:
            result.append(
                "STATUS:\n" + status
            )

        if diff:
            result.append(
                "DIFF:\n" + diff
            )

        if not result:
            return "Working tree is clean."

        return "\n\n".join(result)

    # -----------------------------------------------------
    # Branch
    # -----------------------------------------------------

    def create_branch(
        self,
        branch_name: str,
    ) -> str:

        repo = Repo(
            str(self.workspace_dir)
        )

        existing = [
            branch.name
            for branch in repo.branches
        ]

        if branch_name in existing:

            repo.git.checkout(
                branch_name
            )

        else:

            repo.git.checkout(
                "-b",
                branch_name
            )

        return branch_name

    # -----------------------------------------------------
    # Commit
    # -----------------------------------------------------

    def commit(
        self,
        message: str,
    ) -> str:

        repo = Repo(
            str(self.workspace_dir)
        )

        _ensure_local_excludes(self.workspace_dir)
        _drop_generated_from_index(repo)

        repo.git.add(A=True)

        if not repo.is_dirty(
            untracked_files=True
        ):
            return "No changes to commit."

        repo.index.commit(
            message
        )

        return repo.head.commit.hexsha

    # -----------------------------------------------------
    # Push
    # -----------------------------------------------------

    def push(
        self,
        branch_name: str,
        github_token: str | None = None,
    ) -> str:

        if branch_name in {
            "main",
            "master",
        }:
            raise RuntimeError(
                "Refusing to push directly to a protected branch."
            )

        repo = Repo(
            str(self.workspace_dir)
        )

        with repo.git.custom_environment(**_auth_env(github_token)):
            repo.git.push(
                "--set-upstream",
                "origin",
                branch_name,
            )

        return (
            f"Pushed branch: "
            f"{branch_name}"
        )

    def publish_commit(self, commit_sha: str, branch_name: str, base_branch: str, github_token: str | None = None) -> None:
        """Push one commit on top of the latest base branch, without touching the workspace."""
        if branch_name in PROTECTED_BRANCHES or branch_name == base_branch:
            raise RuntimeError("Refusing to push directly to a protected branch.")

        with _workspace_lock(self.workspace_dir), tempfile.TemporaryDirectory() as folder:
            repo = Repo(str(self.workspace_dir))
            tree = os.path.join(folder, "publish")
            identity = ["-c", "user.name=Qelvian AI", "-c", "user.email=ai@qelvian.app"]

            with repo.git.custom_environment(**_auth_env(github_token)):
                repo.git.fetch("origin", base_branch)
                repo.git.worktree("add", "--detach", tree, "FETCH_HEAD")

                try:
                    source = "HEAD"

                    try:
                        repo.git.execute(["git", "-C", tree, *identity, "cherry-pick", commit_sha])
                    except Exception:
                        # It clashes with newer work: publish it as it is, so the PR shows the conflict.
                        repo.git.execute(["git", "-C", tree, "cherry-pick", "--abort"], with_exceptions=False)
                        source = commit_sha

                    for attempt in range(3):
                        try:
                            # This branch belongs to one job only, so replacing it on a retry is safe.
                            repo.git.execute(["git", "-C", tree, "push", "origin", f"+{source}:refs/heads/{branch_name}"])
                            break
                        except Exception:
                            if attempt == 2:
                                raise
                            time.sleep(2 * (attempt + 1))
                finally:
                    repo.git.worktree("remove", "--force", tree)

    def get_changed_files(self):

        repo = Repo(
            str(self.workspace_dir)
        )

        _ensure_local_excludes(self.workspace_dir)

        output = repo.git.status(
            "--short"
        )

        files = []

        for line in output.splitlines():

            if not line.strip():
                continue

            status = line[:2].strip()
            path = line[3:].strip()

            files.append({
                "path": path,
                "status": status,
            })

        return files

    # -----------------------------------------------------
    # Complete patch for per-hunk approval
    # -----------------------------------------------------

    def get_patch(self) -> str:
        repo = Repo(
            str(self.workspace_dir)
        )

        _ensure_local_excludes(self.workspace_dir)

        try:
            # Stage all changes temporarily so that the patch
            # also includes untracked files.
            repo.git.add(A=True)

            # Capture the complete patch, including binary files.
            patch = repo.git.diff(
                "--cached",
                "--binary",
            )

            return patch

        finally:
            # Restore the index so changes are not left staged.
            if _has_head(repo):
                repo.git.reset(
                    "--mixed",
                    "HEAD",
                )
            else:
                repo.git.read_tree("--empty")