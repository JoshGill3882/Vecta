import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  act,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { toast } from "sonner";

import type { TaskDTO } from "@/src/shared/lib/dtos/tasks";
import type { CategoryDTO } from "@/src/shared/lib/dtos/categories";
import { useCollapsedSections } from "@/src/features/tasks/hooks/use-collapsed-sections";
import { SWIPE_DISTANCE_PX } from "@/src/features/tasks/hooks/use-scroll-past-end";
import {
  SECTION_COLLAPSE_COOKIE,
  SECTION_COLLAPSE_DEFAULTS,
} from "@/src/features/tasks/lib/section-collapse";
import { tasksEmptyStateHeadingId } from "@/src/features/tasks/components/tasks-empty-state";
import { taskSectionHeaderId } from "@/src/features/tasks/components/list/task-section";
import { goBack, setAddress } from "@/test/support/address";
import { resize } from "@/test/support/observers";
import { expectSearchRowAligned } from "@/test/support/search-row";

// `useServerAction` calls `useRouter().refresh()` after every action, and there
// is no Next router in a test. Mocking the module is how any component reaching
// `next/navigation` — directly or, as here, through a hook — becomes renderable.
// The search and filters live in the address, so `useSearchParams` follows
// jsdom's, and a router push or replace would be a navigation the list must
// never make.
const refresh = vi.fn();
const routerPush = vi.fn();
const routerReplace = vi.fn();
vi.mock("next/navigation", async () => {
  const { useAddressSearchParams } = await import("@/test/support/address");
  return {
    useRouter: () => ({ refresh, push: routerPush, replace: routerReplace, back: vi.fn() }),
    usePathname: () => "/tasks",
    useSearchParams: useAddressSearchParams,
  };
});

// Toasts render into a portal this view does not mount, so assertions would
// have nothing to find. Stubbed to keep the action path quiet and observable.
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

// The action modules reach Prisma through the service layer, which cannot load
// in jsdom. Every action a rendered view can invoke is stubbed at the boundary.
const deleteTaskAction = vi.fn(async () => ({ ok: true as const, data: undefined }));
const updateTaskAction = vi.fn(async () => ({ ok: true as const, data: null }));
const createTaskAction = vi.fn(async () => ({ ok: true as const, data: null }));
vi.mock("@/src/features/tasks/actions", () => ({
  createTaskAction: (...args: unknown[]) => createTaskAction(...(args as [])),
  updateTaskAction: (...args: unknown[]) => updateTaskAction(...(args as [])),
  deleteTaskAction: (...args: unknown[]) => deleteTaskAction(...(args as [])),
}));
vi.mock("@/src/features/categories/actions", () => ({
  createCategoryAction: vi.fn(async () => ({ ok: true, data: null })),
}));

// Imported after the mocks so the view picks them up.
const { TasksView } = await import("@/src/features/tasks/components/tasks-view");

const categories: CategoryDTO[] = [
  { id: "c1", name: "Infrastructure", color: "#3b9eff", createdAt: "2026-09-01T00:00:00.000Z" },
];

/** Builds a task fixture.
 *
 * @param over Fields to override on the default open, uncategorised task.
 * @returns One task in the shape the view receives it.
 */
function task(over: Partial<TaskDTO> = {}): TaskDTO {
  return {
    id: "t1",
    title: "Rate-limit failed login attempts",
    description: "",
    status: "open",
    categoryId: null,
    dueAt: null,
    createdAt: "2026-09-01T00:00:00.000Z",
    updatedAt: "2026-09-01T00:00:00.000Z",
    ...over,
  };
}

/** Renders the view with the props the route supplies.
 *
 * @param tasks The list to show.
 * @returns Testing Library's render result, for rerendering with a new list.
 */
function renderView(tasks: TaskDTO[]) {
  return render(
    <TasksView
      tasks={tasks}
      categories={categories}
      initialSort="updated_desc"
      initialCollapsed={SECTION_COLLAPSE_DEFAULTS}
    />
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  setAddress("/tasks");
});

describe("TasksView empty state", () => {
  // The regression this file exists for: the empty state used to render *below*
  // the three status sections rather than instead of them, so a new install
  // showed an empty list and a message telling it there was no list.
  it("replaces the status sections rather than sitting below them", () => {
    renderView([]);

    expect(screen.getByRole("heading", { name: "No tasks yet" })).toBeDefined();
    expect(screen.queryByRole("heading", { name: /^Open/ })).toBeNull();
    expect(screen.queryByRole("heading", { name: /^In Progress/ })).toBeNull();
    expect(screen.queryByRole("heading", { name: /^Closed/ })).toBeNull();
  });

  it("shows the status sections and no empty state once a task exists", () => {
    renderView([task()]);

    expect(screen.queryByRole("heading", { name: "No tasks yet" })).toBeNull();
    expect(screen.getByRole("heading", { name: /^Open/ })).toBeDefined();
  });
});

