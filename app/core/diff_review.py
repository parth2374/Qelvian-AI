import re
import hashlib

from dataclasses import dataclass


@dataclass
class DiffHunk:
    id: str
    file_path: str
    header: str
    content: str
    old_start: int | None
    old_count: int | None
    new_start: int | None
    new_count: int | None


HUNK_HEADER_PATTERN = re.compile(
    r"^@@ -(\d+)(?:,(\d+))? "
    r"\+(\d+)(?:,(\d+))? @@.*$"
)


def parse_diff(
    diff: str,
) -> list[DiffHunk]:

    hunks: list[DiffHunk] = []

    current_file = None
    current_header = None
    current_lines = []

    def save_hunk():
        if current_header is None or current_file is None:
            return

        match = HUNK_HEADER_PATTERN.match(
            current_header
        )

        if not match:
            return

        old_start = int(match.group(1))
        old_count = (
            int(match.group(2))
            if match.group(2) is not None
            else 1
        )

        new_start = int(match.group(3))
        new_count = (
            int(match.group(4))
            if match.group(4) is not None
            else 1
        )

        content = "\n".join(
            [current_header] + current_lines
        )

        # Generate a deterministic ID from the hunk's
        # file, header, and content.
        fingerprint = hashlib.sha1(
            (
                current_file
                + "\0"
                + content
            ).encode("utf-8")
        ).hexdigest()[:12]

        hunks.append(
            DiffHunk(
                id=f"hunk-{len(hunks) + 1}-{fingerprint}",
                file_path=current_file,
                header=current_header,
                content=content,
                old_start=old_start,
                old_count=old_count,
                new_start=new_start,
                new_count=new_count,
            )
        )

    for line in diff.splitlines():

        if line.startswith("diff --git "):

            save_hunk()

            current_header = None
            current_lines = []

            parts = line[len("diff --git "):].split(" b/", 1)

            current_file = (
                parts[1].strip().strip('"')
                if len(parts) == 2
                else None
            )
            continue

        if current_header is None and line.startswith("+++ "):

            path = line[4:].strip().strip('"')

            if path == "/dev/null":
                continue

            if path.startswith("b/"):
                path = path[2:]

            current_file = path
            continue

        if line.startswith("@@ "):

            save_hunk()

            current_header = line
            current_lines = []
            continue

        if current_header is not None:
            current_lines.append(line)

    save_hunk()

    return hunks