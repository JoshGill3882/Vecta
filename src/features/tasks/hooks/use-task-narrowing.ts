"use client";

import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";

import { isNarrowing, type TaskNarrowing } from "@/src/features/tasks/lib/task-search";
import type { DueBucket } from "@/src/features/tasks/lib/due-date";
import {
  taskFiltersFromParams,
  tasksHref,
  type TaskFilters,
} from "@/src/features/tasks/lib/task-links";
import type { CategoryDTO } from "@/src/shared/lib/dtos/categories";
import { normaliseQuery } from "@/src/shared/lib/text-search";

/** How long typing has to pause before the search is written into the address, in milliseconds.
 *
 * The list narrows on every keystroke; only the address waits. Browsers limit
 * how often a page may change its address, and Safari throws once a page
 * passes about 100 changes in 30 seconds, which fast typing could reach.
 */
const SEARCH_WRITE_WAIT = 300;

/** The narrowing controls' state, and the criteria they add up to. */
export interface TaskNarrowingState {
  /** The query as typed, before normalising. */
  query: string;
  /** Replaces the query. */
  setQuery: (query: string) => void;
  /** Selected category ids, pruned to those that still exist. */
  categoryIds: ReadonlySet<string | null>;
  /** Replaces the selection. Ids of categories that no longer exist are dropped. */
  setCategoryIds: (categoryIds: ReadonlySet<string | null>) => void;
  /** Selected due-date options. */
  dueBuckets: ReadonlySet<DueBucket>;
  /** Replaces the due-date selection. */
  setDueBuckets: (dueBuckets: ReadonlySet<DueBucket>) => void;
  /** The criteria to narrow a task list by. */
  narrowing: TaskNarrowing;
  /** Whether any control is currently narrowing the list. */
  narrowed: boolean;
  /** Clears every control at once. */
  clear: () => void;
}

/** Owns what narrows the task list: the query, the selected categories and the selected due-date options, all recorded in the page's address.
 *
 * The address is the only copy of the filters, so a reload, Back and a saved
 * link bring the same narrowed list back. It is changed with the history API
 * rather than by navigating, which Next follows through `useSearchParams`
 * without asking the server for anything, so narrowing still costs no round
 * trip and leaves the scroll where it is. A filter ticked or cleared adds a
 * history entry, so Back undoes it.
 *
 * The search box's text is held here as well, because the address takes the
 * search only once typing pauses, and then replaces its entry rather than
 * adding one, so Back steps past a search rather than through it a word at a
 * time. A filter changed while the search is waiting writes both. The box
 * follows the address when something else changes its search, such as Back,
 * by comparing the search it last saw in the component body.
 *
 * The selection is pruned against the categories that exist rather than
 * corrected once one goes missing. A category deleted while selected, or one
 * named by a stale link, would otherwise narrow the list to nothing and leave
 * no way back, and correcting that after the fact shows the stranded list for
 * a render first and races the refresh that removed the category.
 *
 * @param categories The categories that exist, which the selection is pruned
 *   against.
 * @returns The controls' state, the criteria they produce, and a clear.
 */
export function useTaskNarrowing(categories: CategoryDTO[]): TaskNarrowingState {
  const searchParams = useSearchParams();
  const address = useMemo(() => taskFiltersFromParams(searchParams), [searchParams]);

  const [query, setQuery] = useState(address.query);
  const [seenQuery, setSeenQuery] = useState(address.query);
  if (address.query !== seenQuery) {
    setSeenQuery(address.query);
    // The search's own write lands here too, and then matches what is typed.
    if (address.query !== query.trim()) setQuery(address.query);
  }

  const selected = useMemo(() => {
    const known = new Set<string | null>([null]);
    for (const category of categories) known.add(category.id);
    return new Set([...address.categoryIds].filter((id) => known.has(id)));
  }, [address.categoryIds, categories]);
  const dueBuckets = address.dueBuckets;

  // Written once typing pauses. Each keystroke cancels the last wait, as does
  // a filter that writes the search itself, and nothing is written when the
  // address already says the same.
  const typedHref = tasksHref({ query, dueBuckets, categoryIds: selected }, categories);
  const shownHref = tasksHref(address, categories);
  useEffect(() => {
    if (typedHref === shownHref) return;
    const timer = setTimeout(
      () => window.history.replaceState(null, "", typedHref),
      SEARCH_WRITE_WAIT
    );
    return () => clearTimeout(timer);
  }, [typedHref, shownHref]);

  /** Adds a history entry for a change of filters, carrying the search as typed.
   *
   * @param change The filters that change.
   */
  function push(change: Partial<TaskFilters>) {
    const next = { query, dueBuckets, categoryIds: selected, ...change };
    window.history.pushState(null, "", tasksHref(next, categories));
  }

  const needle = normaliseQuery(query);
  const narrowing = useMemo<TaskNarrowing>(
    () => ({ needle, categoryIds: selected, dueBuckets }),
    [needle, selected, dueBuckets]
  );

  return {
    query,
    setQuery,
    categoryIds: selected,
    setCategoryIds: (categoryIds) => push({ categoryIds }),
    dueBuckets,
    setDueBuckets: (dueBuckets) => push({ dueBuckets }),
    narrowing,
    narrowed: isNarrowing(narrowing),
    clear: () => {
      setQuery("");
      push({ query: "", dueBuckets: new Set(), categoryIds: new Set() });
    },
  };
}
