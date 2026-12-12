from crewai import Task


# =========================================================
# RESEARCH TASK
# =========================================================

def create_research_task(
    researcher,
    user_request,
):

    return Task(

        description=f"""
Analyze the repository for the following user request:

{user_request}

Repository workspace:

{researcher.tools[0].workspace}

You are the Researcher.

You MUST inspect the actual repository.

Start by calling:

list_repository_files

Then identify and read the files relevant to the request.

Do not modify anything.

===================================================
AMBIGUITY CHECK
===================================================

The user has requested that you autonomously find and fix a
real bug related to website or API behavior.

This is an intentionally broad bug-discovery task. It is NOT
a request for the user to identify the bug for you.

You MUST investigate the repository before deciding whether
clarification is required.

Follow these steps:

Inspect the repository structure and package configuration.

Read the application entry points, routes, middleware,
and relevant implementation files.

Inspect existing automated tests and identify uncovered
behavior or suspicious implementation details.

Identify a concrete, plausible defect grounded in the
repository code.

Determine whether the defect can be reproduced or verified
using available tools.

Prepare an implementation plan containing only files
necessary to fix the identified defect and add regression
coverage where appropriate.

Do NOT ask the user to identify the bug.

Do NOT ask which file to inspect.

Do NOT ask the user to choose an implementation.

Do NOT request information that can reasonably be discovered
by inspecting the repository or running safe tests.

If your first hypothesis is not supported by evidence,
investigate another candidate.

Return CLARIFICATION NEEDED only if:

An essential product or business requirement cannot be
determined from the request, repository, tests, or existing
behavior; AND

Proceeding would require choosing between materially
different behaviors that cannot safely be inferred.

A broad request to find a bug is NOT, by itself, a reason
to ask for clarification.

If a particular hypothesis cannot be verified, continue
investigating other plausible defects.

Do not claim a defect is reproducible unless you have evidence.

If no defect can be established after reasonable investigation,
report the investigation performed and the evidence obtained.
Do not invent a bug or make arbitrary changes.

===================================================

If the request is sufficiently clear, continue with the
technical research report and implementation plan as specified
below.

The report must include:

1. Repository structure relevant to the task
2. Relevant files
3. Existing implementation
4. Dependencies involved
5. Recommended changes
6. Potential risks

7. IMPLEMENTATION PLAN

The implementation plan MUST be a separate section titled exactly:

## IMPLEMENTATION PLAN

Under this section, list ONLY the files that you expect the
Developer to modify.

For every file, provide:

- File path
- Why the file needs to change
- What will change in that file

Use this exact format:

## IMPLEMENTATION PLAN

### 1. path/to/file.ext
Why:
<why this file needs to change>

Changes:
<what will be changed>

### 2. path/to/another-file.ext
Why:
<why this file needs to change>

Changes:
<what will be changed>

If a file does not need modification, do not include it
in the implementation plan.

The implementation plan must be based on the actual repository
contents you inspected.

IMPORTANT:

This is a shared workspace.

Your job is ONLY to understand the repository.

Do NOT create files.
Do NOT modify files.
Do NOT delete files.
Do NOT commit.
Do NOT push.
""",

        expected_output="""
Either:

A. If clarification is required, output exactly:

## CLARIFICATION NEEDED

Question:
<one concise question>

Why:
<why the answer is required>

Do not include an implementation plan.

OR

B. If the request is sufficiently clear, output a concise,
repository-grounded technical research report containing:

- Relevant files
- Existing architecture
- Important implementation details
- Dependencies
- Recommended implementation
- Risks

Include a clearly separated section titled exactly:

## IMPLEMENTATION PLAN

The implementation plan must contain only files expected
to be modified, with:

- File path
- Why the file needs to change
- What will change

Do not include files merely because they were inspected.
""",

        agent=researcher,
    )


# =========================================================
# DEVELOPMENT TASK
# =========================================================

