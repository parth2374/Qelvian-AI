"use client";

import { useBoardNotifications } from "@/hooks/use-board-notifications";

// Renders nothing. Mounted once in the dashboard layout.
export default function BoardNotifier() {
  useBoardNotifications();

  return null;
}