const API_URL = (
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:8000"
).replace(/\/$/, "");


async function parseResponse(response) {

    const data = await response.json();

    if (!response.ok || data.success === false) {

        const error = new Error(
            data.error ||
            data.message ||
            "Backend request failed."
        );

        // Lets callers react to a specific problem,
        // for example code === "workspace_busy".
        error.code = data.code;
        error.data = data;

        throw error;
    }

    return data;
}

export async function stopJob(jobId) {

    const response = await fetch(
        `${API_URL}/api/run/${encodeURIComponent(jobId)}/stop`,
        {
            method: "POST",
        }
    );

    return parseResponse(response);
}

export async function approvePlan(
    jobId,
    plan
) {

    const response = await fetch(
        `${API_URL}/api/run/${encodeURIComponent(
            jobId
        )}/approve-plan`,
        {
            method: "POST",

            headers: {
                "Content-Type":
                    "application/json",
            },

            body: JSON.stringify({
                plan,
            }),
        }
    );

    return parseResponse(
        response
    );
}

export async function createWorkspace(
    repositoryUrl
) {

    const response = await fetch(
        `${API_URL}/api/workspaces`,
        {
            method: "POST",

            headers: {
                "Content-Type": "application/json",
            },

            body: JSON.stringify({
                repositoryUrl,
            }),
        }
    );

    return parseResponse(
        response
    );
}


export async function executeTask(
    repositoryUrl,
    task,
    onEvent,
    onJobCreated,
    githubIssueUrl
) {

    // -----------------------------------------------------
    // Start job
    // -----------------------------------------------------

    const payload = {
        repositoryUrl,
        task,
        githubIssueUrl: githubIssueUrl || "",
    };

    const response = await fetch(
        `${API_URL}/api/run`,
        {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify(payload),
        }
    );

    const data = await parseResponse(response);

    const jobId =
        data.job_id;

    if (!jobId) {

        throw new Error(
            "Backend did not return a job ID."
        );
    }

    if (onJobCreated) {
        onJobCreated(jobId);
    }

    // -----------------------------------------------------
    // Poll events + job status
    // -----------------------------------------------------

    let cursor = 0;

    while (true) {

        // -------------------------------------------------
        // Fetch new events
        // -------------------------------------------------

        const eventsResponse =
            await fetch(
                `${API_URL}/api/run/${jobId}/events?after=${cursor}`,
                {
                    cache: "no-store",
                }
            );

        const eventsData =
            await parseResponse(
                eventsResponse
            );


        // -------------------------------------------------
        // Send events to frontend
        // -------------------------------------------------

        for (const event of eventsData.events || []) {

            cursor++;

            if (onEvent) {
                onEvent(event);
            }
        }


        // -------------------------------------------------
        // Check job status
        // -------------------------------------------------

        const statusResponse =
            await fetch(
                `${API_URL}/api/run/${jobId}`,
                {
                    method: "GET",
                    cache: "no-store",
                }
            );

        const statusData =
            await parseResponse(
                statusResponse
            );
        
        if (statusData.status === "awaiting_hunk_review") {
            const hunkData = await getJobHunks(jobId);

            return {
                success: true,
                status: "awaiting_hunk_review",
                jobId,
                hunks: hunkData.hunks || [],
                changedFiles: statusData.changed_files || [],
                diff: statusData.diff || "",
                result: "Review the proposed changes before applying them.",
                model: statusData.model || "Unknown",
            };
        }


        // -------------------------------------------------
        // Completed
        // -------------------------------------------------

        if (
            statusData.status === "completed"
        ) {

            return {
                success: true,

                result:
                    statusData.result ||
                    "",

                output:
                    statusData.output ||
                    "",

                model:
                    statusData.model ||
                    "Unknown",

                status:
                    statusData.status,

                diff:
                    statusData.diff ||
                    "",

                changedFiles:
                    statusData.changed_files ||
                    [],

                pullRequest:
                    statusData.pull_request || null,

                prUrl:
                    statusData.pr_url || null,

                branch:
                    statusData.branch || null,

                evidence:
                    statusData.evidence || null,

                jobId,
            };
        }

        // -------------------------------------------------
        // Cancelled
        // -------------------------------------------------

        if (statusData.status === "cancelled") {

            return {
                success: false,
                cancelled: true,
                status: "cancelled",
                result: "",
                output: "",
                model: statusData.model || "Unknown",
                diff: "",
                changedFiles: [],
                jobId,
            };
        }

        // -------------------------------------------------
        // Failed
        // -------------------------------------------------

        if (
            statusData.status === "failed"
        ) {

            throw new Error(
                statusData.error ||
                "Autonomous engineer failed."
            );
        }


        // -------------------------------------------------
        // Wait before polling again
        // -------------------------------------------------

        await new Promise(
            resolve =>
                setTimeout(
                    resolve,
                    800
                )
        );
    }
}

