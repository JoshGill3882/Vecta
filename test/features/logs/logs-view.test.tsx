import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { act, render, screen, within } from "@testing-library/react";

import type { LogPage } from "@/src/server/services/logs";
import type { RetentionStatusDTO } from "@/src/shared/lib/dtos/settings";
import type { LogFilters } from "@/src/shared/lib/schemas/logs";
import { LogsView } from "@/src/features/logs/components/logs-view";
import { CHECK_INTERVAL } from "@/src/features/logs/components/new-entries-notice";
import type { LogEntryDTO } from "@/src/shared/lib/dtos/logs";
import { resize } from "@/test/support/observers";

// The filter bar navigates with the router, and the Retention card and Purge
// read the address, neither of which exists in a test. Their own behaviour is
// covered in their own tests.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

// The Retention card's controls call these; they reach the database, and the
// card's own behaviour is covered in retention-card.test.tsx.
vi.mock("@/src/features/logs/actions", () => ({
  setLogRetentionAction: vi.fn(),
  removeOldLogsAction: vi.fn(),
  purgeLogsAction: vi.fn(),
}));

/** The default retention, with nothing due to go and no run yet. */
const RETENTION: RetentionStatusDTO = {
  logRetentionDays: 90,
  lastAgeOut: null,
  cutoff: "2026-08-18T03:00:00.000Z",
  dueForRemoval: 0,
};

/** No filters, on the first page. */
const NO_FILTERS: LogFilters = { q: "", level: [], source: [], range: null, page: 1 };

/** An empty page of the log, for a test to fill in what it needs.
 *
 * @param change The fields that differ from an empty log.
 * @returns The page.
 */
function logPage(change: Partial<LogPage> = {}): LogPage {
  return {
    entries: [],
    page: 1,
    pageCount: 1,
    matching: 0,
    total: 0,
    oldest: null,
    levelCounts: { debug: 0, info: 0, warn: 0, error: 0 },
    sourceCounts: { auth: 0, tasks: 0, categories: 0, system: 0 },
    readAt: "2026-11-17T19:30:00.000Z",
    ...change,
  };
}

