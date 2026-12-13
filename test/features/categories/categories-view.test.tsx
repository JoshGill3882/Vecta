import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, render, renderHook, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { renderToString } from "react-dom/server";

import type { CategoryDTO } from "@/src/shared/lib/dtos/categories";
import { useCategorySort } from "@/src/features/categories/hooks/use-category-sort";
import {
  CATEGORY_SORT_COOKIE,
  DEFAULT_CATEGORY_SORT,
} from "@/src/features/categories/lib/category-sort";
import { expectSearchRowAligned } from "@/test/support/search-row";

// The editor and the row's delete both ask the router for a fresh read, and
// there is no Next router in a test.
const refresh = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh, push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}));

// Toasts render into a portal this view does not mount.
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

// The actions reach Prisma through the service layer, which cannot load in
// jsdom, so each is stubbed at the boundary.
const createCategoryAction = vi.fn(async (_state: unknown, formData: FormData) => ({
  ok: true as const,
  data: {
    id: "c9",
    name: String(formData.get("name")),
    color: String(formData.get("color")),
    createdAt: "2026-11-26T00:00:00.000Z",
  },
}));
const updateCategoryAction = vi.fn();
const deleteCategoryAction = vi.fn();
vi.mock("@/src/features/categories/actions", () => ({
  createCategoryAction: (...args: [unknown, FormData]) => createCategoryAction(...args),
  updateCategoryAction: (...args: unknown[]) => updateCategoryAction(...args),
  deleteCategoryAction: (...args: unknown[]) => deleteCategoryAction(...args),
}));

// Imported after the mocks so the view picks them up.
const { CategoriesView } = await import("@/src/features/categories/components/categories-view");

beforeEach(() => {
  refresh.mockReset();
  createCategoryAction.mockClear();
  updateCategoryAction.mockReset();
  deleteCategoryAction.mockReset();
});

// The chosen order is one value for the whole module, kept in memory and in a
// cookie, so a test that picks one would otherwise hand it to every test after.
afterEach(() => {
  const { result, unmount } = renderHook(() => useCategorySort());
  act(() => result.current.set(DEFAULT_CATEGORY_SORT));
  unmount();
  document.cookie = `${CATEGORY_SORT_COOKIE}=; max-age=0; path=/`;
});

/** Builds a category fixture.
 *
 * @param id Tells two fixtures apart.
 * @param name The name the search is matched against.
 * @returns A complete category.
 */
function category(id: string, name: string): CategoryDTO {
  return { id, name, color: "#3b9eff", createdAt: "2026-09-01T00:00:00.000Z" };
}

const categories = [
  category("c1", "Frontend"),
  category("c2", "Backend"),
  category("c3", "Personal"),
  category("c4", "Infrastructure"),
];

/** Renders the view with the props the route supplies.
 *
 * @param list The categories to show.
 * @param taskCounts Each category's task count, by id.
 * @returns Testing Library's render result, for rerendering with a new list.
 */
function renderView(list: CategoryDTO[] = categories, taskCounts: Record<string, number> = {}) {
  return render(
    <CategoriesView categories={list} taskCounts={taskCounts} initialSort={DEFAULT_CATEGORY_SORT} />
  );
}

/** The search box. */
function searchBox() {
  return screen.getByRole("searchbox", { name: "Search categories" });
}

/** The names the list shows, in its order, read from each row's Edit button. */
function shownNames() {
  return screen
    .queryAllByRole("button", { name: /^Edit / })
    .map((button) => button.getAttribute("aria-label")?.replace(/^Edit /, ""));
}

