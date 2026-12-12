from typing import Any


def _result_passed(result: dict[str, Any]) -> bool:
    """Determine success from the actual process exit code."""
    return result.get("exit_code") == 0


def _render_test_table(
    results: list[dict[str, Any]],
) -> str:
    """Render command results without inventing missing exit codes."""
    if not results:
        return "| No verification results recorded | — | Not run |"

    rows = []

    for result in results:
        command = str(result.get("command", "Unknown command"))
        exit_code = result.get("exit_code")

        if exit_code is None:
            exit_display = "Not recorded"
            outcome = "Not recorded"
        else:
            exit_display = str(exit_code)
            outcome = "Passed" if exit_code == 0 else "Failed"

        # Prevent a command string from breaking the Markdown table.
        command = command.replace("|", r"\|").replace("\n", " ")

        rows.append(
            f"| `{command}` | {exit_display} | {outcome} |"
        )

    return "\n".join(rows)


def calculate_confidence(
    baseline: list[dict[str, Any]],
    after: list[dict[str, Any]],
    final: list[dict[str, Any]],
    review_status: str,
) -> str:
    """
    Calculate a categorical confidence level using recorded
    test outcomes and the review verdict.
    """
    status = review_status.strip().upper()

    if status in {"FAILED", "REJECTED"}:
        return "Low"

    if any(
        result.get("exit_code") is None
        for result in final
    ):
        return "Low"

    if any(
        result.get("exit_code") != 0
        for result in final
    ):
        return "Low"

    if status in {
        "NEEDS_ATTENTION",
        "CHANGES_REQUESTED",
        "PENDING",
        "UNKNOWN",
    }:
        return "Medium"

    if status not in {"APPROVED", "PASSED"}:
        return "Medium"

    if not final:
        return "Low"

    # A passing final test suite and explicit reviewer approval
    # are required for High confidence.
    return "High"


def _extract_plain_english_summary(
    review_report: str,
) -> str:
    """Extract only the reviewer's designated summary section."""
    heading = "## PLAIN ENGLISH SUMMARY"
    normalized = review_report.replace("\r\n", "\n")

    start = normalized.upper().find(heading)

    if start == -1:
        return (
            "No structured plain-English summary was provided "
            "by the reviewer."
        )

    summary_start = start + len(heading)
    remainder = normalized[summary_start:].strip()

    # Stop at the next Markdown heading.
    summary_lines = []

    for line in remainder.splitlines():
        if line.lstrip().startswith("#"):
            break

        summary_lines.append(line)

    summary = "\n".join(summary_lines).strip()

    if not summary:
        return "The reviewer did not provide a summary."

    return summary


def build_evidence_report(
    *,
    task: str,
    branch: str,
    baseline_tests: list[dict[str, Any]],
    after_tests: list[dict[str, Any]],
    final_tests: list[dict[str, Any]],
    changed_files: list[str],
    review_report: str,
    confidence: str,
) -> str:
    """Build the Markdown evidence report for a pull request."""
    summary = _extract_plain_english_summary(review_report)

    review_status = "UNKNOWN"

    for line in review_report.splitlines():
        stripped = line.strip().upper()

        if stripped.startswith("REVIEW STATUS:"):
            review_status = stripped.split(":", 1)[1].strip()
            break

        if stripped in {
            "APPROVED",
            "NEEDS_ATTENTION",
            "FAILED",
            "REJECTED",
        }:
            review_status = stripped
            break

    # Recalculate confidence from recorded results rather than
    # trusting a model-generated confidence claim.
    calculated_confidence = calculate_confidence(
        baseline_tests,
        after_tests,
        final_tests,
        review_status,
    )

    files_section = (
        "\n".join(f"- `{path}`" for path in changed_files)
        if changed_files
        else "- No changed files recorded"
    )

    return f"""# Autonomous Engineer Evidence

## Summary

{task.strip() or "No task description provided."}

## Branch

`{branch}`

## Files Changed

{files_section}

## Verification

### Before Changes

| Command | Exit Code | Result |
|---|---:|---|
{_render_test_table(baseline_tests)}

### After Changes

| Command | Exit Code | Result |
|---|---:|---|
{_render_test_table(after_tests)}

### Final Verification

| Command | Exit Code | Result |
|---|---:|---|
{_render_test_table(final_tests)}

## Plain-English Summary

{summary}

## Review

{review_status}

## Confidence

{calculated_confidence}

## Agent Branch

`{branch}`
"""