describe("LogsView", () => {
  it("is headed Logs", () => {
    render(<LogsView retention={RETENTION} filters={NO_FILTERS} page={logPage()} />);

    expect(screen.getByRole("heading", { level: 1, name: "Logs" })).toBeDefined();
  });

  it("counts every entry and dates the oldest", () => {
    render(
      <LogsView
        retention={RETENTION}
        filters={NO_FILTERS}
        page={logPage({ total: 1204, oldest: "2026-08-17T12:00:00.000Z" })}
      />
    );

    const summary = screen.getByText(/entries since/);
    expect(summary.textContent).toBe("1,204 entries since 17 Aug 2026");
    // The date is a <time>, so the exact moment stays machine-readable.
    expect(summary.querySelector("time")?.getAttribute("dateTime")).toBe(
      "2026-08-17T12:00:00.000Z"
    );
  });

  it("counts the whole log, not what the filters match", () => {
    render(
      <LogsView
        retention={RETENTION}
        filters={NO_FILTERS}
        page={logPage({ total: 40, matching: 3, oldest: "2026-11-01T12:00:00.000Z" })}
      />
    );

    expect(screen.getByText(/since/).textContent).toBe("40 entries since 1 Nov 2026");
  });

  it("names no date when the log is empty", () => {
    render(<LogsView retention={RETENTION} filters={NO_FILTERS} page={logPage()} />);

    expect(screen.getByText("0 entries")).toBeDefined();
    expect(screen.queryByText(/since/)).toBeNull();
  });

  it("offers the Export menu in the header, for what the filters match", () => {
    render(
      <LogsView
        retention={RETENTION}
        filters={{ q: "", level: ["error"], source: [], range: null, page: 1 }}
        page={logPage({ total: 40, matching: 3 })}
      />
    );

    const header = screen.getByRole("heading", { level: 1, name: "Logs" }).closest("header");
    const button = screen.getByRole("button", { name: "Export" });
    expect(header?.contains(button)).toBe(true);
    expect(button.hasAttribute("disabled")).toBe(false);
  });

  it("keeps the Export menu on the heading's row rather than wrapping it underneath", () => {
    render(<LogsView retention={RETENTION} filters={NO_FILTERS} page={logPage({ matching: 3 })} />);

    const header = screen.getByRole("heading", { level: 1, name: "Logs" }).closest("header");
    expect(header?.className).toContain("flex");
    expect(header?.className).not.toContain("flex-wrap");
    // The actions sit in a flex row of their own, so a second one is spaced from the first.
    const actions = screen.getByRole("button", { name: "Export" }).parentElement;
    expect(actions?.className.split(" ")).toEqual(
      expect.arrayContaining(["flex", "shrink-0", "gap-2"])
    );
  });

  it("offers Purge in the header's actions, after Export", () => {
    render(<LogsView retention={RETENTION} filters={NO_FILTERS} page={logPage({ total: 3 })} />);

    const exportButton = screen.getByRole("button", { name: "Export" });
    const purge = screen.getByRole("button", { name: "Purge…" });
    expect(purge.parentElement).toBe(exportButton.parentElement);
    expect(exportButton.compareDocumentPosition(purge) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
  });

  it("disables Purge when the log is empty", () => {
    render(<LogsView retention={RETENTION} filters={NO_FILTERS} page={logPage()} />);

    expect(screen.getByRole("button", { name: "Purge…" }).hasAttribute("disabled")).toBe(true);
  });

  it("disables the Export menu when nothing matches", () => {
    render(
      <LogsView
        retention={RETENTION}
        filters={{ q: "", level: ["error"], source: [], range: null, page: 1 }}
        page={logPage({ total: 40, matching: 0 })}
      />
    );

    expect(screen.getByRole("button", { name: "Export" }).hasAttribute("disabled")).toBe(true);
  });

  it("shows the Retention card between the header and the filters", () => {
    render(<LogsView retention={RETENTION} filters={NO_FILTERS} page={logPage()} />);

    const heading = screen.getByRole("heading", { level: 1, name: "Logs" });
    const card = screen.getByRole("region", { name: "Retention" });
    const filters = screen.getByRole("button", { name: /Level/ });
    expect(heading.compareDocumentPosition(card) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(card.compareDocumentPosition(filters) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows the retention it is given", () => {
    render(
      <LogsView
        retention={{ ...RETENTION, logRetentionDays: 30, dueForRemoval: 12 }}
        filters={NO_FILTERS}
        page={logPage()}
      />
    );

    expect(screen.getByRole("radio", { name: "30 days" }).getAttribute("aria-checked")).toBe(
      "true"
    );
    expect(screen.getByText("12 entries")).toBeDefined();
    expect(screen.getByRole("button", { name: "Remove now" })).toBeDefined();
  });

  it("shows the Retention card on an empty log too", () => {
    render(<LogsView retention={RETENTION} filters={NO_FILTERS} page={logPage()} />);

    expect(screen.getByRole("heading", { level: 2, name: "No log entries" })).toBeDefined();
    expect(screen.getByRole("region", { name: "Retention" })).toBeDefined();
  });

  it("lists the page's entries under their days", () => {
    const createdAt = new Date().toISOString();
    const entry = {
      id: "log_1",
      createdAt,
      kind: "activity" as const,
      level: "info" as const,
      event: "task.created",
      source: "tasks" as const,
      message: "Created a task",
      detail: { taskId: "t1", title: "Buy milk" },
    };
    render(
      <LogsView
        retention={RETENTION}
        filters={NO_FILTERS}
        page={logPage({ entries: [entry], total: 1, matching: 1, oldest: createdAt })}
      />
    );

    expect(screen.getByRole("heading", { level: 2, name: "Today" })).toBeDefined();
    expect(screen.getByText("Created “Buy milk”")).toBeDefined();
  });

  it("offers the pager once the matching entries fill more than one page", () => {
    render(
      <LogsView
        retention={RETENTION}
        filters={NO_FILTERS}
        page={logPage({ pageCount: 3, matching: 120 })}
      />
    );

    expect(screen.getByRole("navigation", { name: "Log pages" })).toBeDefined();
  });

  it("offers no pager while everything fits on one page", () => {
    render(
      <LogsView retention={RETENTION} filters={NO_FILTERS} page={logPage({ matching: 50 })} />
    );

    expect(screen.queryByRole("navigation", { name: "Log pages" })).toBeNull();
  });

  it("says new entries will appear while the log is empty, offering nothing to clear", () => {
    const { container } = render(
      <LogsView retention={RETENTION} filters={NO_FILTERS} page={logPage()} />
    );

    expect(container.querySelector("details")).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: "No log entries" })).toBeDefined();
    expect(screen.getByText("New activity will appear here as it happens.")).toBeDefined();
    expect(screen.queryByRole("link", { name: "Clear filters" })).toBeNull();
  });

  it("says nothing matches when the filters match no entries, with a link that clears them", () => {
    const { container } = render(
      <LogsView
        retention={RETENTION}
        filters={{ q: "", level: ["error"], source: ["auth"], range: null, page: 1 }}
        page={logPage({ total: 40, matching: 0, oldest: "2026-11-01T12:00:00.000Z" })}
      />
    );

    expect(container.querySelector("details")).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: "No matching entries" })).toBeDefined();
    expect(screen.getByText("Nothing matches the search and filters you have on.")).toBeDefined();
    expect(screen.getByRole("link", { name: "Clear filters" }).getAttribute("href")).toBe("/logs");
  });

  it("shows no empty state while there are entries to list", () => {
    const createdAt = new Date().toISOString();
    render(
      <LogsView
        retention={RETENTION}
        filters={NO_FILTERS}
        page={logPage({
          entries: [
            {
              id: "log_1",
              createdAt,
              kind: "operational",
              level: "info",
              event: "app.started",
              source: "system",
              message: "Started",
              detail: null,
            },
          ],
          total: 1,
          matching: 1,
          oldest: createdAt,
        })}
      />
    );

    expect(screen.queryByRole("heading", { name: "No log entries" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "No matching entries" })).toBeNull();
  });

  it("marks the page's search in each entry's message, whatever its case or the spaces around it", () => {
    const createdAt = new Date().toISOString();
    const { container } = render(
      <LogsView
        retention={RETENTION}
        filters={{ ...NO_FILTERS, q: "  START " }}
        page={logPage({
          entries: [
            {
              id: "log_1",
              createdAt,
              kind: "operational",
              level: "info",
              event: "app.started",
              source: "system",
              message: "Started",
              detail: null,
            },
          ],
          total: 1,
          matching: 1,
          oldest: createdAt,
        })}
      />
    );

    expect(container.querySelector("summary mark")?.textContent).toBe("Start");
  });

  describe("new entries", () => {
    beforeEach(() => {
      vi.useFakeTimers();
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => Response.json({ count: 2 }))
      );
    });

    afterEach(() => {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    });

    it("asks with the page's filters and moment, and says how many above the list, leaving the counts as they were", async () => {
      const filters: LogFilters = { ...NO_FILTERS, level: ["warn"] };
      render(
        <LogsView
          retention={RETENTION}
          filters={filters}
          page={logPage({ total: 10, matching: 4, readAt: "2026-11-17T19:30:00.000Z" })}
        />
      );

      await act(() => vi.advanceTimersByTimeAsync(CHECK_INTERVAL));

      expect(vi.mocked(fetch)).toHaveBeenCalledWith(
        "/api/logs/new?level=warn&readAt=2026-11-17T19%3A30%3A00.000Z",
        expect.anything()
      );
      const show = screen.getByRole("button", { name: "Show" });
      expect(show.closest("[role=status]")?.textContent).toBe("2 new entriesShow");
      // Above the list's empty state, below the filters.
      const empty = screen.getByRole("heading", { level: 2, name: "No matching entries" });
      expect(show.compareDocumentPosition(empty) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(screen.getByText("10 entries")).toBeDefined();
    });
  });
});

