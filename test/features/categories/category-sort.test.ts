import { describe, it, expect } from "vitest";

import type { CategoryDTO } from "@/src/shared/lib/dtos/categories";
import {
  CATEGORY_SORTS,
  DEFAULT_CATEGORY_SORT,
  parseCategorySort,
  sortCategories,
} from "@/src/features/categories/lib/category-sort";

/** Builds a category fixture.
 *
 * @param name The name, which the name orders read and the assertions compare.
 * @returns A complete category, filler included, so the fixture is a real DTO.
 */
function category(name: string): CategoryDTO {
  return { id: name, name, createdAt: "2026-01-01T00:00:00.000Z", color: "#3b9eff" };
}

/** The names of a list, for comparing which categories it holds and in what order.
 *
 * @param list The categories to read.
 * @returns Their names, in the list's order.
 */
function names(list: CategoryDTO[]): string[] {
  return list.map((item) => item.name);
}

// Out of order, with lower case and an accent, so no order is the input's own.
const categories = [
  category("Personal"),
  category("backend"),
  category("Écoles"),
  category("Frontend"),
];

describe("sortCategories by name", () => {
  it("orders A-Z ignoring case and accents", () => {
    expect(names(sortCategories(categories, "name_asc", {}))).toEqual([
      "backend",
      "Écoles",
      "Frontend",
      "Personal",
    ]);
  });

  it("orders Z-A as the exact reverse", () => {
    expect(names(sortCategories(categories, "name_desc", {}))).toEqual([
      "Personal",
      "Frontend",
      "Écoles",
      "backend",
    ]);
  });

  it("gives names differing only in case or accent the same order whatever order they arrive in", () => {
    const twins = [category("work"), category("Work"), category("Résumé"), category("Resume")];
    const expected = ["Resume", "Résumé", "Work", "work"];

    expect(names(sortCategories(twins, "name_asc", {}))).toEqual(expected);
    expect(names(sortCategories([...twins].reverse(), "name_asc", {}))).toEqual(expected);
  });

  it("leaves the list it was given untouched", () => {
    const before = names(categories);
    sortCategories(categories, "name_asc", {});

    expect(names(categories)).toEqual(before);
  });
});

describe("sortCategories by task count", () => {
  const counts = { Personal: 2, backend: 5, Frontend: 2 };

  it("puts the most used first, and ties A-Z", () => {
    expect(names(sortCategories(categories, "tasks_desc", counts))).toEqual([
      "backend",
      "Frontend",
      "Personal",
      "Écoles",
    ]);
  });

  it("puts the least used first, and ties A-Z rather than reversed", () => {
    expect(names(sortCategories(categories, "tasks_asc", counts))).toEqual([
      "Écoles",
      "Frontend",
      "Personal",
      "backend",
    ]);
  });

  it("counts a category with no entry as having no tasks", () => {
    expect(names(sortCategories(categories, "tasks_asc", { Écoles: 1 }))).toEqual([
      "backend",
      "Frontend",
      "Personal",
      "Écoles",
    ]);
  });
});

describe("CATEGORY_SORTS", () => {
  it("offers the four orders in the menu's order", () => {
    expect(CATEGORY_SORTS.map((sort) => sort.label)).toEqual([
      "Name A-Z",
      "Name Z-A",
      "Most tasks",
      "Fewest tasks",
    ]);
  });

  // The label is all a reader sees, so each must name what its order does.
  it("gives each label the order it names", () => {
    const counts = { Personal: 2, backend: 5, Frontend: 2 };
    const byLabel = (label: string) => {
      const sort = CATEGORY_SORTS.find((option) => option.label === label);
      if (!sort) throw new Error(`No order labelled ${label}`);
      return names(sortCategories(categories, sort.id, counts));
    };

    expect(byLabel("Name A-Z")[0]).toBe("backend");
    expect(byLabel("Name Z-A")[0]).toBe("Personal");
    expect(byLabel("Most tasks")[0]).toBe("backend");
    expect(byLabel("Fewest tasks")[0]).toBe("Écoles");
  });

  it("defaults to Name A-Z", () => {
    expect(CATEGORY_SORTS.find((sort) => sort.id === DEFAULT_CATEGORY_SORT)?.label).toBe(
      "Name A-Z"
    );
  });
});

describe("parseCategorySort", () => {
  it("accepts every order the menu offers", () => {
    for (const sort of CATEGORY_SORTS) expect(parseCategorySort(sort.id)).toBe(sort.id);
  });

  it("rejects an order this version does not have", () => {
    expect(parseCategorySort("created_desc")).toBeUndefined();
  });

  it("rejects anything that is not an order's name", () => {
    for (const value of [null, undefined, 0, {}, ["name_asc"], "NAME_ASC"]) {
      expect(parseCategorySort(value)).toBeUndefined();
    }
  });
});