describe("TasksView toolbar", () => {
  it("draws every button beside the search box at the search box's height", () => {
    renderView([task()]);

    expectSearchRowAligned(screen.getByRole("searchbox", { name: "Search tasks" }));
  });
});

describe("TasksView pinned bar", () => {
  /** The pinned layer holding the page heading.
   *
   * @returns The bar.
   */
  function bar(): HTMLElement {
    return screen.getByRole("heading", { level: 1 }).closest<HTMLElement>("[data-pin-layer]")!;
  }

  it("holds the heading, New task, and the search and filters as one bar", () => {
    renderView([task()]);

    expect(bar()).not.toBeNull();
    expect(within(bar()).getByRole("button", { name: "New task" })).toBeDefined();
    expect(within(bar()).getByRole("searchbox", { name: "Search tasks" })).toBeDefined();
  });

  // jsdom applies no media queries, so these check the classes that lay out
  // the narrow header, and what the icon-only button keeps: a name for a screen
  // reader and a tooltip for a pointer, with the label hidden visually rather
  // than removed.
  it("keeps the heading and New task on one row at every width", () => {
    renderView([task()]);

    const header = screen.getByRole("heading", { level: 1 }).closest("header")!;
    expect(header.className).not.toContain("flex-col");
    // Level with the heading when narrow, so a subtitle that wraps cannot move it.
    expect(header.className).toContain("max-[520px]:items-start");
    expect(screen.getByRole("button", { name: "New task" }).className).not.toContain("w-full");
  });

  it("keeps New task's name on a narrow screen, where only its icon shows", () => {
    renderView([task()]);

    const button = screen.getByRole("button", { name: "New task" });
    expect(button.getAttribute("title")).toBe("New task");
    expect(button.className).toContain("max-[520px]:size-11");
    const label = Array.from(button.querySelectorAll("span")).find(
      (s) => s.textContent === "New task"
    );
    expect(label?.className).toContain("max-[520px]:sr-only");
    expect(label?.className).not.toContain("hidden");
  });

  it("holds the row of filters on, so it stays in view too", async () => {
    renderView([task()]);

    await userEvent.type(screen.getByRole("searchbox", { name: "Search tasks" }), "login");

    expect(within(bar()).getByText("“login”")).toBeDefined();
  });

  it("pins each status heading directly below the bar, wherever its height leaves them", () => {
    renderView([task(), task({ id: "t2", status: "in_progress" })]);

    resize(bar(), 150);
    const open = screen.getByRole("heading", { name: /^Open/ });
    expect(open.style.top).toBe("150px");

    resize(bar(), 190);
    expect(open.style.top).toBe("190px");
  });

  it("keeps the list out of the bar, so only the headings pin over it", () => {
    renderView([task()]);

    expect(within(bar()).queryByRole("article")).toBeNull();
  });
});

describe("TasksView focus after the last task is deleted", () => {
  // Deleting the only task unmounts the card holding focus, and the shared
  // restore drops to `<body>`. With no section header left to land on, the
  // empty state's heading is the fallback landmark.
  it("moves focus to the empty state heading", async () => {
    const user = userEvent.setup();
    const view = renderView([task()]);

    await user.click(
      screen.getByRole("button", { name: "Actions for Rate-limit failed login attempts" })
    );
    await user.click(screen.getByRole("menuitem", { name: /Delete/ }));

    const confirm = await screen.findByRole("alertdialog");
    await user.click(within(confirm).getByRole("button", { name: "Delete task" }));

    expect(deleteTaskAction).toHaveBeenCalledWith("t1");
    expect(refresh).toHaveBeenCalled();

    // The route would re-render the view with the refreshed list; this is that
    // re-render, and the effect keyed on `tasks` is what moves focus.
    view.rerender(
      <TasksView
        tasks={[]}
        categories={categories}
        initialSort="updated_desc"
        initialCollapsed={SECTION_COLLAPSE_DEFAULTS}
      />
    );

    const heading = document.getElementById(tasksEmptyStateHeadingId);
    expect(heading).not.toBeNull();
    expect(document.activeElement).toBe(heading);
  });
});

