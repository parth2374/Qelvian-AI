import os
import time
from typing import Any

import requests
import jwt
from dotenv import load_dotenv

load_dotenv()

GITHUB_API_BASE = "https://api.github.com"


# ============================================================
# Repository URL
# ============================================================

def parse_repository_url(repository_url: str) -> tuple[str, str]:
    """
    Convert a GitHub repository URL into (owner, repo).

    Example:
        https://github.com/parth2374/Amazon-Clone
        -> ("parth2374", "Amazon-Clone")

        https://github.com/parth2374/Amazon-Clone.git
        -> ("parth2374", "Amazon-Clone")
    """

    repository_url = repository_url.strip().rstrip("/")

    # Remove .git if present
    if repository_url.endswith(".git"):
        repository_url = repository_url[:-4]

    # Remove trailing slash again just in case
    repository_url = repository_url.rstrip("/")

    parts = repository_url.split("/")

    if len(parts) < 2:
        raise ValueError(
            f"Invalid GitHub repository URL: {repository_url}"
        )

    # Expected:
    # https://github.com/owner/repo
    if "github.com" not in repository_url:
        raise ValueError(
            f"Only GitHub repository URLs are supported: {repository_url}"
        )

    owner = parts[-2]
    repo = parts[-1]

    if not owner or not repo:
        raise ValueError(
            f"Invalid GitHub repository URL: {repository_url}"
        )

    return owner, repo


# ============================================================
# GitHub Authentication
# ============================================================

def _generate_github_app_jwt() -> str:
    """
    Generate a short-lived JWT for a GitHub App.
    """

    app_id = os.getenv("GITHUB_APP_ID")
    private_key = os.getenv("GITHUB_APP_PRIVATE_KEY")

    if not app_id or not private_key:
        raise ValueError(
            "GITHUB_APP_ID and GITHUB_APP_PRIVATE_KEY are required "
            "for GitHub App authentication."
        )

    # Environment variables sometimes contain escaped newlines.
    private_key = private_key.replace("\\n", "\n")

    now = int(time.time())

    payload = {
        "iat": now - 60,
        "exp": now + (10 * 60),
        "iss": app_id,
    }

    return jwt.encode(
        payload,
        private_key,
        algorithm="RS256",
    )


def _get_installation_token(
    installation_id: str,
) -> str:

    if not installation_id:
        raise ValueError(
            "GitHub installation ID is required."
        )

    app_jwt = _generate_github_app_jwt()

    url = (
        f"{GITHUB_API_BASE}/app/installations/"
        f"{installation_id}/access_tokens"
    )

    response = requests.post(
        url,
        headers={
            "Authorization": f"Bearer {app_jwt}",
            "Accept": "application/vnd.github+json",
        },
        timeout=30,
    )

    response.raise_for_status()

    token = response.json().get("token")

    if not token:
        raise RuntimeError(
            "GitHub did not return an installation token."
        )

    return token


def get_github_token(
    repository_url: str,
    installation_id: str | None = None,
) -> str | None:

    _ = repository_url

    if installation_id:
        return _get_installation_token(
            installation_id
        )

    # Preserve existing personal-token support
    # for legacy workflows.
    github_token = os.getenv("GITHUB_TOKEN")

    if github_token:
        return github_token

    # Legacy single-installation support.
    legacy_installation_id = os.getenv(
        "GITHUB_APP_INSTALLATION_ID"
    )

    if legacy_installation_id:
        return _get_installation_token(
            legacy_installation_id
        )

    return None

def verify_github_installation(
    installation_id: str,
) -> dict[str, Any]:

    app_jwt = _generate_github_app_jwt()

    response = requests.get(
        f"{GITHUB_API_BASE}/app/installations/"
        f"{installation_id}",
        headers={
            "Authorization": f"Bearer {app_jwt}",
            "Accept": "application/vnd.github+json",
        },
        timeout=30,
    )

    response.raise_for_status()

    installation = response.json()

    account = installation.get("account")

    if not account:
        raise RuntimeError(
            "GitHub installation has no associated account."
        )

    return {
        "installation_id": str(
            installation["id"]
        ),
        "account_login": account["login"],
        "account_type": account["type"],
        "account_avatar_url": account.get(
            "avatar_url"
        ),
        "github_user_id": account.get("id"),
    }

