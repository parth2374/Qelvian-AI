import { useIdeStore } from "@/lib/ide-store";
import { getTerminalSession } from "@/lib/terminal-session";

export function runInTerminal(workspaceId, command) {
    const text = command.trim();

    if (!workspaceId || !text) return;

    useIdeStore.getState().setBottomTab("terminal");
    useIdeStore.getState().setMobilePane("terminal");

    const session = getTerminalSession(workspaceId);

    if (session.status === "connected") {
        session.websocket.send(`${text}\r`);
        return;
    }

    const unsubscribe = session.subscribe(status => {
        if (status !== "connected") return;

        unsubscribe();
        session.websocket.send(`${text}\r`);
    });

    if (session.status === "disconnected") session.reconnect();
}