def create_development_task(
    developer,
    user_request,
    research_report,
    approved_plan
):

    return Task(

        description=f"""
You must actually complete this software engineering task:

{user_request}

Repository workspace:

{developer.tools[0].workspace}

The Researcher has already analyzed the repository.

================ RESEARCH REPORT ================

{research_report}

================ APPROVED IMPLEMENTATION PLAN ================

{approved_plan}

===============================================================

The above implementation plan has been explicitly approved
by the user.

You MUST treat this plan as the source of truth for the files
you are allowed to modify.

===================================================

IMPORTANT PLAN APPROVAL RULES:

1. The user has explicitly approved the implementation plan.

2. ONLY modify files that appear in the approved implementation
   plan.

3. Do not modify unrelated files.

4. Do not create additional files unless they are explicitly
   listed in the approved implementation plan.

5. Do not delete files unless the approved plan explicitly
   requires it.

6. If you discover that another file must be modified, DO NOT
   modify it automatically.

7. Instead, report that the approved plan is insufficient and
   stop before making that additional change.

8. You may read any repository file necessary to understand
   the task, but reading a file does NOT mean you are allowed
   to modify it.

9. The approved plan describes intended changes, not permission
   to make unrelated improvements.

You are the Developer.

The workspace may contain changes from a previous attempt.

IMPORTANT:

A previous model may have partially completed this task before
being interrupted.

Therefore:

1. Inspect the CURRENT workspace.
2. Do not blindly repeat actions that are already completed.
3. If the requested file/change already exists, verify it before
   recreating it.
4. Continue from the current state.
5. Only make changes that are still necessary.

EXECUTION REQUIREMENTS:

You MUST use your tools.

Use:

- list_repository_files
- read_file
- write_file
- move_file
- delete_file
- run_terminal_command
- git_status
- git_diff

as appropriate.

After implementation:

1. Verify important files.
2. Run appropriate validation.
3. Run git_status.
4. Run git_diff.

If the user explicitly requested a commit, use git_commit.

If the user explicitly requested a push, use git_push.

Do NOT merely describe what should be done.

Actually perform the implementation.
""",

        expected_output="""
A concise implementation report containing:

1. Files inspected
2. Files created
3. Files modified
4. Files deleted
5. Verification performed
6. Git diff summary
7. Commit result, if requested
8. Push result, if requested
""",

        agent=developer,
    )


# =========================================================
# TEST TASK
# =========================================================

def create_test_task(
    tester,
    user_request,
    research_report,
    developer_report,
    baseline=False,
    verification_phase="after_change",
):
    # Support both the old baseline flag and the new phase argument.
    is_baseline = baseline or verification_phase == "before_change"

    workspace = tester.tools[0].workspace

    if is_baseline:
        description = f"""

    You are running BASELINE verification.

    The Developer has NOT modified the repository yet.

    Test/build/lint the repository for this request:

    {user_request}

    Repository workspace:

    {workspace}

    ================ RESEARCH REPORT ================

    {research_report}

    ===================================================

    First inspect the project configuration.

    Determine the strongest appropriate test/build/lint commands.

    First identify the project type from its marker files (package.json, pom.xml, build.gradle, go.mod, Cargo.toml, requirements.txt, pyproject.toml, Gemfile, composer.json, Makefile). If there are several projects, verify the one the Developer changed.

    Pick commands for THAT stack, for example:

    Node: npm test / npm run build / npm run lint
    Python: pytest / python -m compileall .
    Maven: mvn -q test
    Gradle: gradle test
    Go: go build ./... and go test ./...
    Rust: cargo check and cargo test
    Ruby: bundle exec rspec
    PHP: vendor/bin/phpunit or php -l on changed files

    Do NOT run npm commands in a non-Node project.

    Do NOT assume every command exists. Confirm it from the
    project configuration first.

    Run the strongest appropriate verification available.

    Record:

    Exact command

    Exit code

    Result

    Relevant failures

    DO NOT modify files.
    DO NOT commit.
    DO NOT push.

    Clearly identify this report as BASELINE VERIFICATION.
    """
    else:
        description = f"""
    You are running AFTER-CHANGE verification.

    The Developer has modified the repository.

    Test the implementation for this request:

    {user_request}

    Repository workspace:

    {workspace}

    ================ RESEARCH REPORT ================

    {research_report}

    ================ DEVELOPER REPORT ================

    {developer_report}

    ===================================================

    You MUST test the actual current workspace.

    First inspect the project configuration.

    Determine the strongest appropriate validation.

    Possible commands include:

    npm test

    npm run build

    npm run lint

    pytest

    Other project-specific validation

    Do NOT assume every command exists.

    Run the strongest appropriate verification available.

    Then inspect:

    git status

    git diff

    If baseline results are available, compare them with the current
    results to identify regressions and pre-existing failures.

    IMPORTANT:

    You are a TESTER.

    Do not modify the implementation.
    Do not create unrelated fixes.
    Do not commit.
    Do not push.

    Report:

    Commands executed

    Exit codes

    Test/build/lint results

    Relevant failures

    Whether failures relate to the requested task

    Whether the implementation appears valid

    Regressions compared with baseline, if evidence is available

    Recommended action
    """

    return Task(
    description=description,
    expected_output="""
    A verification report containing:

    Verification phase

    Commands executed

    Exit codes

    Results and failures

    Whether failures relate to the requested task

    Regression comparison, when baseline evidence is available

    Whether the implementation passed verification

    Recommended action
    """,
    agent=tester,
    )


