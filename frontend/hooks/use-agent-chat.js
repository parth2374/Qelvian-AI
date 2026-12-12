"use client";

import { useEffect, useRef, useState } from "react";
import { useConvexAuth, useMutation, useQuery } from "convex/react";

import { api } from "@/convex/_generated/api";

const ROLES = ["user", "assistant", "system"];

// Drop-in replacement for useState([]) that keeps the agent chat in Convex.
export function useAgentChat(workspaceId) {
    const { isAuthenticated } = useConvexAuth();

    const saved = useQuery(
        api.ide.listChat,
        workspaceId && isAuthenticated ? { backendWorkspaceId: workspaceId } : "skip"
    );

    const appendChat = useMutation(api.ide.appendChat);
    const clearChat = useMutation(api.ide.clearChat);

    const [messages, setMessages] = useState([]);

    const loaded = useRef(false);
    const savedCount = useRef(0);
    const queue = useRef(Promise.resolve());

    useEffect(() => {
        loaded.current = false;
        savedCount.current = 0;
        queue.current = Promise.resolve();
        setMessages([]);
    }, [workspaceId]);

    useEffect(() => {
        if (loaded.current || saved === undefined) return;

        loaded.current = true;

        const restored = saved.map(row => ({
            role: row.role,
            content: row.content,
            ...(row.meta || {}),
        }));

        savedCount.current = restored.length;

        // Anything typed before the history arrived stays after it and is saved below.
        setMessages(previous => [...restored, ...previous]);
    }, [saved]);

    useEffect(() => {
        if (!loaded.current || !workspaceId) return;

        while (savedCount.current < messages.length) {
            const { role, content, ...meta } = messages[savedCount.current];

            savedCount.current += 1;

            queue.current = queue.current
                .then(() => appendChat({
                    backendWorkspaceId: workspaceId,
                    role: ROLES.includes(role) ? role : "assistant",
                    content: String(content ?? ""),
                    meta: Object.keys(meta).length ? meta : undefined,
                }))
                .catch(error => console.error("Failed to save chat message:", error));
        }
    }, [messages, workspaceId, appendChat]);

    useEffect(() => {
        if (!workspaceId) return;

        function handleClear() {
            setMessages([]);
            savedCount.current = 0;

            queue.current = queue.current
                .then(() => clearChat({ backendWorkspaceId: workspaceId }))
                .catch(error => console.error("Failed to clear chat:", error));
        }

        window.addEventListener("ide:clear-chat", handleClear);

        return () => window.removeEventListener("ide:clear-chat", handleClear);
    }, [workspaceId, clearChat]);

    return { messages, setMessages };
}