describe("CategoriesView search", () => {
  it("has no search box until there is a category to search", () => {
    renderView([]);

    expect(screen.queryByRole("searchbox")).toBeNull();
  });

  it("narrows the list as each key is pressed, keeping its order", async () => {
    const user = userEvent.setup();
    renderView();

    await user.type(searchBox(), "n");
    expect(shownNames()).toEqual(["Backend", "Frontend", "Infrastructure", "Personal"]);

    await user.type(searchBox(), "d");
    expect(shownNames()).toEqual(["Backend", "Frontend"]);
  });

  it("ignores case and the spaces at either end", async () => {
    const user = userEvent.setup();
    renderView();

    await user.type(searchBox(), "  INFRA ");

    expect(shownNames()).toEqual(["Infrastructure"]);
  });

  it("marks the matched text in each name", async () => {
    const user = userEvent.setup();
    const { container } = renderView();

    await user.type(searchBox(), "end");

    const marks = [...container.querySelectorAll("mark")].map((mark) => mark.textContent);
    expect(marks).toEqual(["end", "end"]);
  });

  it("says how many categories match out of how many, in a live region", async () => {
    const user = userEvent.setup();
    renderView();
    expect(screen.getByRole("status").textContent).toBe(
      "Flat labels to group your tasks. 4 total."
    );

    await user.type(searchBox(), "end");

    expect(screen.getByRole("status").textContent).toBe("2 of 4 categories");
  });

  it("counts a single category in the singular", async () => {
    const user = userEvent.setup();
    renderView([category("c1", "Frontend")]);

    await user.type(searchBox(), "front");

    expect(screen.getByRole("status").textContent).toBe("1 of 1 category");
  });

  it("names the search when nothing matches, and its Clear search empties the box and focuses it", async () => {
    const user = userEvent.setup();
    renderView();

    await user.type(searchBox(), " invoices ");
    expect(shownNames()).toEqual([]);
    const message = screen.getByText("No categories match “invoices”.");

    await user.click(within(message.parentElement!).getByRole("button", { name: "Clear search" }));

    expect(searchBox()).toHaveProperty("value", "");
    expect(document.activeElement).toBe(searchBox());
    expect(shownNames()).toHaveLength(4);
  });

  it("is focused by a slash typed elsewhere on the page", async () => {
    const user = userEvent.setup();
    renderView();

    await user.click(screen.getByRole("heading", { name: "Categories" }));
    await user.keyboard("/");

    expect(document.activeElement).toBe(searchBox());
  });

  it("empties the search once a category is created, so the new one is in view", async () => {
    const user = userEvent.setup();
    renderView();
    await user.type(searchBox(), "end");

    await user.click(screen.getByRole("button", { name: "New category" }));
    await user.type(screen.getByLabelText("Name"), "Ideas");
    await user.click(screen.getByRole("button", { name: "Create category" }));

    await waitFor(() => expect(searchBox()).toHaveProperty("value", ""));
    expect(createCategoryAction).toHaveBeenCalledOnce();
  });

  it("keeps the category being edited in the list until its editor closes, whatever its name", async () => {
    const user = userEvent.setup();
    const { rerender } = renderView();
    await user.type(searchBox(), "end");
    await user.click(screen.getByRole("button", { name: "Edit Frontend" }));

    // A refresh lands while the editor is open, with the category renamed
    // away from the search.
    const renamed = categories.map((item) => (item.id === "c1" ? category("c1", "Website") : item));
    rerender(
      <CategoriesView categories={renamed} taskCounts={{}} initialSort={DEFAULT_CATEGORY_SORT} />
    );
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDefined();
    expect(screen.getByRole("status").textContent).toBe("2 of 4 categories");

    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull();
    expect(shownNames()).toEqual(["Backend"]);
  });

  it("sends nothing to the server as the search is typed", async () => {
    const user = userEvent.setup();
    renderView();

    await user.type(searchBox(), "end");
    await user.clear(searchBox());

    expect(refresh).not.toHaveBeenCalled();
    expect(createCategoryAction).not.toHaveBeenCalled();
    expect(updateCategoryAction).not.toHaveBeenCalled();
    expect(deleteCategoryAction).not.toHaveBeenCalled();
  });
});

/** The Sort menu's button.
 *
 * @param name The chosen order's label, as the button's name ends.
 * @returns The button.
 */
function sortButton(name = "Name A-Z") {
  return screen.getByRole("button", { name: `Sort: ${name}` });
}

/** Picks an order from the Sort menu.
 *
 * @param user The user clicking.
 * @param label The order to pick.
 * @param current The order chosen before, as the button's name ends.
 */
async function pickSort(
  user: ReturnType<typeof userEvent.setup>,
  label: string,
  current = "Name A-Z"
) {
  await user.click(sortButton(current));
  await user.click(await screen.findByRole("menuitemradio", { name: label }));
}

/** How many tasks each fixture category has: Backend and Infrastructure tie. */
const counts = { c1: 5, c2: 2, c4: 2 };

