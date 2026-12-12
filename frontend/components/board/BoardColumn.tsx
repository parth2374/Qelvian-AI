"use client";

import { useState } from "react";
import { Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { BoardColumn as ColumnKey } from "@/convex/boardCatalog";
import type { BoardTask } from "@/lib/board";
import { COLUMNS, DRAG_TYPE } from "@/lib/board";
import { cn } from "@/lib/utils";
import TaskCard from "./TaskCard";

export default function BoardColumn({
  column,
  tasks,
  onDelete,
  onAdd,
  onOpen,
  onReview,
  onMove,
  onDropTask,
}: {
  column: (typeof COLUMNS)[number];
  tasks: BoardTask[];
  onDelete: (task: BoardTask) => void;
  onAdd?: () => void;
  onOpen: (task: BoardTask) => void;
  onReview: (task: BoardTask) => void;
  onMove: (task: BoardTask, column: ColumnKey) => void;
  onDropTask: (taskId: string, column: ColumnKey) => void;
}) {
  const [over, setOver] = useState(false);

  return (
    <section
      className={cn(
        "flex h-fit min-w-0 snap-start flex-col rounded-2xl border p-3 transition-shadow",
        column.panel,
        over && "ring-2 ring-blue-500/60"
      )}
      aria-label={column.label}
      onDragOver={(event) => {
        // Only react to board cards, not files or text dragged from elsewhere.
        if (!event.dataTransfer.types.includes(DRAG_TYPE)) return;

        event.preventDefault();
        event.dataTransfer.dropEffect = "move";
        if (!over) setOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOver(false);
        }
      }}
      onDrop={(event) => {
        event.preventDefault();
        setOver(false);

        const taskId = event.dataTransfer.getData(DRAG_TYPE);
        if (taskId) onDropTask(taskId, column.key);
      }}
    >
      <header className="mb-3 flex items-center gap-2 px-1">
        <span className={cn("size-2 rounded-full", column.dot)} />

        <h2 className="truncate text-sm font-semibold">{column.label}</h2>

        <span className="rounded-full border bg-background/60 px-2 text-xs tabular-nums text-muted-foreground">
          {tasks.length}
        </span>

        {onAdd && (
          <Button
            variant="ghost"
            size="icon-xs"
            className="ml-auto"
            onClick={onAdd}
            aria-label={`Add a task to ${column.label}`}
          >
            <Plus />
          </Button>
        )}
      </header>

      <div className="flex h-fit! min-h-40 min-w-0 flex-1 flex-col gap-2.5">
        {tasks.length === 0 ? (
          <div className="grid flex-1 place-items-center rounded-xl border border-dashed border-foreground/10 bg-background/30 p-4 text-xs text-muted-foreground">
            Drop tasks here
          </div>
        ) : (
          tasks.map((task) => (
            <TaskCard
              key={task._id}
              task={task}
              onDelete={onDelete}
              onOpen={onOpen}
              onReview={onReview}
              onMove={onMove}
            />
          ))
        )}
      </div>
    </section>
  );
}