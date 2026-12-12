const API_URL = (
    process.env.NEXT_PUBLIC_API_URL ||
    "http://localhost:8000"
).replace(/\/$/, "");


export function getTerminalWebSocketUrl(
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
        `/terminal`
    );
}