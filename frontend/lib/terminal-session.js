"use client";

import { Terminal as XTerminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";

import { getTerminalWebSocketUrl } from "@/lib/terminal";
import { useIdeStore } from "@/lib/ide-store";

const BASE_FONT_SIZE = 13;
const FALLBACK_MONO = "Cascadia Code, Consolas, Menlo, monospace";

function terminalFontSize(zoom) {
    return Math.round(BASE_FONT_SIZE * zoom) / 100;
}

function terminalFontFamily() {
    const family = getComputedStyle(document.documentElement).getPropertyValue("--font-ide-mono").trim();

    return family ? `${family}, ${FALLBACK_MONO}` : FALLBACK_MONO;
}

const THEME = { background: "#282629", foreground: "#e4e1e3", cursor: "#e4e1e3", selectionBackground: "#2b60b466", black: "#363233", brightBlack: "#6b6569", red: "#f06a6a", green: "#4cc355", yellow: "#e5c07b", blue: "#6ea0ee", magenta: "#b48ef0", cyan: "#56c8d8", white: "#e4e1e3" };

const MAX_TERMINALS = 8;
const RETRY_LIMIT = 6;
const watchers = new Set();

let sessions = [];
let activeId = null;
let counter = 0;
let snapshot = { list: [], activeId: null };

function publish() {
    snapshot = { activeId, list: sessions.map(({ id, title, status }) => ({ id, title, status })) };
    watchers.forEach(watcher => watcher());
}

class TerminalSession {

    constructor(workspaceId, id) {
        this.workspaceId = workspaceId;
        this.id = id;
        this.title = "bash";
        this.retries = 0;
        this.retryTimer = null;
        this.exited = false;
        this.status = "connecting";
        this.listeners = new Set();
        this.websocket = null;
        this.container = null;
        this.observer = null;
        this.opened = false;
        this.disposed = false;

        this.terminal = new XTerminal({
            cursorBlink: true,
            cursorStyle: "bar",
            fontSize: terminalFontSize(useIdeStore.getState().zoom),
            fontFamily: terminalFontFamily(),
            scrollback: 5000,
            convertEol: true,
            theme: THEME,
        });

        this.fitAddon = new FitAddon();
        this.terminal.loadAddon(this.fitAddon);

        this.terminal.onTitleChange(title => {
            this.title = title || "bash";
            publish();
        });

        this.lastZoom = useIdeStore.getState().zoom;

        this.unsubscribeZoom = useIdeStore.subscribe(state => {
            if (state.zoom === this.lastZoom) return;

            this.lastZoom = state.zoom;
            this.terminal.options.fontSize = terminalFontSize(state.zoom);
            this.refit();
        });

        // Re-measure once the web font has loaded, otherwise the cells are sized for the fallback font.
        document.fonts?.load(`13px ${terminalFontFamily()}`).then(() => {
            if (this.disposed) return;

            const size = this.terminal.options.fontSize;

            this.terminal.options.fontSize = size + 1;
            this.terminal.options.fontSize = size;
            this.refit();
        });

        this.terminal.onData(data => {
            if (this.websocket?.readyState === WebSocket.OPEN) {
                this.websocket.send(data);
            }
        });

        this.handleAgentCompleted = () => {
            if (this.status === "disconnected") this.reconnect();
        };

        window.addEventListener("ide:agent-completed", this.handleAgentCompleted);
        window.addEventListener("online", this.handleAgentCompleted);

        this.connect();
    }

    setStatus(status) {
        this.status = status;
        this.listeners.forEach(listener => listener(status));
        publish();
    }

    subscribe(listener) {
        this.listeners.add(listener);

        return () => this.listeners.delete(listener);
    }

    note(color, text) {
        this.terminal.write(`\r\n\x1b[${color}m${text}\x1b[0m\r\n`);
    }

    connect() {
        if (this.disposed) return;

        this.setStatus("connecting");

        const socket = new WebSocket(getTerminalWebSocketUrl(this.workspaceId));

        socket.binaryType = "arraybuffer";
        this.websocket = socket;

        socket.onmessage = event => {
            if (this.websocket !== socket) return;

            if (typeof event.data === "string") {
                try {
                    const message = JSON.parse(event.data);

                    if (message.type === "ready") {
                        this.retries = 0;
                        this.setStatus("connected");
                    } else if (message.type === "exit") {
                        this.exited = true;
                        this.note("90", message.message);
                    } else if (message.type === "error") {
                        this.note("31", message.message);
                    }
                } catch {
                    this.terminal.write(event.data);
                }

                return;
            }

            this.terminal.write(new Uint8Array(event.data));
        };

        socket.onerror = () => {
            if (this.websocket !== socket) return;

            this.note("31", "Terminal connection error.");
        };

        socket.onclose = () => {
            if (this.websocket !== socket) return;

            this.setStatus("disconnected");

            if (this.exited || this.retries >= RETRY_LIMIT) {
                this.note("90", "Terminal disconnected.");
                return;
            }

            const delay = Math.min(15000, 1000 * 2 ** this.retries++);

            this.note("90", `Connection lost. Reconnecting in ${delay / 1000}s...`);
            this.retryTimer = setTimeout(() => this.reconnect(), delay);
        };
    }

    reconnect() {
        if (this.disposed) return;
        clearTimeout(this.retryTimer);
        this.exited = false;

        const old = this.websocket;

        this.websocket = null;
        old?.close();

        this.note("90", "Starting a new shell...");
        this.connect();
    }

    attach(container) {
        this.container = container;

        if (!this.opened) {
            this.terminal.open(container);
            this.opened = true;
        } else if (this.terminal.element?.parentElement !== container) {
            container.appendChild(this.terminal.element);
        }

        this.observer?.disconnect();
        this.observer = new ResizeObserver(() => this.refit());
        this.observer.observe(container);

        this.refit();
    }

    detach(container) {
        if (this.container !== container) return;
        this.terminal.element?.remove();
        this.observer?.disconnect();
        this.observer = null;
        this.container = null;
    }

    refit() {
        const host = this.container;

        if (!host || !host.offsetWidth || !host.offsetHeight) return;

        try {
            this.fitAddon.fit();
        } catch {
            // Ignore fit errors while the panel is animating.
        }
    }

    focus() {
        this.terminal.focus();
    }

    clear() {
        this.terminal.clear();
    }

    dispose() {
        if (this.disposed) return;

        this.disposed = true;
        clearTimeout(this.retryTimer);
        window.removeEventListener("online", this.handleAgentCompleted);

        window.removeEventListener("ide:agent-completed", this.handleAgentCompleted);
        this.unsubscribeZoom?.();

        const socket = this.websocket;

        this.websocket = null;
        socket?.close();

        this.observer?.disconnect();
        this.listeners.clear();
        this.terminal.dispose();
    }
}

export function subscribeTerminals(watcher) {
    watchers.add(watcher);

    return () => watchers.delete(watcher);
}

export function getTerminalSnapshot() {
    return snapshot;
}

export function createTerminal(workspaceId) {
    if (sessions.length >= MAX_TERMINALS) return null;

    const session = new TerminalSession(workspaceId, ++counter);

    sessions.push(session);
    activeId = session.id;
    publish();

    return session;
}

export function getTerminalSession(workspaceId) {
    if (sessions.some(session => session.workspaceId !== workspaceId)) disposeTerminalSession();

    return sessions.find(session => session.id === activeId) || createTerminal(workspaceId);
}

export function setActiveTerminal(id) {
    activeId = id;
    publish();
}

export function closeTerminal(id) {
    const index = sessions.findIndex(session => session.id === id);

    if (index === -1) return;

    sessions[index].dispose();
    sessions = sessions.filter(session => session.id !== id);

    if (activeId === id) activeId = sessions[Math.max(0, index - 1)]?.id ?? null;

    publish();
}

export function disposeTerminalSession() {
    sessions.forEach(session => session.dispose());
    sessions = [];
    activeId = null;
    publish();
}