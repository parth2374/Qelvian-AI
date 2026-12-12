"use client";

import { createContext, useCallback, useContext, useState, type ReactNode } from "react";

import AiWorkflowDialog from "./AiWorkflowDialog";

const AiWorkflowContext = createContext<() => void>(() => {});

export function useAiWorkflow() {
  return useContext(AiWorkflowContext);
}

// Lives outside the sidebar, so closing the mobile sheet cannot unmount the dialog.
export default function AiWorkflowProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const openWorkflow = useCallback(() => setOpen(true), []);

  return (
    <AiWorkflowContext.Provider value={openWorkflow}>
      {children}
      <AiWorkflowDialog open={open} onOpenChange={setOpen} />
    </AiWorkflowContext.Provider>
  );
}