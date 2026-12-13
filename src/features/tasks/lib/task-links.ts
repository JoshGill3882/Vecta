import { z } from "zod";

import type { CategoryDTO } from "@/src/shared/lib/dtos/categories";

import { DUE_BUCKETS, type DueBucket } from "@/src/features/tasks/lib/due-date";

/** How the address writes the Uncategorised option, which the selection holds as `null`.
 *
 * Category ids are cuids, so the word cannot clash with one, and it matches
 * the due-date filter's own `none`.
 */
const UNCATEGORISED_PARAM = "none";

/** What narrows the task list, as its address records it. */
export interface TaskFilters {
  /** The search, trimmed. Empty means no search. */
  query: string;
  /** Selected due-date options. */
  dueBuckets: ReadonlySet<DueBucket>;
  /** Selected category ids, where `null` is the Uncategorised option. */
  categoryIds: ReadonlySet<string | null>;
}

/** Reads the task list's filters from the address.
 *
 * Nothing here refuses an address, so a stale or hand-edited link still shows
 * the list. A search given more than once is no search, an unknown due-date
 * option is dropped on its own, leaving the rest, and any other parameter is
 * ignored. Category ids are kept whatever they are: the list prunes them
 * against the categories that exist, as it does when one is deleted while
 * selected.
 */
const taskFiltersSchema = z.object({
  query: z.array(z.string()).transform((values) => (values.length === 1 ? values[0].trim() : "")),
  dueBuckets: z
    .array(z.string())
    .transform((values) => new Set(DUE_BUCKETS.filter((bucket) => values.includes(bucket)))),
  categoryIds: z
    .array(z.string())
    .transform((values) => new Set(values.map((id) => (id === UNCATEGORISED_PARAM ? null : id)))),
});

/** Reads the task list's filters from its address's query string.
 *
 * @param params The query string, such as `useSearchParams()` returns.
 * @returns The filters it names; an empty query string names none.
 */
export function taskFiltersFromParams(params: URLSearchParams): TaskFilters {
  return taskFiltersSchema.parse({
    query: params.getAll("q"),
    dueBuckets: params.getAll("due"),
    categoryIds: params.getAll("category"),
  });
}

/** Writes the address of the task list narrowed by a set of filters.
 *
 * The search comes first, then the due-date options and the categories in
 * the menus' order, whatever order they were picked in, so the same filters
 * always make the same address. Uncategorised comes last, as in its menu, and
 * a selected id with no category in `categories` is left out. A filter that
 * is off is left out too, so an un-narrowed list is plain `/tasks`.
 *
 * @param filters The filters to write.
 * @param categories The categories that exist, in the menu's order.
 * @returns The address, such as `/tasks?q=invoice&due=overdue&category=none`.
 */
export function tasksHref(filters: TaskFilters, categories: readonly CategoryDTO[]): string {
  const params = new URLSearchParams();
  const query = filters.query.trim();
  if (query !== "") params.set("q", query);
  for (const bucket of DUE_BUCKETS) {
    if (filters.dueBuckets.has(bucket)) params.append("due", bucket);
  }
  for (const category of categories) {
    if (filters.categoryIds.has(category.id)) params.append("category", category.id);
  }
  if (filters.categoryIds.has(null)) params.append("category", UNCATEGORISED_PARAM);

  const search = params.toString();
  return search === "" ? "/tasks" : `/tasks?${search}`;
}

/** Writes the address of the task list narrowed to one category, and nothing else.
 *
 * @param category The category to narrow to.
 * @returns The address, such as `/tasks?category=<id>`.
 */
export function categoryTasksHref(category: CategoryDTO): string {
  const filters: TaskFilters = {
    query: "",
    dueBuckets: new Set(),
    categoryIds: new Set([category.id]),
  };
  return tasksHref(filters, [category]);
}