/** An info entry from the tasks source, written at a moment.
 *
 * @param id The entry's id.
 * @param at When it was written.
 * @returns The entry.
 */
function entry(id: string, at: string): LogEntryDTO {
  return {
    id,
    createdAt: at,
    kind: "activity",
    level: "info",
    event: "task.created",
    source: "tasks",
    message: "Created a task",
    detail: { taskId: id, title: id },
  };
}

describe("LogsView pinned layers", () => {
  /** A page with entries on two days, so the list has two day headings. */
  const TWO_DAYS = logPage({
    entries: [entry("a", "2026-11-17T12:00:00.000Z"), entry("b", "2026-11-16T12:00:00.000Z")],
    matching: 2,
    total: 2,
    oldest: "2026-11-16T12:00:00.000Z",
  });

  /** The pinned layer holding the page heading.
   *
   * @returns The layer.
   */
  function headingLayer(): HTMLElement {
    return screen.getByRole("heading", { level: 1, name: "Logs" }).closest("[data-pin-layer]")!;
  }

  /** The pinned layer holding the search box.
   *
   * @returns The layer.
   */
  function filtersLayer(): HTMLElement {
    return screen
      .getByRole("searchbox", { name: "Search log entries" })
      .closest("[data-pin-layer]")!;
  }

  it("pins the heading with Export and Purge", () => {
    render(<LogsView retention={RETENTION} filters={NO_FILTERS} page={TWO_DAYS} />);

    expect(within(headingLayer()).getByRole("button", { name: "Export" })).toBeDefined();
    expect(within(headingLayer()).getByRole("button", { name: "Purge…" })).toBeDefined();
  });

  it("leaves the Retention card out of every layer, so it scrolls away beneath the heading", () => {
    render(<LogsView retention={RETENTION} filters={NO_FILTERS} page={TWO_DAYS} />);

    const card = screen.getByRole("region", { name: "Retention" });
    expect(card.closest("[data-pin-layer]")).toBeNull();
  });

  it("pins the search and filters, the count they match and the new-entries notice as one layer", () => {
    render(
      <LogsView
        retention={RETENTION}
        filters={{ ...NO_FILTERS, q: "task" }}
        page={{ ...TWO_DAYS, matching: 1 }}
      />
    );

    const layer = filtersLayer();
    expect(layer).not.toBe(headingLayer());
    expect(within(layer).getByText("of 2 entries", { exact: false })).toBeDefined();
    // The notice is always mounted, as a status, so a screen reader hears it
    // appear; it is the layer's last part.
    expect(layer.lastElementChild?.getAttribute("role")).toBe("status");
  });

  it("pins the search and filters directly below the heading, wherever its height leaves them", () => {
    render(<LogsView retention={RETENTION} filters={NO_FILTERS} page={TWO_DAYS} />);

    resize(headingLayer(), 90);
    expect(filtersLayer().style.top).toBe("90px");

    resize(headingLayer(), 130);
    expect(filtersLayer().style.top).toBe("130px");
  });

  it("pins each day's heading below the search and filters", () => {
    render(<LogsView retention={RETENTION} filters={NO_FILTERS} page={TWO_DAYS} />);

    resize(headingLayer(), 90);
    resize(filtersLayer(), 60);

    const days = screen
      .getAllByRole("heading", { level: 2 })
      .filter((h) => h.closest("[data-log-list]"));
    expect(days).toHaveLength(2);
    for (const day of days) {
      expect(day.hasAttribute("data-pin-layer")).toBe(true);
      expect(day.style.top).toBe(`${90 + 60}px`);
    }
  });
});