describe("CategoriesView sort", () => {
  it("has no Sort menu until there is a category to sort", () => {
    renderView([]);

    expect(screen.queryByRole("button", { name: /^Sort:/ })).toBeNull();
  });

  it("draws the Sort button at the search box's height", () => {
    renderView();

    expectSearchRowAligned(searchBox());
  });

  it("lists categories by name, A-Z, with nothing chosen", () => {
    renderView();

    expect(sortButton()).toBeDefined();
    expect(shownNames()).toEqual(["Backend", "Frontend", "Infrastructure", "Personal"]);
  });

  it("reorders the list by the order picked, and names it on the button", async () => {
    const user = userEvent.setup();
    renderView(categories, counts);

    await pickSort(user, "Most tasks");
    expect(shownNames()).toEqual(["Frontend", "Backend", "Infrastructure", "Personal"]);

    await pickSort(user, "Fewest tasks", "Most tasks");
    expect(shownNames()).toEqual(["Personal", "Backend", "Infrastructure", "Frontend"]);
    expect(sortButton("Fewest tasks")).toBeDefined();

    await pickSort(user, "Name Z-A", "Fewest tasks");
    expect(shownNames()).toEqual(["Personal", "Infrastructure", "Frontend", "Backend"]);
  });

  it("remembers the order picked in its cookie", async () => {
    const user = userEvent.setup();
    renderView();

    await pickSort(user, "Fewest tasks");

    expect(document.cookie).toContain(
      `${CATEGORY_SORT_COOKIE}=${encodeURIComponent('"tasks_asc"')}`
    );
  });

  it("renders the remembered order on the server, so the first paint is already in it", () => {
    const html = renderToString(
      <CategoriesView categories={categories} taskCounts={counts} initialSort="tasks_asc" />
    );
    const container = document.createElement("div");
    container.innerHTML = html;

    const names = [...container.querySelectorAll('button[aria-label^="Edit "]')].map((button) =>
      button.getAttribute("aria-label")?.replace(/^Edit /, "")
    );
    expect(names).toEqual(["Personal", "Backend", "Infrastructure", "Frontend"]);
    expect(container.querySelector('[aria-label="Sort: Fewest tasks"]')).not.toBeNull();
  });

  it("orders whatever the search leaves", async () => {
    const user = userEvent.setup();
    renderView(categories, counts);

    await pickSort(user, "Most tasks");
    await user.type(searchBox(), "r");

    expect(shownNames()).toEqual(["Frontend", "Infrastructure", "Personal"]);
  });

  it("puts a category just created in its place in the order", async () => {
    const user = userEvent.setup();
    const { rerender } = renderView();

    await user.click(screen.getByRole("button", { name: "New category" }));
    await user.type(screen.getByLabelText("Name"), "Ideas");
    await user.click(screen.getByRole("button", { name: "Create category" }));
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Create category" })).toBeNull()
    );

    // The refresh the editor asked for arrives with the new category last.
    rerender(
      <CategoriesView
        categories={[...categories, category("c9", "Ideas")]}
        taskCounts={{}}
        initialSort={DEFAULT_CATEGORY_SORT}
      />
    );

    expect(shownNames()).toEqual(["Backend", "Frontend", "Ideas", "Infrastructure", "Personal"]);
  });

  it("moves a renamed category to its new place once its editor closes", async () => {
    const user = userEvent.setup();
    updateCategoryAction.mockImplementation(async () => ({
      ok: true,
      data: category("c2", "Website"),
    }));
    const { rerender } = renderView();

    await user.click(screen.getByRole("button", { name: "Edit Backend" }));
    await user.clear(screen.getByLabelText("Name"));
    await user.type(screen.getByLabelText("Name"), "Website");
    await user.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Save changes" })).toBeNull());

    rerender(
      <CategoriesView
        categories={categories.map((item) => (item.id === "c2" ? category("c2", "Website") : item))}
        taskCounts={{}}
        initialSort={DEFAULT_CATEGORY_SORT}
      />
    );

    expect(shownNames()).toEqual(["Frontend", "Infrastructure", "Personal", "Website"]);
  });
});

