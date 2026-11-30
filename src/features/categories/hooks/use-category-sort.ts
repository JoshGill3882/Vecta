"use client";

import { createPersistedValue } from "@/src/shared/hooks/use-persisted-value";
import {
  CATEGORY_SORT_COOKIE,
  DEFAULT_CATEGORY_SORT,
  parseCategorySort,
} from "@/src/features/categories/lib/category-sort";

/** The Categories page's order, remembered across reloads and shared across tabs. */
export const useCategorySort = createPersistedValue(
  CATEGORY_SORT_COOKIE,
  parseCategorySort,
  DEFAULT_CATEGORY_SORT
);
