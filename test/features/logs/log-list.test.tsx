import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";

import type { LogEntryDTO } from "@/src/shared/lib/dtos/logs";
import { LogList } from "@/src/features/logs/components/log-list";
import { PinnedStack } from "@/src/shared/components/pinned-stack";

/** A task entry written at a local time.
 *
 * @param id The entry's id, which is also its task's title.
 * @param at When it was written, in local time.
 * @returns The entry.
 */
function entryAt(id: string, at: Date): LogEntryDTO {
  return {
    id,
    createdAt: at.toISOString(),
    kind: "activity",
    level: "info",
    event: "task.created",
    source: "tasks",
    message: "Created a task",
    detail: { taskId: id, title: id },
  };
}

const NOW = new Date(2026, 10, 14, 15, 0);
const ENTRIES = [
  entryAt("a", new Date(2026, 10, 14, 14, 0)),
  entryAt("b", new Date(2026, 10, 14, 9, 0)),
  entryAt("c", new Date(2026, 10, 13, 18, 0)),
  entryAt("d", new Date(2026, 10, 10, 8, 0)),
];

/** Renders the list inside the page's pinned stack, as the Logs page does.
 *
 * @param needle The search to mark in each message, already normalised.
 * @returns Testing Library's render result.
 */
function renderList(needle = "") {
  return render(
    <PinnedStack>
      <LogList entries={ENTRIES} now={NOW} needle={needle} />
    </PinnedStack>
  );
}

describe("LogList", () => {
  it("heads each day, newest first", () => {
    renderList();

    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Today",
      "Yesterday",
      "Tue 10 Nov",
    ]);
  });

  it("puts each entry under its own day, as a region named by the heading", () => {
    renderList();

    const today = screen.getByRole("region", { name: "Today" });
    expect(within(today).getByText("Created “a”")).toBeDefined();
    expect(within(today).getByText("Created “b”")).toBeDefined();
    expect(within(today).queryByText("Created “c”")).toBeNull();
    expect(
      within(screen.getByRole("region", { name: "Yesterday" })).getByText("Created “c”")
    ).toBeDefined();
  });

  it("keeps the entries in the order given", () => {
    const { container } = renderList();

    const messages = Array.from(container.querySelectorAll("summary")).map(
      (summary) => summary.querySelector("span[title]")?.textContent
    );
    expect(messages).toEqual(["Created “a”", "Created “b”", "Created “c”", "Created “d”"]);
  });

  it("marks the search in every row's message", () => {
    const { container } = renderList("created");

    expect(Array.from(container.querySelectorAll("mark"), (mark) => mark.textContent)).toEqual([
      "Created",
      "Created",
      "Created",
      "Created",
    ]);
  });

  it("hides the column header from screen readers, whose rows say what each cell is", () => {
    renderList();

    expect(screen.getByText("Message").parentElement?.getAttribute("aria-hidden")).toBe("true");
  });

  it("is marked so the new-entries notice can find its first entry, the newest", () => {
    const { container } = renderList();

    const first = container.querySelector("[data-log-list] summary");
    expect(first).toBe(container.querySelector("summary"));
  });

  // A card whose overflow is hidden becomes a scrolling box of its own, and a
  // sticky heading inside it pins to the card, which never scrolls, rather
  // than to the window. Clipping rounds the corners without that.
  it("clips its rounded corners rather than hiding overflow, so its day headings can pin to the window", () => {
    const { container } = renderList();

    const card = container.querySelector("[data-log-list]")!;
    expect(card.classList).toContain("overflow-clip");
    expect(card.classList).not.toContain("overflow-hidden");
  });

  it("pins each day's heading, inside its own day so the day's end hands it over", () => {
    renderList();

    for (const heading of screen.getAllByRole("heading", { level: 2 })) {
      expect(heading.hasAttribute("data-pin-layer")).toBe(true);
      expect(heading.parentElement?.tagName).toBe("SECTION");
    }
  });
});
