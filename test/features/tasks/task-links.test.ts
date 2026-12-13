import { describe, it, expect } from "vitest";

import type { CategoryDTO } from "@/src/shared/lib/dtos/categories";
import {
  categoryTasksHref,
  taskFiltersFromParams,
  tasksHref,
  type TaskFilters,
} from "@/src/features/tasks/lib/task-links";

/** Builds a category for the menu's order.
 *
 * @param id The category's id.
 * @returns The category.
 */
function category(id: string): CategoryDTO {
  return { id, name: id, color: "#3b9eff", createdAt: "2026-01-01T00:00:00.000Z" };
}

/** Two categories, in the order the menu lists them. */
const CATEGORIES = [category("cwork"), category("chome")];

/** Builds a set of filters, with every filter off unless the case turns it on.
 *
 * @param change The filters the case turns on.
 * @returns The filters.
 */
function filters(change: Partial<TaskFilters> = {}): TaskFilters {
  return { query: "", dueBuckets: new Set(), categoryIds: new Set(), ...change };
}

/** Reads a query string the way the task list reads its address.
 *
 * @param search The query string, such as `q=milk&due=today`.
 * @returns The filters it names.
 */
function read(search: string): TaskFilters {
  return taskFiltersFromParams(new URLSearchParams(search));
}

describe("tasksHref", () => {
  it("writes plain /tasks with nothing narrowing the list", () => {
    expect(tasksHref(filters(), CATEGORIES)).toBe("/tasks");
  });

  it("writes the search, trimmed, and leaves out one of only spaces", () => {
    expect(tasksHref(filters({ query: "  invoice " }), CATEGORIES)).toBe("/tasks?q=invoice");
    expect(tasksHref(filters({ query: "   " }), CATEGORIES)).toBe("/tasks");
  });

  it("repeats a parameter for each value, in the menus' order whatever the order picked", () => {
    const href = tasksHref(
      filters({
        query: "invoice",
        dueBuckets: new Set(["none", "overdue"]),
        categoryIds: new Set([null, "chome", "cwork"]),
      }),
      CATEGORIES
    );

    expect(href).toBe(
      "/tasks?q=invoice&due=overdue&due=none&category=cwork&category=chome&category=none"
    );
  });

  it("writes Uncategorised as none", () => {
    expect(tasksHref(filters({ categoryIds: new Set([null]) }), CATEGORIES)).toBe(
      "/tasks?category=none"
    );
  });

  it("leaves out a selected category that no longer exists", () => {
    expect(tasksHref(filters({ categoryIds: new Set(["cgone", "cwork"]) }), CATEGORIES)).toBe(
      "/tasks?category=cwork"
    );
  });

  it("escapes a search that holds the address's own characters", () => {
    const href = tasksHref(filters({ query: "a&b=c #1" }), CATEGORIES);

    expect(read(href.split("?")[1]).query).toBe("a&b=c #1");
  });
});

describe("categoryTasksHref", () => {
  it("writes the task list narrowed to the one category and nothing else", () => {
    expect(categoryTasksHref(category("cwork"))).toBe("/tasks?category=cwork");
  });

  it("reads back as that category alone", () => {
    const href = categoryTasksHref(category("cwork"));

    expect(read(href.split("?")[1])).toEqual(filters({ categoryIds: new Set(["cwork"]) }));
  });
});

describe("taskFiltersFromParams", () => {
  it("reads no filters from an empty query string", () => {
    expect(read("")).toEqual(filters());
  });

  it("reads back every filter tasksHref writes", () => {
    const written = filters({
      query: "invoice",
      dueBuckets: new Set(["overdue", "today"]),
      categoryIds: new Set(["cwork", null]),
    });

    expect(read(tasksHref(written, CATEGORIES).split("?")[1])).toEqual(written);
  });

  it("treats an empty or all-spaces search as no search, and trims one with words", () => {
    expect(read("q=").query).toBe("");
    expect(read("q=%20%20").query).toBe("");
    expect(read("q=%20milk%20").query).toBe("milk");
  });

  it("treats a search given twice as no search", () => {
    expect(read("q=milk&q=bread").query).toBe("");
  });

  it("drops an unknown due-date option and keeps the rest", () => {
    expect(read("due=someday&due=today").dueBuckets).toEqual(new Set(["today"]));
  });

  it("reads none as Uncategorised, and keeps other ids for the list to prune", () => {
    expect(read("category=none&category=cgone").categoryIds).toEqual(new Set([null, "cgone"]));
  });

  it("ignores a parameter it does not know", () => {
    expect(read("sort=title_asc&page=2")).toEqual(filters());
  });
});
