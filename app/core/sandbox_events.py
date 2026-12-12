import json
import time

from pathlib import Path


class SandboxEventReader:

    def __init__(
        self,
        workspace: str,
    ):

        self.control_dir = (
            Path(workspace) /
            ".ase"
        )

        self.event_file = (
            self.control_dir /
            "events.jsonl"
        )

    def read_events(
        self,
        offset: int = 0,
    ):

        if not self.event_file.exists():

            return [], offset

        events = []

        with self.event_file.open(
            "r",
            encoding="utf-8",
        ) as file:

            file.seek(offset)

            while True:

                line = file.readline()

                if not line:
                    break

                offset = file.tell()

                line = line.strip()

                if not line:
                    continue

                try:

                    events.append(
                        json.loads(line)
                    )

                except json.JSONDecodeError:

                    continue

        return events, offset