# =========================================================
# REVIEW TASK
# =========================================================

def create_review_task(
    reviewer,
    user_request,
    research_report,
    developer_report,
    test_report,
):
    return Task(
        description=f"""
    Perform the final code review for this request:
    {user_request}
    Repository workspace:
    {reviewer.tools[0].workspace}
    ================ RESEARCH REPORT ================
    {research_report}
    ================ DEVELOPER REPORT ================
    {developer_report}
    ================ TEST REPORT ================
    {test_report}
    ===================================================
    You are the final reviewer.
    Review the ACTUAL current workspace.
    Inspect:
    1. Git status
    2. Git diff
    3. Important changed files
    4. Whether the requested task is implemented correctly
    5. Whether verification results support the implementation
    Look for:
    - Bugs
    - Missing functionality
    - Regressions
    - Incorrect assumptions
    - Unnecessary changes
    - Poor integration
    - Failed verification
    - Security or data-loss risks
    Do NOT modify files.
    Do NOT commit.
    Do NOT push.
    Do not invent test results or claim commands passed
    unless the supplied verification evidence confirms it.
    Return the report in this exact structure:
    REVIEW STATUS: APPROVED, NEEDS_ATTENTION, or FAILED
    IMPLEMENTATION STATUS
    Explain whether the requested task is implemented.
    FILES REVIEWED
    List the important files inspected.
    VERIFICATION STATUS
    Summarize the supplied verification evidence.
    Clearly identify failed, missing, or unverified tests.
    CORRECTNESS ASSESSMENT
    Explain whether the changes address the requested problem.
    POTENTIAL ISSUES
    List remaining bugs, risks, regressions, or limitations.
    If there are none identified, say so.
    PLAIN ENGLISH SUMMARY
    Write 3-5 sentences explaining:
    - What was broken or needed improvement.
    - What the agent changed.
    - Why the change addresses the problem.
    - Any important remaining limitations.
    The summary must be understandable to a developer
    who has not read the agent transcript.
    FINAL RECOMMENDATION
    APPROVED, NEEDS_ATTENTION, or FAILED
    Use the same verdict for REVIEW STATUS and
    FINAL RECOMMENDATION. Do not approve changes when
    important correctness or verification concerns remain.
    """,
    expected_output="""
    A structured final review containing:
    - REVIEW STATUS
    - IMPLEMENTATION STATUS
    - FILES REVIEWED
    - VERIFICATION STATUS
    - CORRECTNESS ASSESSMENT
    - POTENTIAL ISSUES
    - PLAIN ENGLISH SUMMARY (3-5 sentences)
    - FINAL RECOMMENDATION
    """,
    agent=reviewer,
    )