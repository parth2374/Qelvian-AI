import os
from dotenv import load_dotenv

load_dotenv()

GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")

GITHUB_TOKEN = os.getenv("GITHUB_TOKEN")

GITHUB_APP_ID = os.getenv("GITHUB_APP_ID")
GITHUB_APP_PRIVATE_KEY = os.getenv("GITHUB_APP_PRIVATE_KEY")
GITHUB_APP_INSTALLATION_ID = os.getenv(
    "GITHUB_APP_INSTALLATION_ID"
)

GITHUB_API_URL = os.getenv(
    "GITHUB_API_URL",
    "https://api.github.com"
)

INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY")

if not INTERNAL_API_KEY:
    raise ValueError(
        "INTERNAL_API_KEY is not configured."
    )

GITHUB_PR_ENABLED = (
    os.getenv(
        "GITHUB_PR_ENABLED",
        "true"
    ).lower() == "true"
)

if not GEMINI_API_KEY:
    raise ValueError(
        "GEMINI_API_KEY is not set. "
        "Add it to your .env file."
    )

GEMINI_MODELS = [
    "gemini/gemini-2.5-flash-lite",
    "gemini/gemini-3.1-flash-lite",
    "gemini/gemini-3.5-flash-lite",
    "gemini/gemini-2.5-flash",
    "gemini/gemini-3.5-flash",
    "gemini/gemini-3.6-flash"
]

WORKSPACE_DIR = os.path.abspath(
    os.path.join(
        os.path.dirname(__file__),
        "..",
        "workspace",
    )
)

# =========================================================
# Docker Sandbox
# =========================================================

SANDBOX_ENABLED = (
    os.getenv(
        "SANDBOX_ENABLED",
        "true",
    ).lower()
    == "true"
)

SANDBOX_IMAGE = os.getenv(
    "SANDBOX_IMAGE",
    "autonomous-software-engineer-sandbox:latest",
)

SANDBOX_CONTAINER_PREFIX = os.getenv(
    "SANDBOX_CONTAINER_PREFIX",
    "ase-sandbox",
)

SANDBOX_MEMORY = os.getenv(
    "SANDBOX_MEMORY",
    "4g",
)

SANDBOX_CPUS = os.getenv(
    "SANDBOX_CPUS",
    "2",
)

SANDBOX_PIDS_LIMIT = int(
    os.getenv(
        "SANDBOX_PIDS_LIMIT",
        "512",
    )
)


# Dev-server ports published from every sandbox to a random host port
SANDBOX_PREVIEW_PORTS = [int(port) for port in os.getenv("SANDBOX_PREVIEW_PORTS", "3000,3001,4200,5000,5173,8000,8080,8888").split(",") if port.strip().isdigit()]

# Use 0.0.0.0 only if the backend runs on a different machine than the browser
SANDBOX_PORT_BIND = os.getenv("SANDBOX_PORT_BIND", "127.0.0.1")