describe("TasksView delete from the task view", () => {
  const other = task({ id: "t2", title: "Rotate the session secret" });

  /** Opens the first task in the dialog and asks to delete it.
   *
   * @returns The user driving the test, the render result, and the task dialog.
   */
  async function openAndAskToDelete() {
    const user = userEvent.setup();
    const view = renderView([task(), other]);

    await user.click(screen.getByRole("button", { name: "Rate-limit failed login attempts" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Delete" }));

    return { user, view, dialog };
  }

  it("deletes through the confirmation, closes both layers and lands focus on the section", async () => {
    const { user, view } = await openAndAskToDelete();

    const confirm = await screen.findByRole("alertdialog");
    await user.click(within(confirm).getByRole("button", { name: "Delete task" }));

    expect(deleteTaskAction).toHaveBeenCalledWith("t1");
    await waitFor(() => {
      expect(screen.queryByRole("alertdialog")).toBeNull();
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    // The refreshed list, without the deleted task. The other task keeps the
    // Open section alive, so its header is the landmark rather than a fallback.
    view.rerender(
      <TasksView
        tasks={[other]}
        categories={categories}
        initialSort="updated_desc"
        initialCollapsed={SECTION_COLLAPSE_DEFAULTS}
      />
    );

    expect(document.activeElement).toBe(document.getElementById(taskSectionHeaderId("open")));
  });

  it("cancelling closes only the confirmation and returns focus to Delete", async () => {
    const { user, dialog } = await openAndAskToDelete();

    const confirm = await screen.findByRole("alertdialog");
    await user.click(within(confirm).getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(screen.queryByRole("alertdialog")).toBeNull());
    expect(screen.getByRole("dialog")).toBe(dialog);
    expect(document.activeElement).toBe(within(dialog).getByRole("button", { name: "Delete" }));
    expect(deleteTaskAction).not.toHaveBeenCalled();
  });

  it("a failed delete leaves the confirmation and the task open", async () => {
    deleteTaskAction.mockResolvedValueOnce({ ok: false, error: "Could not delete" } as never);
    const { user, dialog } = await openAndAskToDelete();

    const confirm = await screen.findByRole("alertdialog");
    await user.click(within(confirm).getByRole("button", { name: "Delete task" }));

    await waitFor(() =>
      expect(within(confirm).getByRole("button", { name: "Delete task" })).toHaveProperty(
        "disabled",
        false
      )
    );
    expect(screen.getByRole("alertdialog")).toBe(confirm);
    // The confirmation hides the task dialog from the accessibility tree while it
    // is open, so a role query cannot see it; it must still be in the document.
    expect(dialog.isConnected).toBe(true);
    expect(within(dialog).getByText("Rate-limit failed login attempts")).toBeDefined();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("offers no delete in edit mode", async () => {
    const user = userEvent.setup();
    renderView([task()]);

    await user.click(screen.getByRole("button", { name: "Rate-limit failed login attempts" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Edit" }));

    expect(within(dialog).getByRole("heading", { name: "Edit task" })).toBeDefined();
    expect(within(dialog).queryByRole("button", { name: /Delete/ })).toBeNull();
  });
});

describe("TasksView due filter", () => {
  // Due dates years in the past and none at all, so which option each task falls
  // in does not depend on the day the test runs.
  const late = task({ id: "t1", title: "Renew the TLS certificate", dueAt: "2020-01-01" });
  const undated = task({ id: "t2", title: "Tidy the README" });
  const lateButClosed = task({
    id: "t3",
    title: "Rotate the backup keys",
    dueAt: "2020-01-01",
    status: "closed",
  });

  it("narrows the list on its own, as search and categories do", async () => {
    const user = userEvent.setup();
    renderView([late, undated, lateButClosed]);

    await user.click(screen.getByRole("button", { name: "Due" }));
    await user.click(await screen.findByRole("menuitemcheckbox", { name: "Overdue" }));
    await user.keyboard("{Escape}");

    expect(screen.getByRole("status").textContent).toBe("1 of 3 tasks");
    expect(screen.getByRole("button", { name: "Renew the TLS certificate" })).toBeDefined();
    expect(screen.queryByRole("button", { name: "Tidy the README" })).toBeNull();
    // A closed task is never overdue, so its section empties and drops.
    expect(screen.queryByRole("heading", { name: /^Closed/ })).toBeNull();
  });

  it("shows every selected option's tasks, not only those in all of them", async () => {
    const user = userEvent.setup();
    renderView([late, undated, lateButClosed]);

    await user.click(screen.getByRole("button", { name: "Due" }));
    await user.click(await screen.findByRole("menuitemcheckbox", { name: "Overdue" }));
    await user.click(screen.getByRole("menuitemcheckbox", { name: "No due date" }));
    await user.keyboard("{Escape}");

    expect(screen.getByRole("status").textContent).toBe("2 of 3 tasks");
  });

  it("says the due-date filter emptied the list, and clears it", async () => {
    const user = userEvent.setup();
    renderView([late, undated, lateButClosed]);

    await user.click(screen.getByRole("button", { name: "Due" }));
    await user.click(await screen.findByRole("menuitemcheckbox", { name: "Due today" }));
    await user.keyboard("{Escape}");

    expect(screen.getByRole("heading", { name: "No matching tasks" })).toBeDefined();
    expect(screen.getByText("No tasks in the selected due dates.")).toBeDefined();

    await user.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(screen.getByRole("status").textContent).toBe("3 tasks across 1 category");
  });

  it("names the option as a chip, and Clear all takes the search with it", async () => {
    const user = userEvent.setup();
    renderView([late, undated, lateButClosed]);

    await user.type(screen.getByRole("searchbox", { name: "Search tasks" }), "renew");
    await user.click(screen.getByRole("button", { name: "Due" }));
    await user.click(await screen.findByRole("menuitemcheckbox", { name: "Overdue" }));
    await user.keyboard("{Escape}");

    const chips = screen.getByRole("list", { name: "Active filters" });
    expect(within(chips).getByText("“renew”")).toBeDefined();
    expect(within(chips).getByText("Overdue")).toBeDefined();

    await user.click(screen.getByRole("button", { name: "Clear all" }));

    expect(screen.queryByRole("list", { name: "Active filters" })).toBeNull();
    expect(screen.getByRole("searchbox", { name: "Search tasks" })).toHaveProperty("value", "");
    expect(screen.getByRole("status").textContent).toBe("3 tasks across 1 category");
  });
});

describe("TasksView narrowing in the address", () => {
  const work: CategoryDTO = {
    id: "c2",
    name: "Work",
    color: "#3b9eff",
    createdAt: "2026-09-01T00:00:00.000Z",
  };
  const late = task({ id: "t1", title: "Renew the TLS certificate", dueAt: "2020-01-01" });
  const undated = task({ id: "t2", title: "Tidy the README", categoryId: "c2" });
  const invoice = task({ id: "t3", title: "Send the invoice", categoryId: "c1" });
  const tasks = [late, undated, invoice];

  /** Renders the view with two categories, so the category filter has a choice.
   *
   * @returns Testing Library's render result.
   */
  function renderNarrowable() {
    return render(
      <TasksView
        tasks={tasks}
        categories={[...categories, work]}
        initialSort="updated_desc"
        initialCollapsed={SECTION_COLLAPSE_DEFAULTS}
      />
    );
  }

  /** The search box. */
  const searchbox = () => screen.getByRole("searchbox", { name: "Search tasks" });

  /** Ticks one due-date option and closes the menu.
   *
   * @param user The user-event instance.
   * @param name The option's name.
   */
  async function tickDue(user: ReturnType<typeof userEvent.setup>, name: string) {
    await user.click(screen.getByRole("button", { name: "Due" }));
    await user.click(await screen.findByRole("menuitemcheckbox", { name }));
    await user.keyboard("{Escape}");
  }

  it("opens already narrowed by the search and filters in the address", () => {
    setAddress("/tasks?q=renew&due=overdue");
    renderNarrowable();

    expect(searchbox()).toHaveProperty("value", "renew");
    expect(screen.getByRole("status").textContent).toBe("1 of 3 tasks");
    const chips = screen.getByRole("list", { name: "Active filters" });
    expect(within(chips).getByText("“renew”")).toBeDefined();
    expect(within(chips).getByText("Overdue")).toBeDefined();
  });

  it("reads Uncategorised and a category from the address", () => {
    setAddress("/tasks?category=c2&category=none");
    renderNarrowable();

    expect(screen.getByRole("status").textContent).toBe("2 of 3 tasks");
    expect(screen.queryByRole("button", { name: "Send the invoice" })).toBeNull();
  });

  it("drops what it does not recognise, rather than failing or narrowing to nothing", () => {
    setAddress("/tasks?due=someday&category=cgone&sort=title_asc&q=%20%20");
    renderNarrowable();

    expect(screen.getByRole("status").textContent).toBe("3 tasks across 2 categories");
    expect(screen.queryByRole("list", { name: "Active filters" })).toBeNull();
  });

  it("writes a ticked filter as a new history entry, which Back undoes", async () => {
    const user = userEvent.setup();
    renderNarrowable();
    const entries = window.history.length;

    await tickDue(user, "Overdue");

    expect(window.location.search).toBe("?due=overdue");
    expect(window.history.length).toBe(entries + 1);

    await act(goBack);

    expect(window.location.search).toBe("");
    expect(screen.getByRole("status").textContent).toBe("3 tasks across 2 categories");
  });

  it("writes the search once typing pauses, replacing the entry rather than adding one", async () => {
    const user = userEvent.setup();
    renderNarrowable();
    const entries = window.history.length;

    await user.type(searchbox(), "invoice");

    // The list narrows at once; only the address waits.
    expect(screen.getByRole("status").textContent).toBe("1 of 3 tasks");
    await waitFor(() => expect(window.location.search).toBe("?q=invoice"));
    expect(window.history.length).toBe(entries);
  });

  it("writes the waiting search with a filter picked before it was written", async () => {
    const user = userEvent.setup();
    renderNarrowable();

    await user.type(searchbox(), "renew");
    await tickDue(user, "Overdue");

    expect(window.location.search).toBe("?q=renew&due=overdue");
  });

  it("puts the search box back as Back finds it, keeping focus in the box", async () => {
    const user = userEvent.setup();
    renderNarrowable();

    await user.type(searchbox(), "renew");
    await waitFor(() => expect(window.location.search).toBe("?q=renew"));
    await tickDue(user, "Overdue");
    await user.click(searchbox());
    await user.clear(searchbox());
    await user.type(searchbox(), "tidy");
    await waitFor(() => expect(window.location.search).toBe("?q=tidy&due=overdue"));

    await act(goBack);

    expect(window.location.search).toBe("?q=renew");
    expect(searchbox()).toHaveProperty("value", "renew");
    expect(document.activeElement).toBe(searchbox());
    expect(screen.getByRole("status").textContent).toBe("1 of 3 tasks");
  });

  it("writes plain /tasks once Clear all takes everything off", async () => {
    const user = userEvent.setup();
    setAddress("/tasks?q=renew&due=overdue&category=c1");
    renderNarrowable();

    await user.click(screen.getByRole("button", { name: "Clear all" }));

    expect(window.location.pathname + window.location.search).toBe("/tasks");
    expect(searchbox()).toHaveProperty("value", "");
  });

  it("never navigates to narrow the list", async () => {
    const user = userEvent.setup();
    renderNarrowable();

    await user.type(searchbox(), "invoice");
    await tickDue(user, "Overdue");
    await waitFor(() => expect(window.location.search).toBe("?q=invoice&due=overdue"));

    expect(routerPush).not.toHaveBeenCalled();
    expect(routerReplace).not.toHaveBeenCalled();
    expect(refresh).not.toHaveBeenCalled();
  });

  it("leaves the sort order out of the address", async () => {
    const user = userEvent.setup();
    renderNarrowable();

    await user.click(screen.getByRole("button", { name: /^Sort:/ }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Title A-Z" }));

    expect(window.location.search).toBe("");

    // The order is a remembered preference, held for the whole file, so the
    // later tests' order is put back.
    await user.click(screen.getByRole("button", { name: /^Sort:/ }));
    await user.click(await screen.findByRole("menuitemradio", { name: "Recently updated" }));
  });
});

describe("TasksView errors from a rejected save", () => {
  /** Opens the task for editing and retitles it, ready to save.
   *
   * @param title What to type over the task's title.
   * @returns The user driving the test, and the task dialog.
   */
  async function editTitle(title: string) {
    const user = userEvent.setup();
    renderView([task()]);

    await user.click(screen.getByRole("button", { name: "Rate-limit failed login attempts" }));
    const dialog = await screen.findByRole("dialog");
    await user.click(within(dialog).getByRole("button", { name: "Edit" }));

    const input = within(dialog).getByRole("textbox", { name: /Title/ });
    await user.clear(input);
    if (title) await user.type(input, title);

    return { user, dialog, input };
  }

  /** Makes the next update fail the way the server reports it.
   *
   * @param error The failure's own message.
   * @param fieldErrors The field-keyed messages, if the failure has any.
   */
  function rejectNextUpdate(error: string, fieldErrors?: Record<string, string[]>) {
    updateTaskAction.mockResolvedValueOnce({ ok: false, error, fieldErrors } as never);
  }

  it("shows a field's error under that field, with no toast", async () => {
    rejectNextUpdate("Invalid input", { title: ["That title is already in use"] });
    const { user, dialog, input } = await editTitle("Rotate the session secret");

    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));

    const message = await within(dialog).findByText("That title is already in use");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect(input.getAttribute("aria-describedby")).toBe(message.id);
    expect(document.activeElement).toBe(input);
    expect(toast.error).not.toHaveBeenCalled();
    // A rejected save keeps the form open rather than returning to view mode.
    expect(within(dialog).getByRole("heading", { name: "Edit task" })).toBeDefined();
  });

  it("clears the server's message once the field is edited", async () => {
    rejectNextUpdate("Invalid input", { title: ["That title is already in use"] });
    const { user, dialog, input } = await editTitle("Rotate the session secret");

    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    await within(dialog).findByText("That title is already in use");

    await user.type(input, " again");

    expect(within(dialog).queryByText("That title is already in use")).toBeNull();
    expect(input.getAttribute("aria-invalid")).toBe("false");
  });

  it("still reports an error that names no field, as a toast", async () => {
    rejectNextUpdate("Missing Task ID");
    const { user, dialog } = await editTitle("Rotate the session secret");

    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("Missing Task ID"));
    expect(within(dialog).getByRole("heading", { name: "Edit task" })).toBeDefined();
  });

  it("reports an error for a field the form does not have, rather than dropping it", async () => {
    rejectNextUpdate("Invalid input", { priority: ["Required"] });
    const { user, dialog } = await editTitle("Rotate the session secret");

    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));

    await waitFor(() => expect(toast.error).toHaveBeenCalledWith("priority: Required"));
  });

  it("catches what the client can check before anything is sent", async () => {
    const { user, dialog } = await editTitle("");

    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));

    expect(await within(dialog).findByText("Title is required")).toBeDefined();
    expect(updateTaskAction).not.toHaveBeenCalled();
  });
});

describe("TasksView saving from one dialog", () => {
  /** Retitles the task in the open form.
   *
   * @param user The user driving the test.
   * @param dialog The task dialog.
   * @param title The new title.
   */
  async function retitle(
    user: ReturnType<typeof userEvent.setup>,
    dialog: HTMLElement,
    title: string
  ) {
    const input = within(dialog).getByRole("textbox", { name: /Title/ });
    await user.clear(input);
    await user.type(input, title);
  }

  it("creates a task from New task", async () => {
    const user = userEvent.setup();
    renderView([]);

    await user.click(screen.getByRole("button", { name: "New task" }));
    const dialog = await screen.findByRole("dialog");
    await retitle(user, dialog, "Rotate the session secret");
    await user.click(within(dialog).getByRole("button", { name: "Create task" }));

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Task created"));
    expect(createTaskAction).toHaveBeenCalledTimes(1);
    expect(updateTaskAction).not.toHaveBeenCalled();
  });

  // A successful create leaves the dialog open in view mode on the new task, and
  // its Edit button reopens the form on that task. A save from there once went
  // to the create action again, writing a second task instead of changing the first.
  it("updates the task just created when it is edited without reopening", async () => {
    const created = task({ id: "t-new", title: "Rotate the session secret" });
    createTaskAction.mockResolvedValueOnce({ ok: true, data: created } as never);
    const user = userEvent.setup();
    const view = renderView([]);

    await user.click(screen.getByRole("button", { name: "New task" }));
    await retitle(user, await screen.findByRole("dialog"), created.title);
    await user.click(screen.getByRole("button", { name: "Create task" }));
    await waitFor(() => expect(refresh).toHaveBeenCalled());

    // What the refresh does in the app: the route renders the view again with
    // the created task in the list. The dialog has to survive that.
    view.rerender(
      <TasksView
        tasks={[created]}
        categories={categories}
        initialSort="updated_desc"
        initialCollapsed={SECTION_COLLAPSE_DEFAULTS}
      />
    );

    const dialog = screen.getByRole("dialog");
    await user.click(await within(dialog).findByRole("button", { name: "Edit" }));
    await retitle(user, dialog, "Rotate the session secret quarterly");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));

    await waitFor(() =>
      expect(updateTaskAction).toHaveBeenCalledWith(
        "t-new",
        expect.objectContaining({ title: "Rotate the session secret quarterly" })
      )
    );
    expect(createTaskAction).toHaveBeenCalledTimes(1);
    expect(toast.success).toHaveBeenLastCalledWith("Changes saved");
  });

  it("keeps updating the same task across saves from a dialog opened on it", async () => {
    const titles = ["Rate-limit login attempts", "Rate-limit every login attempt"];
    for (const title of titles) {
      updateTaskAction.mockResolvedValueOnce({ ok: true, data: task({ title }) } as never);
    }
    const user = userEvent.setup();
    renderView([task()]);

    await user.click(screen.getByRole("button", { name: "Rate-limit failed login attempts" }));
    const dialog = await screen.findByRole("dialog");

    for (const title of titles) {
      await user.click(await within(dialog).findByRole("button", { name: "Edit" }));
      await retitle(user, dialog, title);
      await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
      await waitFor(() =>
        expect(updateTaskAction).toHaveBeenLastCalledWith("t1", expect.objectContaining({ title }))
      );
    }

    expect(updateTaskAction).toHaveBeenCalledTimes(2);
    expect(createTaskAction).not.toHaveBeenCalled();
  });
});

describe("TasksView Closed section paging", () => {
  /** Stores whether Closed is collapsed, through the hook that owns the cookie and its cache.
   *
   * @param collapsed Whether Closed starts collapsed.
   */
  function storeClosedCollapsed(collapsed: boolean) {
    const { result, unmount } = renderHook(() => useCollapsedSections());
    act(() => result.current.setCollapsed("closed", collapsed));
    unmount();
  }

  // Closed starts folded away, so every test here opens it first and puts the
  // default back after, leaving the other tests the preference they expect.
  beforeEach(() => storeClosedCollapsed(false));
  afterEach(() => {
    storeClosedCollapsed(SECTION_COLLAPSE_DEFAULTS.closed);
    document.cookie = `${SECTION_COLLAPSE_COOKIE}=; max-age=0; path=/`;
  });

  /** Builds closed tasks numbered from 1, the highest number updated most recently.
   *
   * @param count How many to build.
   * @param status The status to give them.
   * @returns The tasks, every third titled without "backup" so a search can match the rest.
   */
  function many(count: number, status: TaskDTO["status"] = "closed"): TaskDTO[] {
    return Array.from({ length: count }, (_, i) => {
      const n = i + 1;
      return task({
        id: `${status}-${n}`,
        title: n % 3 === 0 ? `${status} task ${n}` : `${status} backup task ${n}`,
        status,
        updatedAt: new Date(Date.UTC(2026, 0, 1, 0, n)).toISOString(),
      });
    });
  }

  /** Renders the view with every section open, Closed included.
   *
   * @param tasks The list to show.
   */
  function renderOpen(tasks: TaskDTO[]) {
    render(
      <TasksView
        tasks={tasks}
        categories={categories}
        initialSort="updated_desc"
        initialCollapsed={{ ...SECTION_COLLAPSE_DEFAULTS, closed: false }}
      />
    );
  }

  /** The section under a status heading, its heading included.
   *
   * @param name The start of the heading's name.
   * @returns The section.
   */
  function section(name: RegExp): HTMLElement {
    return screen.getByRole("heading", { name }).parentElement!;
  }

  /** The titles of the cards drawn in the Closed section, in order.
   *
   * @returns One title per card.
   */
  function closedTitles(): string[] {
    return within(section(/^Closed/))
      .getAllByRole("article")
      .map((card) => within(card).getByRole("heading", { level: 3 }).textContent ?? "");
  }

  /** The Closed section's count line, if it shows.
   *
   * @returns Its text, or null.
   */
  function countLine(): string | null {
    return within(section(/^Closed/)).queryByText(/^Showing/)?.textContent ?? null;
  }

  it("draws the first 20 closed tasks in the chosen order, with a count line and a button", () => {
    renderOpen(many(45));

    expect(closedTitles()).toHaveLength(20);
    expect(closedTitles()[0]).toBe("closed task 45");
    expect(countLine()).toBe("Showing 20 of 45");
    expect(screen.getByRole("button", { name: "Show 20 more" })).toBeDefined();
  });

  it("makes the count line a status, so a screen reader hears it change", () => {
    renderOpen(many(45));

    expect(within(section(/^Closed/)).getByRole("status").textContent).toBe("Showing 20 of 45");
  });

  it("keeps the total in the section's heading, not the number drawn", () => {
    renderOpen(many(45));

    expect(screen.getByRole("heading", { name: /^Closed/ }).textContent).toContain("45");
  });

  it("draws 20 or fewer whole, with neither line nor button", () => {
    renderOpen(many(20));

    expect(closedTitles()).toHaveLength(20);
    expect(countLine()).toBeNull();
    expect(screen.queryByRole("button", { name: /^Show \d+ more$/ })).toBeNull();
  });

  it("shows the next set on a press and moves focus to the first card it revealed", async () => {
    const user = userEvent.setup();
    renderOpen(many(45));

    await user.click(screen.getByRole("button", { name: "Show 20 more" }));

    expect(closedTitles()).toHaveLength(40);
    expect(countLine()).toBe("Showing 40 of 45");
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "closed backup task 25" })
    );
  });

  it("names the last set's exact size, then removes the button and keeps the line", async () => {
    const user = userEvent.setup();
    renderOpen(many(45));

    await user.click(screen.getByRole("button", { name: "Show 20 more" }));
    await user.click(screen.getByRole("button", { name: "Show 5 more" }));

    expect(closedTitles()).toHaveLength(45);
    expect(countLine()).toBe("Showing 45 of 45");
    expect(screen.queryByRole("button", { name: /^Show \d+ more$/ })).toBeNull();
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "closed backup task 5" })
    );
  });

  it("draws every Open and In Progress task, however many there are", () => {
    renderOpen([...many(45, "open"), ...many(45, "in_progress")]);

    expect(within(section(/^Open/)).getAllByRole("article")).toHaveLength(45);
    expect(within(section(/^In Progress/)).getAllByRole("article")).toHaveLength(45);
    expect(screen.queryByRole("button", { name: /^Show \d+ more$/ })).toBeNull();
  });

  it("pages the matches while narrowing, counting matches rather than closed tasks", async () => {
    const user = userEvent.setup();
    renderOpen(many(45));

    await user.type(screen.getByRole("searchbox", { name: "Search tasks" }), "backup");

    expect(closedTitles()).toHaveLength(20);
    expect(countLine()).toBe("Showing 20 of 30");
    expect(screen.getByRole("button", { name: "Show 10 more" })).toBeDefined();
  });

  it("matches a search against closed tasks not yet drawn", async () => {
    const user = userEvent.setup();
    renderOpen(many(45));

    await user.type(screen.getByRole("searchbox", { name: "Search tasks" }), "task 1");

    // Tasks 1 and 10 to 19 match; most sit beyond the first 20 drawn.
    expect(closedTitles()).toHaveLength(11);
    expect(countLine()).toBeNull();
  });

  it("goes back to 20 when narrowing starts and again when it ends", async () => {
    const user = userEvent.setup();
    renderOpen(many(45));
    const search = screen.getByRole("searchbox", { name: "Search tasks" });

    await user.click(screen.getByRole("button", { name: "Show 20 more" }));
    await user.type(search, "backup");
    expect(countLine()).toBe("Showing 20 of 30");

    await user.click(screen.getByRole("button", { name: "Show 10 more" }));
    await user.clear(search);
    expect(countLine()).toBe("Showing 20 of 45");
  });

  describe("scrolling on at the end of the page", () => {
    /** Scrolls the mouse wheel.
     *
     * @param deltaY How far, down when positive.
     */
    function wheel(deltaY = 100) {
      fireEvent.wheel(window, { deltaY });
    }

    /** Drags one finger up or down the screen.
     *
     * @param fromY Where the touch starts, from the top of the window.
     * @param toY Where it moves to.
     */
    function swipe(fromY: number, toY: number) {
      fireEvent.touchStart(window, { touches: [{ clientY: fromY }] });
      fireEvent.touchMove(window, { touches: [{ clientY: toY }] });
    }

    /** Makes the page taller than the window, so it is not scrolled to its end.
     *
     * jsdom lays nothing out, so the page otherwise has no height and always is.
     */
    function scrollAwayFromEnd() {
      Object.defineProperty(document.documentElement, "scrollHeight", {
        configurable: true,
        value: 5000,
      });
    }

    afterEach(() => {
      Reflect.deleteProperty(document.documentElement, "scrollHeight");
      vi.useRealTimers();
    });

    it("shows the next set on a wheel scroll down, leaving focus where it was", () => {
      renderOpen(many(45));
      const search = screen.getByRole("searchbox", { name: "Search tasks" });
      search.focus();

      wheel();

      expect(countLine()).toBe("Showing 40 of 45");
      expect(document.activeElement).toBe(search);
    });

    it("shows the next set on a swipe up of at least the swipe distance", () => {
      renderOpen(many(45));

      swipe(500, 500 - SWIPE_DISTANCE_PX + 1);
      expect(countLine()).toBe("Showing 20 of 45");

      swipe(500, 500 - SWIPE_DISTANCE_PX);
      expect(countLine()).toBe("Showing 40 of 45");
    });

    it("shows one set per swipe, however far it goes", () => {
      renderOpen(many(45));

      fireEvent.touchStart(window, { touches: [{ clientY: 600 }] });
      fireEvent.touchMove(window, { touches: [{ clientY: 550 }] });
      fireEvent.touchMove(window, { touches: [{ clientY: 400 }] });

      expect(countLine()).toBe("Showing 40 of 45");
    });

    it("ignores a wheel scroll up and a swipe down", () => {
      renderOpen(many(45));

      wheel(-100);
      swipe(400, 500);

      expect(countLine()).toBe("Showing 20 of 45");
    });

    it("ignores scrolling while the page is short of its end", () => {
      renderOpen(many(45));
      scrollAwayFromEnd();

      wheel();
      swipe(500, 400);

      expect(countLine()).toBe("Showing 20 of 45");
    });

    it("ignores scrolling while the button is off screen", () => {
      renderOpen(many(45));
      const button = screen.getByRole("button", { name: "Show 20 more" });
      vi.spyOn(button, "getBoundingClientRect").mockReturnValue(new DOMRect(0, 2000, 120, 40));

      wheel();
      swipe(500, 400);

      expect(countLine()).toBe("Showing 20 of 45");
    });

    it("takes wheel input with no pause as momentum from reaching the end", () => {
      vi.useFakeTimers({ toFake: ["Date"] });
      renderOpen(many(45));

      // The scroll that reaches the end: input arrives, then the page is there.
      scrollAwayFromEnd();
      wheel();
      Reflect.deleteProperty(document.documentElement, "scrollHeight");
      vi.advanceTimersByTime(100);
      wheel();
      expect(countLine()).toBe("Showing 20 of 45");

      vi.advanceTimersByTime(300);
      wheel();
      expect(countLine()).toBe("Showing 40 of 45");
    });

    it("ignores a swipe that began before the page reached its end", () => {
      renderOpen(many(45));

      scrollAwayFromEnd();
      fireEvent.touchStart(window, { touches: [{ clientY: 600 }] });
      Reflect.deleteProperty(document.documentElement, "scrollHeight");
      fireEvent.touchMove(window, { touches: [{ clientY: 400 }] });

      expect(countLine()).toBe("Showing 20 of 45");
    });

    it("never shows more for the keyboard, Tab included", async () => {
      const user = userEvent.setup();
      renderOpen(many(45));
      screen.getByRole("button", { name: "Show 20 more" }).focus();

      await user.keyboard("{End}{PageDown}{ArrowDown}");
      await user.tab();

      expect(countLine()).toBe("Showing 20 of 45");
    });

    it("stops once every card is drawn", () => {
      renderOpen(many(30));

      wheel();
      expect(countLine()).toBe("Showing 30 of 30");

      vi.useFakeTimers({ toFake: ["Date"] });
      vi.advanceTimersByTime(400);
      wheel();
      expect(countLine()).toBe("Showing 30 of 30");
    });

    it("watches a button that appears when the list grows past a set", () => {
      const view = render(
        <TasksView
          tasks={many(20)}
          categories={categories}
          initialSort="updated_desc"
          initialCollapsed={{ ...SECTION_COLLAPSE_DEFAULTS, closed: false }}
        />
      );
      view.rerender(
        <TasksView
          tasks={many(25)}
          categories={categories}
          initialSort="updated_desc"
          initialCollapsed={{ ...SECTION_COLLAPSE_DEFAULTS, closed: false }}
        />
      );

      wheel();

      expect(countLine()).toBe("Showing 25 of 25");
    });
  });
});