describe("CategoriesView pinned bar", () => {
  /** The pinned layer holding the page heading.
   *
   * @returns The bar.
   */
  function bar(): HTMLElement {
    return screen
      .getByRole("heading", { level: 1, name: "Categories" })
      .closest<HTMLElement>("[data-pin-layer]")!;
  }

  it("holds the heading, New category, the search and Sort as one bar", () => {
    renderView();

    expect(bar()).not.toBeNull();
    expect(within(bar()).getByRole("button", { name: "New category" })).toBeDefined();
    expect(within(bar()).getByRole("searchbox", { name: "Search categories" })).toBeDefined();
    expect(within(bar()).getByRole("button", { name: /^Sort:/ })).toBeDefined();
  });

  /** The page header holding the heading and New category.
   *
   * @returns The header.
   */
  function header(): HTMLElement {
    return screen.getByRole("heading", { level: 1, name: "Categories" }).closest("header")!;
  }

  // jsdom applies no media queries, so these check the classes that lay out
  // the narrow header, and what the icon-only button keeps: a name for a screen
  // reader and a tooltip for a pointer, with the label hidden visually rather
  // than removed.
  it("keeps the heading and New category on one row at every width", () => {
    renderView();

    expect(header().className).not.toContain("flex-col");
    // Level with the heading when narrow, so a subtitle that wraps cannot move it.
    expect(header().className).toContain("max-[520px]:items-start");
    expect(screen.getByRole("button", { name: "New category" }).className).not.toContain("w-full");
  });

  it("keeps New category's name on a narrow screen, where only its icon shows", () => {
    renderView();

    const button = screen.getByRole("button", { name: "New category" });
    expect(button.getAttribute("title")).toBe("New category");
    expect(button.className).toContain("max-[520px]:size-11");
    const label = Array.from(button.querySelectorAll("span")).find(
      (s) => s.textContent === "New category"
    );
    expect(label?.className).toContain("max-[520px]:sr-only");
    expect(label?.className).not.toContain("hidden");
  });

  it("leaves the heading alone in its header while the create form is open", async () => {
    renderView();

    await userEvent.click(screen.getByRole("button", { name: "New category" }));

    expect(within(header()).queryByRole("button")).toBeNull();
  });

  it("keeps the list out of the bar, so it scrolls beneath", () => {
    renderView();

    expect(within(bar()).queryByRole("button", { name: "Edit Frontend" })).toBeNull();
  });

  // A form that tall, pinned, would leave little room for the list.
  it("keeps the new-category form out of the bar, in the list's flow", async () => {
    renderView();

    await userEvent.click(screen.getByRole("button", { name: "New category" }));

    const form = screen.getByRole("form", { name: "New category" });
    expect(form.closest("[data-pin-layer]")).toBeNull();
  });

  it("keeps a row's edit form out of the bar", async () => {
    renderView();

    await userEvent.click(screen.getByRole("button", { name: "Edit Frontend" }));

    const form = screen.getByRole("form", { name: "Edit Frontend" });
    expect(form.closest("[data-pin-layer]")).toBeNull();
  });
});

describe("CategoriesView task counts", () => {
  it("links a count to the task list narrowed to that category", () => {
    renderView(categories, { c1: 12 });

    const link = screen.getByRole("link", { name: "12 tasks in Frontend" });
    expect(link.getAttribute("href")).toBe("/tasks?category=c1");
    // The visible text stays the count alone, inside the name a screen reader hears.
    expect(link.textContent).toBe("12 tasks");
  });

  it("names a single task in the singular", () => {
    renderView(categories, { c2: 1 });

    expect(screen.getByRole("link", { name: "1 task in Backend" })).toBeDefined();
  });

  it("shows a count of none as plain text, not a link", () => {
    renderView(categories, { c1: 12 });

    expect(screen.queryByRole("link", { name: /in Backend$/ })).toBeNull();
    expect(screen.getAllByText("0 tasks")).toHaveLength(3);
  });

  it("keeps the count's look, adding an underline on hover, a ring on focus and a touch target", () => {
    renderView(categories, { c1: 12 });

    const classes = screen.getByRole("link", { name: "12 tasks in Frontend" }).className;
    expect(classes).toContain("text-text-faint");
    expect(classes).toContain("text-[12.5px]");
    expect(classes).toContain("hover:underline");
    expect(classes).toContain("focus-visible:ring-2");
    expect(classes).toContain("pointer-coarse:min-h-11");
  });
});
