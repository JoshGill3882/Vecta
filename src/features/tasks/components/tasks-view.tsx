"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ListIcon, Plus, SearchIcon } from "lucide-react";

import { PINNED_BAR } from "@/src/shared/components/pinned-bar";
import { PinnedLayer, PinnedStack } from "@/src/shared/components/pinned-stack";
import { Button } from "@/src/shared/components/ui/button";
import { useServerAction, type FailureHandler } from "@/src/shared/hooks/use-server-action";
import type { CategoryDTO } from "@/src/shared/lib/dtos/categories";
import type { TaskDTO, TaskStatus } from "@/src/shared/lib/dtos/tasks";
import { suggestCategoryColor } from "@/src/shared/lib/palette";
import { TASK_STATUSES } from "@/src/shared/lib/task-status";
import { cn } from "@/src/shared/lib/utils";

import { createCategoryAction } from "@/src/features/categories/actions";
import { createTaskAction, updateTaskAction, deleteTaskAction } from "@/src/features/tasks/actions";
import {
  TaskFormDialog,
  type TaskFormValues,
} from "@/src/features/tasks/components/dialog/task-form-dialog";
import {
  TaskSection,
  taskSectionHeaderId,
} from "@/src/features/tasks/components/list/task-section";
import {
  describeNoMatches,
  TasksEmptyState,
  tasksEmptyStateHeadingId,
} from "@/src/features/tasks/components/tasks-empty-state";
import { ActiveFilters } from "@/src/features/tasks/components/toolbar/active-filters";
import {
  TasksToolbar,
  tasksSearchFieldId,
} from "@/src/features/tasks/components/toolbar/tasks-toolbar";
import { useSectionCollapse } from "@/src/features/tasks/hooks/use-section-collapse";
import { useTaskNarrowing } from "@/src/features/tasks/hooks/use-task-narrowing";
import { narrowTasks } from "@/src/features/tasks/lib/task-search";
import { useTaskSort } from "@/src/features/tasks/hooks/use-task-sort";
import { sortTasks, TaskSort } from "@/src/features/tasks/lib/task-sort";
import { CollapsedMap } from "@/src/features/tasks/lib/section-collapse";
import { CLOSED_PAGE_SIZE } from "@/src/features/tasks/lib/show-more";

/** Tasks view — the content of the `/` route.
 *
 * Kept separate from page.tsx so the route stays thin (auth + data fetching)
 * while this owns the presentation.
 *
 * A Client Component, because the whole view is one interactive unit: the
 * collapsed sections read a stored preference and the "New task" action owns dialog
 * state. Reads still happen on the server; the data arrives as props.
 */