def list_installation_repositories(
    installation_id: str,
) -> list[dict[str, Any]]:

    token = _get_installation_token(
        installation_id
    )

    repositories = []
    page = 1

    while True:

        response = requests.get(
            f"{GITHUB_API_BASE}/installation/repositories",
            headers={
                "Authorization": f"Bearer {token}",
                "Accept": "application/vnd.github+json",
            },
            params={
                "per_page": 100,
                "page": page,
            },
            timeout=30,
        )

        response.raise_for_status()

        data = response.json()

        batch = data.get("repositories", [])

        repositories.extend(batch)

        if len(batch) < 100:
            break

        page += 1

    return [
        {
            "githubId": repo["id"],
            "nodeId": repo["node_id"],
            "name": repo["name"],
            "fullName": repo["full_name"],
            "description": repo.get("description"),
            "htmlUrl": repo["html_url"],
            "cloneUrl": repo["clone_url"],
            "defaultBranch": repo.get(
                "default_branch"
            ) or "main",
            "isPrivate": repo["private"],
            "language": repo.get("language"),
            "stars": repo.get("stargazers_count", 0),
            "ownerLogin": repo["owner"]["login"],
        }
        for repo in repositories
    ]

# ============================================================
# GitHub API Client
# ============================================================

class GitHubClient:
    """
    Small wrapper around the GitHub REST API.

    All GitHub API calls should go through this class.
    """

    def __init__(self, token: str | None = None):
        self.token = token

    def _headers(self) -> dict[str, str]:
        headers = {
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
        }

        if self.token:
            headers["Authorization"] = f"Bearer {self.token}"

        return headers

    def _get(
        self,
        path: str,
        params: dict[str, Any] | None = None,
    ) -> dict[str, Any]:

        response = requests.get(
            f"{GITHUB_API_BASE}{path}",
            headers=self._headers(),
            params=params,
            timeout=30,
        )

        response.raise_for_status()

        return response.json()

    def _post(
        self,
        path: str,
        payload: dict[str, Any],
    ) -> dict[str, Any]:

        response = requests.post(
            f"{GITHUB_API_BASE}{path}",
            headers=self._headers(),
            json=payload,
            timeout=30,
        )

        response.raise_for_status()

        return response.json()

    # --------------------------------------------------------
    # Repository
    # --------------------------------------------------------

    def get_repository(
        self,
        owner: str,
        repo: str,
    ) -> dict[str, Any]:

        return self._get(
            f"/repos/{owner}/{repo}"
        )

    # --------------------------------------------------------
    # Default branch
    # --------------------------------------------------------

    def get_default_branch(
        self,
        owner: str,
        repo: str,
    ) -> str:

        repository = self.get_repository(
            owner,
            repo,
        )

        default_branch = repository.get("default_branch")

        if not default_branch:
            raise RuntimeError(
                f"Could not determine default branch for "
                f"{owner}/{repo}"
            )

        return default_branch

    # --------------------------------------------------------
    # GitHub Issue
    # --------------------------------------------------------

    def get_issue(
        self,
        owner: str,
        repo: str,
        issue_number: int,
    ) -> dict[str, Any]:

        return self._get(
            f"/repos/{owner}/{repo}/issues/{issue_number}"
        )

    # --------------------------------------------------------
    # Pull Request
    # --------------------------------------------------------

    def create_pull_request(
        self,
        owner: str,
        repo: str,
        title: str,
        body: str,
        head: str,
        base: str,
    ) -> dict[str, Any]:

        # GitHub rejects PR descriptions over 65,536 characters (422).
        if len(body) > 60000:
            body = body[:60000].rstrip() + "\n\n... (report truncated)"

        payload = {
            "title": title,
            "body": body,
            "head": head,
            "base": base,
        }

        try:
            return self._post(
                f"/repos/{owner}/{repo}/pulls",
                payload,
            )

        except requests.exceptions.HTTPError as error:
            response = error.response

            if response is None or response.status_code != 422:
                raise

            try:
                data = response.json()
            except ValueError:
                data = {}

            details = "; ".join(
                str(item.get("message") or item.get("code") or item)
                for item in data.get("errors", [])
                if isinstance(item, dict)
            )

            reason = " ".join(
                part for part in (data.get("message"), details) if part
            ) or response.text

            # A PR for this branch is already open: reuse it.
            if "already exists" in reason.lower():
                existing = self._get(
                    f"/repos/{owner}/{repo}/pulls",
                    params={"head": f"{owner}:{head}", "state": "open"},
                )

                if existing:
                    return existing[0]

            raise RuntimeError(
                f"GitHub rejected the pull request (422): {reason}"
            ) from error

    def get_pull_request(
        self,
        owner: str,
        repo: str,
        number: int,
    ) -> dict[str, Any]:

        return self._get(
            f"/repos/{owner}/{repo}/pulls/{number}"
        )

    def list_pull_requests(
        self,
        owner: str,
        repo: str,
        state: str = "all",
        per_page: int = 30,
    ) -> list[dict[str, Any]]:

        return self._get(
            f"/repos/{owner}/{repo}/pulls",
            {
                "state": state,
                "sort": "created",
                "direction": "desc",
                "per_page": per_page,
            },
        )

    def list_pull_request_files(
        self,
        owner: str,
        repo: str,
        number: int,
    ) -> list[dict[str, Any]]:

        return self._get(
            f"/repos/{owner}/{repo}/pulls/{number}/files",
            {"per_page": 100},
        )

    def merge_pull_request(
        self,
        owner: str,
        repo: str,
        number: int,
        merge_method: str = "squash",
    ) -> dict[str, Any]:

        response = requests.put(
            f"{GITHUB_API_BASE}/repos/{owner}/{repo}"
            f"/pulls/{number}/merge",
            headers=self._headers(),
            json={"merge_method": merge_method},
            timeout=30,
        )

        if response.status_code >= 400:
            try:
                message = response.json().get("message")
            except ValueError:
                message = None

            raise RuntimeError(
                message
                or f"GitHub returned HTTP {response.status_code}."
            )

        return response.json()

