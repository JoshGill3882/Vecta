"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Pencil, Trash2 } from "lucide-react";

import { CategoryChip } from "@/src/shared/components/category-chip";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/src/shared/components/ui/alert-dialog";
import { Button } from "@/src/shared/components/ui/button";
import { useServerAction } from "@/src/shared/hooks/use-server-action";
import type { CategoryDTO } from "@/src/shared/lib/dtos/categories";
import { cn } from "@/src/shared/lib/utils";

import { deleteCategoryAction } from "@/src/features/categories/actions";
import { categoryTasksHref } from "@/src/features/tasks/lib/task-links";

/** How the task count is drawn, as plain text or as a link. */
const COUNT_CLASS = "text-text-faint shrink-0 text-[12.5px] whitespace-nowrap";

/** One row of the category list: chip, task count, and the edit/delete controls.
 *
 * The count links to the task list narrowed to the category, closed tasks
 * included, as the count is. A count of none is plain text, since the list it
 * would open is empty.
 */
export function CategoryRow({
  category,
  taskCount,
  needle,
  onEdit,
  onDeleted,
}: {
  category: CategoryDTO;
  taskCount: number;
  /** The page's search, already normalised, to mark in the name. Empty marks nothing. */
  needle: string;
  onEdit: () => void;
  /** Fired after a successful delete.
   *
   * The row (and the Delete button that opened the confirm dialog) unmounts on
   * refresh, so the parent restores focus to a landmark that survives rather
   * than letting it fall to `<body>`.
   */
  onDeleted: () => void;
}) {
  const runAction = useServerAction();
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();
  const count = `${taskCount} ${taskCount === 1 ? "task" : "tasks"}`;

  // `deleteCategoryAction` takes a bare id — it isn't driven by useActionState,
  // so it's called directly inside a transition to get a pending flag.
  /** Deletes the category, closes the confirmation and tells the list. */
  function confirmDelete() {
    startTransition(async () => {
      await runAction(deleteCategoryAction(category.id), {
        success: `“${category.name}” deleted`,
        beforeRefresh: () => {
          setConfirming(false);
          onDeleted();
        },
      });
    });
  }

  return (
    <div className="border-border/60 hover:bg-surface-2/60 flex items-center gap-3 border-b px-4 py-[13px] transition-colors last:border-b-0">
      <CategoryChip
        name={category.name}
        color={category.color}
        needle={needle}
        className="min-w-0"
      />
      <span className="flex-1" />
      {taskCount === 0 ? (
        <span className={COUNT_CLASS}>{count}</span>
      ) : (
        // Named with the category too, since a list of "12 tasks" links would
        // not say which is which. On a touch screen it grows to a 44px target,
        // which the row's own 44px buttons already leave room for.
        <Link
          href={categoryTasksHref(category)}
          aria-label={`${count} in ${category.name}`}
          className={cn(
            COUNT_CLASS,
            "focus-visible:ring-ring/50 rounded underline-offset-2 outline-none hover:underline focus-visible:ring-2 pointer-coarse:inline-flex pointer-coarse:min-h-11 pointer-coarse:items-center"
          )}
        >
          {count}
        </Link>
      )}

      <div className="flex gap-0.5">
        <Button
          variant="ghost"
          size="icon"
          onClick={onEdit}
          aria-label={`Edit ${category.name}`}
          title="Edit"
        >
          <Pencil className="size-[15px]" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setConfirming(true)}
          aria-label={`Delete ${category.name}`}
          title="Delete"
        >
          <Trash2 className="size-[15px]" />
        </Button>
      </div>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{category.name}”?</AlertDialogTitle>
            <AlertDialogDescription>
              {taskCount === 0
                ? "No tasks use this category."
                : `${count} won't be deleted - they'll just become uncategorised.`}{" "}
              This can&apos;t be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={pending}
              onClick={(e) => {
                // Keep the dialog mounted while the action is in flight, so the
                // pending state is visible and an error can be surfaced.
                e.preventDefault();
                confirmDelete();
              }}
            >
              {pending ? "Deleting…" : "Delete category"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
