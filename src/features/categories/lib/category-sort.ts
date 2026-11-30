import type { CategoryDTO } from "@/src/shared/lib/dtos/categories";

/** One of the orders the Categories page can be shown in. */
export type CategorySort = "name_asc" | "name_desc" | "tasks_desc" | "tasks_asc";

/** The orders the Categories page can be shown in, as the menu lists them. */
export const CATEGORY_SORTS: readonly { id: CategorySort; label: string }[] = [
  { id: "name_asc", label: "Name A-Z" },
  { id: "name_desc", label: "Name Z-A" },
  { id: "tasks_desc", label: "Most tasks" },
  { id: "tasks_asc", label: "Fewest tasks" },
];

/** The order used until someone chooses otherwise, and the fallback for a stored
 * value that names an order this version does not have.
 */
export const DEFAULT_CATEGORY_SORT: CategorySort = "name_asc";

/** The cookie the chosen order is stored under. */
export const CATEGORY_SORT_COOKIE = "vecta_category_sort";

/** Validates a stored sort order.
 *
 * The same function runs on the server and in the browser, so the two cannot
 * disagree about whether a stored order is one this version offers. A stored
 * order is untrusted: it survives deploys, so it can name an order that has
 * since been removed, and it is editable by hand.
 *
 * @param raw The parsed cookie value.
 * @returns The order, or undefined when it is not one this version has.
 */
export function parseCategorySort(raw: unknown): CategorySort | undefined {
  return CATEGORY_SORTS.find((sort) => sort.id === raw)?.id;
}

/** Compares names ignoring case and accents, so "apple" sits beside "Apple" and
 * "Écoles" beside "Ecology".
 *
 * Built once rather than passing options to `localeCompare`, which builds a new
 * collator on every comparison. The locale is explicit for the reason
 * `sortTasks` gives: the server and the browser sort the same list, and a
 * runtime default could order it differently in each.
 */
const nameCollator = new Intl.Collator("en", { sensitivity: "base" });

/** Orders two categories by name, A-Z.
 *
 * Names are unique only exactly, so "Work" and "work" can both exist, and the
 * collator calls them equal. Those fall back to comparing code units, so their
 * order never depends on the order the database returned them in.
 *
 * @param a One category.
 * @param b The other.
 * @returns Negative, zero or positive, as `sort` expects.
 */
function compareNames(a: CategoryDTO, b: CategoryDTO): number {
  const byName = nameCollator.compare(a.name, b.name);
  if (byName !== 0) return byName;
  return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
}

/** Orders a list of categories, leaving the input untouched.
 *
 * Both task orders settle a tie by name, A-Z, whichever way the counts run, so
 * categories with the same count still read alphabetically.
 *
 * @param categories The categories to order.
 * @param sort Which order to put them in.
 * @param taskCounts Every task in each category, open or closed, by category
 *   id. A category missing from it has none.
 * @returns A new array, sorted.
 */
export function sortCategories(
  categories: CategoryDTO[],
  sort: CategorySort,
  taskCounts: Record<string, number>
): CategoryDTO[] {
  const count = (category: CategoryDTO) => taskCounts[category.id] ?? 0;
  const sorted = [...categories];

  switch (sort) {
    case "name_asc":
      return sorted.sort(compareNames);
    case "name_desc":
      return sorted.sort((a, b) => compareNames(b, a));
    case "tasks_desc":
      return sorted.sort((a, b) => count(b) - count(a) || compareNames(a, b));
    case "tasks_asc":
      return sorted.sort((a, b) => count(a) - count(b) || compareNames(a, b));
  }
}