export async function executeWorkspaceTask(
    workspaceId,
    task,
    onEvent,
    onJobCreated,
    agentConfig,
    options = {}
) {

    // -------------------------------------------------
    // Start agent job
    // -------------------------------------------------

    const response =
        await fetch(
            `${API_URL}/api/workspaces/${encodeURIComponent(
                workspaceId
            )}/agent`,
            {
                method: "POST",

                headers: {
                    "Content-Type":
                        "application/json",
                },

                body: JSON.stringify({ task, agentConfig: agentConfig ?? undefined, startStage: options.startStage || undefined, model: options.model || undefined }),
            }
        );


    const data =
        await parseResponse(
            response
        );


    const jobId =
        data.job_id;


    if (!jobId) {

        throw new Error(
            "Backend did not return a job ID."
        );

    }

    if (onJobCreated) { onJobCreated(jobId); }

    // -------------------------------------------------
    // Poll events
    // -------------------------------------------------

    let cursor = 0;


    while (true) {

        // ---------------------------------------------
        // Fetch events
        // ---------------------------------------------

        const eventsResponse =
            await fetch(
                `${API_URL}/api/run/${jobId}/events?after=${cursor}`,
                {
                    cache:
                        "no-store",
                }
            );


        const eventsData =
            await parseResponse(
                eventsResponse
            );


        // ---------------------------------------------
        // Forward events
        // ---------------------------------------------

        for (
            const event
            of eventsData.events || []
        ) {

            cursor++;


            if (onEvent) {

                onEvent(
                    event
                );

            }

        }


        // ---------------------------------------------
        // Get job status
        // ---------------------------------------------

        const statusResponse =
            await fetch(
                `${API_URL}/api/run/${jobId}`,
                {
                    method:
                        "GET",

                    cache:
                        "no-store",
                }
            );


        const statusData =
            await parseResponse(
                statusResponse
            );

        if (statusData.status === "awaiting_hunk_review") {
            const hunkData = await getJobHunks(jobId);

            return {
                success: true,
                status: "awaiting_hunk_review",
                jobId,
                hunks: hunkData.hunks || [],
                changedFiles: statusData.changed_files || [],
                diff: statusData.diff || "",
                result: "Review the proposed changes before applying them.",
                model: statusData.model || "Unknown",
            };
        }

        // ---------------------------------------------
        // Completed
        // ---------------------------------------------

        if (
            statusData.status ===
            "completed"
        ) {

            return {

                success:
                    true,

                result:
                    statusData.result ||
                    "",

                output:
                    statusData.output ||
                    "",

                model:
                    statusData.model ||
                    "Unknown",

                status:
                    statusData.status,

                diff:
                    statusData.diff ||
                    "",

                changedFiles:
                    statusData.changed_files ||
                    [],

                pullRequest:
                    statusData.pull_request || null,

                prUrl:
                    statusData.pr_url || null,

                branch:
                    statusData.branch || null,

                evidence:
                    statusData.evidence || null,

                jobId,

            };

        }

        // -------------------------------------------------
        // Cancelled
        // -------------------------------------------------

        if (statusData.status === "cancelled") {

            return {
                success: false,
                cancelled: true,
                status: "cancelled",
                result: "",
                output: "",
                model: statusData.model || "Unknown",
                diff: "",
                changedFiles: [],
                jobId,
            };
        }

        // ---------------------------------------------
        // Failed
        // ---------------------------------------------

        if (
            statusData.status ===
            "failed"
        ) {

            throw new Error(
                statusData.error ||
                "Autonomous engineer failed."
            );

        }


        // ---------------------------------------------
        // Wait
        // ---------------------------------------------

        await new Promise(
            resolve =>
                setTimeout(
                    resolve,
                    700
                )
        );

    }

}

export async function getJobHunks(jobId) {
    const response = await fetch(
        `${API_URL}/api/run/${encodeURIComponent(
            jobId
        )}/hunks`,
        {
            cache: "no-store",
        }
    );

    return parseResponse(response);
}

export async function applyHunks(
    jobId,
    acceptedHunks
) {
    const response = await fetch(
        `${API_URL}/api/run/${encodeURIComponent(
            jobId
        )}/apply-hunks`,
        {
            method: "POST",
            headers: {
                "Content-Type":
                    "application/json",
            },
            body: JSON.stringify({
                accepted_hunks:
                    acceptedHunks,
            }),
        }
    );

    return parseResponse(response);
}

// Starts an agent job in a workspace and returns its job id right away.
// (executeWorkspaceTask does the same but also blocks while polling.)
export async function startWorkspaceJob(
    workspaceId,
    task,
    agentConfig,
    options = {}
) {

    const response = await fetch(
        `${API_URL}/api/workspaces/${encodeURIComponent(
            workspaceId
        )}/agent`,
        {
            method: "POST",

            headers: {
                "Content-Type": "application/json",
            },

            body: JSON.stringify({
                task,
                agentConfig: agentConfig ?? undefined,
                startStage: options.startStage ?? undefined,
                replaceActive: options.replaceActive ?? undefined,
            }),
        }
    );

    const data = await parseResponse(response);

    if (!data.job_id) {
        throw new Error("Backend did not return a job ID.");
    }

    return data.job_id;
}

export async function getJobStatus(jobId) {

    const response = await fetch(
        `${API_URL}/api/run/${encodeURIComponent(jobId)}`,
        {
            cache: "no-store",
        }
    );

    return parseResponse(response);
}

export async function getModels() {
    const response = await fetch(`${API_URL}/api/models`, { cache: "no-store" });

    return parseResponse(response);
}

export async function undoJob(jobId) {
    const response = await fetch(`${API_URL}/api/run/${encodeURIComponent(jobId)}/undo`, { method: "POST" });

    return parseResponse(response);
}

export async function answerClarification(jobId, answer) {
    const response = await fetch(`${API_URL}/api/run/${encodeURIComponent(jobId)}/clarification`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ answer }) });

    return parseResponse(response);
}