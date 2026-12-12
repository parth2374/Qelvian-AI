const API_URL = (
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:8000"
).replace(/\/$/, "");


async function parseResponse(
    response
) {

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {

        throw new Error(
            data.detail ||
            data.error ||
            "Workspace request failed."
        );

    }

    return data;
}


export async function getWorkspaceTree(
    workspaceId
) {

    const response =
        await fetch(
            `${API_URL}/api/workspaces/${workspaceId}/tree`,
            {
                cache: "no-store",
            }
        );

    return parseResponse(
        response
    );
}


export async function readWorkspaceFile(
    workspaceId,
    path
) {

    const response =
        await fetch(
            `${API_URL}/api/workspaces/${workspaceId}/file?path=${encodeURIComponent(path)}`,
            {
                cache: "no-store",
            }
        );

    return parseResponse(
        response
    );
}


export async function saveWorkspaceFile(
    workspaceId,
    path,
    content
) {

    const response =
        await fetch(
            `${API_URL}/api/workspaces/${workspaceId}/file`,
            {
                method: "PUT",

                headers: {
                    "Content-Type":
                        "application/json",
                },

                body: JSON.stringify({
                    path,
                    content,
                }),
            }
        );

    return parseResponse(
        response
    );
}

export function getWorkspaceEventsWebSocketUrl(
    workspaceId
) {

    const websocketUrl =
        API_URL
            .replace(/^https:\/\//, "wss://")
            .replace(/^http:\/\//, "ws://");

    return (
        `${websocketUrl}` +
        `/ws/workspaces/` +
        `${encodeURIComponent(workspaceId)}` +
        `/files`
    );
}

export async function getWorkspaceStatus(
    workspaceId
) {
    const response = await fetch(
            `/api/workspaces/backend-status?backendWorkspaceId=${encodeURIComponent(workspaceId)}`,
            {
                cache: "no-store",
            }
        );

    return parseResponse(
        response
    );
}

export async function getWorkspaceRunConfigs(workspaceId) {
    const response = await fetch(`${API_URL}/api/workspaces/${encodeURIComponent(workspaceId)}/run-configs`, { cache: "no-store" });

    return parseResponse(response);
}

export async function getWorkspacePreview(
    workspaceId
) {

    const response =
        await fetch(
            `${API_URL}/api/workspaces/${workspaceId}/preview`,
            {
                cache: "no-store",
            }
        );

    return parseResponse(
        response
    );
}


export async function createWorkspaceEntry(
    workspaceId,
    path,
    type = "file",
    content = ""
) {

    const response =
        await fetch(
            `${API_URL}/api/workspaces/${encodeURIComponent(workspaceId)}/entries`,
            {
                method: "POST",

                headers: {
                    "Content-Type":
                        "application/json",
                },

                body: JSON.stringify({
                    path,
                    type,
                    content,
                }),
            }
        );

    return parseResponse(
        response
    );
}

export async function renameWorkspaceEntry(
    workspaceId,
    path,
    newPath
) {

    const response =
        await fetch(
            `${API_URL}/api/workspaces/${encodeURIComponent(workspaceId)}/entries/rename`,
            {
                method: "POST",

                headers: {
                    "Content-Type":
                        "application/json",
                },

                body: JSON.stringify({
                    path,
                    newPath,
                }),
            }
        );

    return parseResponse(
        response
    );
}

export async function deleteWorkspaceEntry(
    workspaceId,
    path
) {

    const response =
        await fetch(
            `${API_URL}/api/workspaces/${encodeURIComponent(workspaceId)}/entries?path=${encodeURIComponent(path)}`,
            {
                method: "DELETE",
            }
        );

    return parseResponse(
        response
    );
}

export async function searchWorkspace(
    workspaceId,
    query,
    {
        caseSensitive = false,
        regex = false,
        signal,
    } = {}
) {

    const params =
        new URLSearchParams({
            q: query,
            caseSensitive: String(caseSensitive),
            regex: String(regex),
        });

    const response =
        await fetch(
            `${API_URL}/api/workspaces/${encodeURIComponent(workspaceId)}/search?${params}`,
            {
                cache: "no-store",
                signal,
            }
        );

    return parseResponse(
        response
    );
}

export async function getWorkspaceGitStatus(
    workspaceId
) {

    const response =
        await fetch(
            `${API_URL}/api/workspaces/${encodeURIComponent(workspaceId)}/git/status`,
            {
                cache: "no-store",
            }
        );

    return parseResponse(
        response
    );
}