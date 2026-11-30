import { requireSession } from "@/src/shared/lib/session";
import { getCategories } from "@/src/server/services/categories";
import { getTasks } from "@/src/server/services/tasks";
import { readPreferenceCookie } from "@/src/shared/lib/read-preference-cookie";
import {
  CATEGORY_SORT_COOKIE,
  DEFAULT_CATEGORY_SORT,
  parseCategorySort,
} from "@/src/features/categories/lib/category-sort";

import { CategoriesView } from "@/src/features/categories/components/categories-view";

/** The categories route: authenticates, fetches, and hands off to the view. */
export default async function CategoriesPage() {
  await requireSession();

  const [categories, tasks, sort] = await Promise.all([
    getCategories(),
    getTasks(),
    readPreferenceCookie(CATEGORY_SORT_COOKIE, parseCategorySort, DEFAULT_CATEGORY_SORT),
  ]);

  // Per-category task counts. Derived here rather than in the category service
  // because the count is a property of *this view*, not of a Category — the
  // service's job is to return CategoryDTOs, not to know what a page displays.
  const taskCounts: Record<string, number> = {};
  for (const task of tasks) {
    if (task.categoryId) taskCounts[task.categoryId] = (taskCounts[task.categoryId] ?? 0) + 1;
  }

  return <CategoriesView categories={categories} taskCounts={taskCounts} initialSort={sort} />;
}
