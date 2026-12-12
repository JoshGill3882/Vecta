import { CategoryChip } from "@/src/shared/components/category-chip";
import { StatusBadge } from "@/src/features/tasks/components/status-badge";
import type { CategoryDTO } from "@/src/shared/lib/dtos/categories";
import type { TaskDTO } from "@/src/shared/lib/dtos/tasks";
import { relativeTime } from "@/src/features/tasks/lib/relative-time";
import { cn } from "@/src/shared/lib/utils";
import { DuePill } from "@/src/features/tasks/components/due-pill";

import { TaskCardMenu } from "./task-card-menu";
import { Highlight } from "@/src/shared/components/highlight";

/** DOM id of a card's title button, which is the card's keyboard route in.
 *
 * @param taskId The task the card shows.
 * @returns The DOM id of that card's title button.
 */
export function taskCardTitleId(taskId: string) {
  return `task-card-${taskId}`;
}

/** One task in the list: title, status, category, age. */
export function TaskCard({
  task,
  category,
  onEdit,
  onDelete,
  needle,
  now,
}: {
  task: TaskDTO;
  category?: CategoryDTO;
  onEdit: (task: TaskDTO) => void;
  /** Resolves true when the task was deleted, which closes the confirm dialog. */
  onDelete: (task: TaskDTO) => Promise<boolean>;
  needle: string;
  now: Date;
}) {
  const closed = task.status === "closed";

  /** Opens the task, ignoring clicks that landed on a control inside the card. */
  function openFromCard() {
    // A drag to select text finishes with a click on the card. Opening the
    // dialog then would tear the selection away mid-gesture.
    if (window.getSelection()?.toString()) return;
    onEdit(task);
  }

  // A closed card keeps the card surface, so its edge stands off the page as an
  // open card's does. It recedes through its content instead: the grey,
  // struck-through title and the grey badge. Fading the whole card would take
  // its timestamp and status badge below 4.5:1.
  return (
    <article
      onClick={openFromCard}
      className="bg-card hover:border-ring/50 cursor-pointer rounded-[12px] border p-4 transition-colors"
    >
      <div className="flex items-start justify-between gap-2.5">
        <h3
          className={cn(
            "flex-1 text-[15px] leading-[1.4] font-medium tracking-[-0.01em]",
            closed && "text-text-2 line-through"
          )}
        >
          {/* The card's keyboard route in. It carries no handler of its own:
              Enter/Space fire a click that bubbles to the article, so pointer
              and keyboard arrive at one place. A button around the whole card
              would nest the ⋮ trigger inside it — invalid, and it would cost
              the title its accessible name.

              `select-text` is load-bearing: a button's text is unselectable by
              default, so without it a drag across the title selects nothing and
              reads as a plain click — opening the dialog mid-gesture. */}
          <button
            id={taskCardTitleId(task.id)}
            type="button"
            className="focus-visible:ring-ring/50 cursor-pointer rounded-md text-left outline-none select-text focus-visible:ring-3"
          >
            <Highlight text={task.title} needle={needle} />
          </button>
        </h3>
        {/* Radix portals the menu's items out of the card, so only the trigger
            itself sits in the article's bubble path. */}
        <div onClick={(event) => event.stopPropagation()} className="contents">
          <TaskCardMenu task={task} onEdit={onEdit} onDelete={onDelete} />
        </div>
      </div>

      <div className="mt-[13px] flex flex-wrap items-center gap-2">
        <StatusBadge status={task.status} />
        {category && <CategoryChip name={category.name} color={category.color} />}
        <DuePill task={task} now={now} />
        <span className="flex-1" />
        {/* Relative time is computed from the clock, so the server's render and
            the client's can legitimately differ by a tick — the timestamp is the
            canonical case for suppressing that warning. */}
        <time
          dateTime={task.updatedAt}
          className="text-text-faint text-[11.5px]"
          suppressHydrationWarning
        >
          {relativeTime(task.updatedAt)}
        </time>
      </div>
    </article>
  );
}
