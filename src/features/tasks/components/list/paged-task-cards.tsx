"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

import { Button } from "@/src/shared/components/ui/button";
import type { TaskDTO } from "@/src/shared/lib/dtos/tasks";

import { showMoreState } from "@/src/features/tasks/lib/show-more";

import { taskCardTitleId } from "./task-card";

/** A section's cards, drawn a set at a time with a Show more button below them.
 *
 * The count drawn starts at one set and goes back to it whenever narrowing
 * starts or ends, so a search never opens on a long run of cards left over from
 * browsing. It is held in memory only: a reload starts from one set too.
 */
export function PagedTaskCards({
  tasks,
  pageSize,
  narrowed,
  renderCard,
}: {
  tasks: TaskDTO[];
  /** How many cards each set adds; Infinity draws every card. */
  pageSize: number;
  /** Whether anything is narrowing the list. */
  narrowed: boolean;
  renderCard: (task: TaskDTO) => ReactNode;
}) {
  const [shown, setShown] = useState(pageSize);

  // Reset during render rather than after it, so the cards never draw once
  // with the count from before narrowing started or ended.
  const [wasNarrowed, setWasNarrowed] = useState(narrowed);
  if (wasNarrowed !== narrowed) {
    setWasNarrowed(narrowed);
    setShown(pageSize);
  }

  const { drawn, paged, next } = showMoreState(tasks.length, shown, pageSize);

  // The card a press revealed first, focused once it has rendered. The new cards
  // appear above the button, so a keyboard user left on it would have to tab
  // back up to reach them.
  const focusTarget = useRef<string | null>(null);
  useEffect(() => {
    const id = focusTarget.current;
    if (!id) return;
    focusTarget.current = null;
    document.getElementById(taskCardTitleId(id))?.focus();
  }, [drawn]);

  /** Draws the next set and moves focus to its first card. */
  function showMore() {
    focusTarget.current = tasks[drawn].id;
    setShown(drawn + pageSize);
  }

  return (
    <>
      <div className="mt-2 flex flex-col gap-2.5">{tasks.slice(0, drawn).map(renderCard)}</div>
      {paged && (
        <div className="mt-4 flex flex-col items-center gap-2.5">
          {/* Stays once every card is drawn, so the end of the list says why
              the button has gone. */}
          <p role="status" className="text-text-3 text-[13.5px]">
            Showing {drawn} of {tasks.length}
          </p>
          {/* Removed rather than disabled at the end: a disabled button would
              still be announced, with nothing left to do. */}
          {next > 0 && (
            <Button variant="outline" size="lg" onClick={showMore}>
              Show {next} more
            </Button>
          )}
        </div>
      )}
    </>
  );
}
