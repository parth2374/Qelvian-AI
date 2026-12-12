"use client";

import { ChevronDown, Plus } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { TaskType } from "@/convex/boardCatalog";
import { TYPE_META } from "@/lib/board";
import { cn } from "@/lib/utils";

const ORDER: TaskType[] = ["issue", "bug", "feature"];

export default function NewMenu({
  onSelect,
}: {
  onSelect: (type: TaskType) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            size="lg"
            className="bg-blue-600 text-white hover:bg-blue-600/90"
          />
        }
      >
        <Plus />
        New
        <ChevronDown />
      </DropdownMenuTrigger>

      <DropdownMenuContent align="end" className="min-w-64 p-1.5">
        {ORDER.map((type) => {
          const meta = TYPE_META[type];
          const Icon = meta.icon;

          return (
            <DropdownMenuItem
              key={type}
              onClick={() => onSelect(type)}
              className="gap-3 p-2"
            >
              <span
                className={cn(
                  "grid size-9 shrink-0 place-items-center rounded-lg",
                  meta.tile
                )}
              >
                <Icon className="size-4" />
              </span>

              <span className="flex flex-col">
                <span className="text-sm font-medium">{meta.label}</span>
                <span className="text-xs text-muted-foreground">
                  {meta.description}
                </span>
              </span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}