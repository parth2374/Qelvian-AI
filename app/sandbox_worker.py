import json
import sys
import traceback
from pathlib import Path

from app.events import ExecutionEventEmitter
from app.runner import run_autonomous_task


CONTROL_DIR = Path(
    "/workspace/.ase"
)

EVENT_FILE = (
    CONTROL_DIR /
    "events.jsonl"
)

RESULT_FILE = (
    CONTROL_DIR /
    "result.json"
)


def write_event(
    event,
):

    CONTROL_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    with EVENT_FILE.open(
        "a",
        encoding="utf-8",
    ) as file:

        file.write(
            json.dumps(
                event,
                default=str,
            )
            + "\n"
        )

        file.flush()


def write_result(
    result,
):

    CONTROL_DIR.mkdir(
        parents=True,
        exist_ok=True,
    )

    RESULT_FILE.write_text(
        json.dumps(
            result,
            default=str,
        ),
        encoding="utf-8",
    )


def main():

    if len(sys.argv) < 2:

        raise RuntimeError(
            "Missing task."
        )

    task = sys.argv[1]

    EVENT_FILE.unlink(
        missing_ok=True
    )

    RESULT_FILE.unlink(
        missing_ok=True
    )

    emitter = ExecutionEventEmitter(
        callback=write_event
    )

    try:

        result = run_autonomous_task(
            repository_url="",
            user_request=task,
            workspace_dir="/workspace",
            event_emitter=emitter,
            clone_repository=False,
        )

        write_result({
            "success": True,
            "result": result,
        })

    except Exception as error:

        write_event({
            "timestamp": None,
            "stage": "execution",
            "event_type": "execution_failed",
            "message": str(error),
            "metadata": {
                "traceback":
                    traceback.format_exc(),
            },
        })

        write_result({
            "success": False,
            "error": str(error),
        })

        raise


if __name__ == "__main__":
    main()