export function TasksView({
  tasks,
  categories,
  initialSort,
  initialCollapsed,
}: {
  tasks: TaskDTO[];
  categories: CategoryDTO[];
  initialSort: TaskSort;
  initialCollapsed: CollapsedMap;
}) {
  const runAction = useServerAction();
  const narrowing = useTaskNarrowing(categories);
  const sections = useSectionCollapse(narrowing.narrowed, initialCollapsed);

  // A successful delete unmounts the card that opened the confirm dialog, so its
  // focus has nowhere to return — the shared restore lands on `<body>`. Record
  // the deleted task's status and, once the refreshed list has rendered, move
  // focus to that section's header instead of leaving the user at the top.
  const pendingSectionFocus = useRef<TaskStatus | null>(null);
  useEffect(() => {
    const status = pendingSectionFocus.current;
    if (!status) return;
    pendingSectionFocus.current = null;
    const target =
      document.getElementById(taskSectionHeaderId(status)) ??
      document.getElementById(tasksEmptyStateHeadingId) ??
      document.getElementById(tasksSearchFieldId);
    target?.focus();
  }, [tasks]);

  // One dialog serves create and edit; `openedOn` is the task it opens on -
  // undefined opens the create form, a task opens it in view mode. It says
  // nothing about what a save does: the dialog can create a task and then edit
  // it without reopening, so each save is told by the form which task it is for.
  // The open flag is held separately from the task because Radix keeps content
  // mounted through the close animation: clearing the task to close it would
  // flip the dialog back to its create copy for the duration of the fade.
  const [formOpen, setFormOpen] = useState(false);
  const [openedOn, setOpenedOn] = useState<TaskDTO | undefined>(undefined);

  const categoriesById = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories]
  );

  const { value: sort, set: setSort } = useTaskSort(initialSort);

  // One "now" per render, so every card measures its due date against the same
  // moment the due-date filter does.
  const now = new Date();

  // Bucket once per render rather than filtering the list once per section, then
  // put each bucket in the chosen order. Not memoised: the due-date filter reads
  // the clock, so the result can change on any render, and narrowing a list
  // already in memory costs less than deciding when it may be reused.
  const matched = narrowTasks(tasks, narrowing.narrowing, now);
  const buckets = new Map(TASK_STATUSES.map((status) => [status.id, [] as TaskDTO[]]));
  for (const task of matched) buckets.get(task.status)?.push(task);
  const byStatus = new Map(
    [...buckets].map(([status, bucket]) => [status, sortTasks(bucket, sort)])
  );
  const matchCount = matched.length;

  /** Creates or updates a task, depending on whether the form is editing one.
   *
   * @param task The task the form is editing, or undefined for a new one.
   * @param values The submitted form values.
   * @param onFailure The form's own reporting, which places field errors under their fields.
   * @returns The saved task, or null if the save failed.
   */
  function saveTask(
    task: TaskDTO | undefined,
    values: TaskFormValues,
    onFailure: FailureHandler
  ): Promise<TaskDTO | null> {
    return runAction(task ? updateTaskAction(task.id, values) : createTaskAction(values), {
      success: task ? "Changes saved" : "Task created",
      onFailure,
    });
  }

  /** Deletes a task and aims focus at the section it lived under.
   *
   * @param task The task to delete.
   * @returns Whether it was deleted, which is what closes the confirm dialog.
   */
  async function deleteTask(task: TaskDTO): Promise<boolean> {
    const deleted = await runAction(deleteTaskAction(task.id), {
      success: "Task deleted",
      // Recorded before the refresh, because the card holding focus is gone once
      // the list re-renders.
      beforeRefresh: () => {
        pendingSectionFocus.current = task.status;
      },
    });
    return deleted !== null;
  }

  /** Creates a category from the task dialog, colouring it from the palette.
   *
   * @param name The new category name.
   * @returns The created category, or null if it failed.
   */
  function createCategory(name: string): Promise<CategoryDTO | null> {
    const formData = new FormData();
    formData.set("name", name);
    formData.set("color", suggestCategoryColor(categories.length));

    return runAction(createCategoryAction(null, formData), { success: "Category created" });
  }

  /** Opens the task dialog with no task loaded, ready to create one. */
  function openCreate() {
    setOpenedOn(undefined);
    setFormOpen(true);
  }

  /** Opens the task dialog on an existing task.
   *
   * @param task The task to show.
   */
  function openEdit(task: TaskDTO) {
    setOpenedOn(task);
    setFormOpen(true);
  }

  const noMatches = describeNoMatches(narrowing.query, {
    byDue: narrowing.dueBuckets.size > 0,
    byCategory: narrowing.categoryIds.size > 0,
  });

  return (
    <PinnedStack>
      {/* The heading, New task, the search and filters, and the filters on pin
          below the top bar as one bar, and each status section's heading pins
          beneath it. The bar reaches up into the page's top padding, so once
          pinned its heading has room above it rather than touching the top
          bar; flow-root keeps the last row's bottom margin inside it, so the
          list never shows through a gap under the bar. */}
      <PinnedLayer level={0} className={cn(PINNED_BAR, "-mt-3.5 flow-root pt-3.5")}>
        {/* One row at every width, as on the Logs page, so the pinned bar is no
            taller than it needs to be on a phone. Below 520px the button shrinks
            to its icon and sits level with the heading rather than the subtitle's
            last line, so a subtitle that wraps flows beside it without squeezing
            it or moving it. The subtitle's length varies with the data, and on a
            narrow screen it is the part most likely to wrap. Categories' header
            does the same. */}
        <header className="mb-[18px] flex items-end justify-between gap-4 max-[520px]:items-start">
          <div className="min-w-0">
            <h1 className="text-[23px] font-semibold tracking-[-0.02em]">Your tasks</h1>
            <p role="status" className="text-text-3 mt-1 text-[13.5px]">
              {narrowing.narrowed
                ? `${matchCount} of ${tasks.length} ${tasks.length === 1 ? "task" : "tasks"}`
                : `${tasks.length} ${tasks.length === 1 ? "task" : "tasks"} across ${categories.length} ${categories.length === 1 ? "category" : "categories"}`}
            </p>
          </div>
          {/* The label is hidden visually rather than removed, so a screen
              reader still names the icon-only button, and `title` names it for
              a pointer. */}
          <Button
            size="lg"
            onClick={openCreate}
            title="New task"
            className="max-[520px]:size-11 max-[520px]:gap-0 max-[520px]:px-0"
          >
            <Plus className="size-4" />
            <span className="max-[520px]:sr-only">New task</span>
          </Button>
        </header>

        {tasks.length > 0 && (
          <>
            <TasksToolbar
              query={narrowing.query}
              onQueryChange={narrowing.setQuery}
              categories={categories}
              selectedCategoryIds={narrowing.categoryIds}
              onSelectedCategoryIdsChange={narrowing.setCategoryIds}
              selectedDueBuckets={narrowing.dueBuckets}
              onSelectedDueBucketsChange={narrowing.setDueBuckets}
              sort={sort}
              onSortChange={setSort}
            />
            <ActiveFilters narrowing={narrowing} categories={categories} />
          </>
        )}
      </PinnedLayer>

      {tasks.length === 0 ? (
        <TasksEmptyState icon={ListIcon} heading="No tasks yet">
          Create your first task with the New task button.
        </TasksEmptyState>
      ) : matchCount === 0 ? (
        <TasksEmptyState
          icon={SearchIcon}
          heading="No matching tasks"
          action={{ label: noMatches.action, onClick: narrowing.clear }}
        >
          {noMatches.detail}
        </TasksEmptyState>
      ) : (
        TASK_STATUSES.map((status) => {
          const inStatus = byStatus.get(status.id) ?? [];
          // A status with nothing in it is noise while narrowing - drop it until the narrowing clears
          if (narrowing.narrowed && inStatus.length === 0) return null;
          return (
            <TaskSection
              key={status.id}
              status={status.id}
              label={status.label}
              tasks={inStatus}
              categoriesById={categoriesById}
              collapsed={sections.isCollapsed(status.id)}
              onCollapsedChange={(next) => sections.setCollapsed(status.id, next)}
              onEdit={openEdit}
              onDelete={deleteTask}
              needle={narrowing.narrowing.needle}
              now={now}
              // Closed holds every task ever finished, so it alone is drawn a set at a time
              pageSize={status.id === "closed" ? CLOSED_PAGE_SIZE : undefined}
              narrowed={narrowing.narrowed}
            />
          );
        })
      )}

      <TaskFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        task={openedOn}
        categories={categories}
        onSubmit={saveTask}
        onCreateCategory={createCategory}
        onDelete={deleteTask}
      />
    </PinnedStack>
  );
}
