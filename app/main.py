import sys

from app.config import WORKSPACE_DIR
from app.runner import run_autonomous_task


def main():

    if len(sys.argv) < 3:

        print(
            """
Usage:

python -m app.main <repository_url> "<task>"

Example:

python -m app.main \\
https://github.com/user/my-project.git \\
"Add Stripe payment integration"
"""
        )

        return

    repository_url = sys.argv[1]

    user_request = " ".join(
        sys.argv[2:]
    )

    run_autonomous_task(
        repository_url=repository_url,
        user_request=user_request,
        workspace_dir=WORKSPACE_DIR,
    )


if __name__ == "__main__":
    main()