# ============================================================
# GitHub Issue Input
# ============================================================

def parse_issue_url(
    issue_url: str,
) -> tuple[str, str, int]:
    """
    Convert a GitHub issue URL into:

        (owner, repo, issue_number)

    Example:

        https://github.com/parth2374/Amazon-Clone/issues/123

        ->
        ("parth2374", "Amazon-Clone", 123)
    """

    issue_url = issue_url.strip().rstrip("/")

    parts = issue_url.split("/")

    # Expected:
    # https://github.com/owner/repo/issues/123
    if len(parts) < 2 or "github.com" not in issue_url:
        raise ValueError(
            f"Invalid GitHub issue URL: {issue_url}"
        )

    try:
        issues_index = parts.index("issues")
    except ValueError:
        raise ValueError(
            f"Invalid GitHub issue URL. "
            f"Expected /issues/<number>: {issue_url}"
        )

    if issues_index < 2 or issues_index + 1 >= len(parts):
        raise ValueError(
            f"Invalid GitHub issue URL: {issue_url}"
        )

    owner = parts[issues_index - 2]
    repo = parts[issues_index - 1]

    try:
        issue_number = int(parts[issues_index + 1])
    except ValueError:
        raise ValueError(
            f"Invalid GitHub issue number: {parts[issues_index + 1]}"
        )

    return owner, repo, issue_number


def build_task_from_issue(
    issue: dict[str, Any],
) -> str:
    """
    Convert a GitHub issue returned by the GitHub API
    into a task that can be given to the autonomous engineer.
    """

    return f"""GitHub Issue

Title:
{issue["title"]}

Description:
{issue["body"] or "(No description provided)"}

Issue URL:
{issue["html_url"]}
"""

def get_repository_installation_id(repository_url: str) -> str | None:
    """
    Ask GitHub which App installation has access to this repository.
    Returns None when the App is not installed on it.
    """
    try:
        owner, repo_name = parse_repository_url(repository_url)
        app_jwt = _generate_github_app_jwt()

        response = requests.get(
            f"{GITHUB_API_BASE}/repos/{owner}/{repo_name}/installation",
            headers={
                "Authorization": f"Bearer {app_jwt}",
                "Accept": "application/vnd.github+json",
            },
            timeout=30,
        )

        if response.status_code != 200:
            print(
                f"[GITHUB] No App installation found for "
                f"{owner}/{repo_name} (HTTP {response.status_code})."
            )
            return None

        installation_id = response.json().get("id")
        return str(installation_id) if installation_id else None

    except Exception as error:
        print(f"[GITHUB] Installation lookup failed: {error}")
        return None