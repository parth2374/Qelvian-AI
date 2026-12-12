"use client";

import { Loader2, Trash2, TriangleAlert } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";

export default function ConfirmDeleteDialog({
  task,
  pending = false,
  onConfirm,
  onCancel,
}: {
  task: { key: string; title: string };
  pending?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !pending) onCancel();
      }}
    >
      <DialogContent
        showCloseButton={false}
        className="gap-0 overflow-hidden p-0 sm:max-w-md"
      >
        <div className="flex items-start gap-3 p-4 sm:p-5">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-red-500/15 text-red-400">
            <TriangleAlert className="size-5" />
          </span>

          <div className="min-w-0 flex-1">
            <DialogTitle>Delete this task?</DialogTitle>

            <DialogDescription className="mt-1.5 wrap-break-word">
              <span className="font-mono text-foreground">{task.key}</span>{" "}
              “{task.title}” will be permanently deleted together with its
              history. This cannot be undone.
            </DialogDescription>
          </div>
        </div>

        <div className="flex flex-col-reverse gap-2 border-t bg-muted/30 p-4 sm:flex-row sm:justify-end sm:p-5">
          <Button variant="outline" disabled={pending} onClick={onCancel}>
            Cancel
          </Button>

          <Button
            variant="destructive"
            disabled={pending}
            onClick={onConfirm}
          >
            {pending ? <Loader2 className="animate-spin" /> : <Trash2 />}
            Delete
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}