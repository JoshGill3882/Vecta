import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

import { PagerNav } from "@/src/features/logs/components/pager-nav";

/** Where the pager's top sits on screen, as `getBoundingClientRect` reports it; a test moves it to stand for the list above changing height. */
let navTop = 0;

/** A pager on the given page, with links standing in for the real ones, and a current page in each of two rows, as the real pager draws one per width.
 *
 * The links stop the click there, as jsdom can't follow one.
 *
 * @param page The page showing.
 * @returns The pager.
 */
function pager(page: number) {
  return (
    <PagerNav page={page}>
      <p>Range</p>
      <a href="/logs?page=2" onClick={(event) => event.preventDefault()}>
        Older
      </a>
      <a href="/logs?page=9" onClick={(event) => event.preventDefault()}>
        Page 9
      </a>
      <span aria-current="page" tabIndex={-1} data-row="wide">
        {page}
      </span>
      <span aria-current="page" tabIndex={-1} data-row="narrow">
        {page} of 25
      </span>
    </PagerNav>
  );
}

/** Makes one row's current page take up room on screen, as CSS would, leaving the other hidden.
 *
 * @param row Which row shows.
 */
function showRow(row: "wide" | "narrow") {
  const cell = document.querySelector<HTMLElement>(`[data-row="${row}"]`);
  if (!cell) throw new Error(`no ${row} row`);
  cell.getClientRects = () => [new DOMRect(0, 0, 38, 32)] as unknown as DOMRectList;
}

let scrollBy: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  navTop = 600;
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
    this: HTMLElement
  ) {
    return this.tagName === "NAV" ? new DOMRect(0, navTop, 800, 32) : new DOMRect();
  });
  scrollBy = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("PagerNav", () => {
  it("is the navigation landmark named for the log's pages", () => {
    render(pager(1));

    expect(screen.getByRole("navigation", { name: "Log pages" })).toBeDefined();
  });

  describe("keeping the pager in place", () => {
    it("scrolls by however far the pager moved once a link has changed the page", () => {
      const { rerender } = render(pager(1));

      fireEvent.click(screen.getByText("Older"));
      navTop = 450;
      rerender(pager(2));

      expect(scrollBy).toHaveBeenCalledOnce();
      expect(scrollBy).toHaveBeenCalledWith(0, -150);
    });

    it("scrolls down when the new page is taller", () => {
      const { rerender } = render(pager(1));

      fireEvent.click(screen.getByText("Older"));
      navTop = 720;
      rerender(pager(2));

      expect(scrollBy).toHaveBeenCalledWith(0, 120);
    });

    it("doesn't scroll when the pager stayed where it was", () => {
      const { rerender } = render(pager(1));

      fireEvent.click(screen.getByText("Older"));
      rerender(pager(2));

      expect(scrollBy).not.toHaveBeenCalled();
    });

    it("leaves the scroll alone when the page changes some other way, such as the back button", () => {
      const { rerender } = render(pager(2));

      navTop = 450;
      rerender(pager(1));

      expect(scrollBy).not.toHaveBeenCalled();
    });

    it("ignores a click that opens the link elsewhere", () => {
      const { rerender } = render(pager(1));

      fireEvent.click(screen.getByText("Older"), { ctrlKey: true });
      fireEvent.click(screen.getByText("Older"), { metaKey: true });
      fireEvent.click(screen.getByText("Older"), { shiftKey: true });
      navTop = 450;
      rerender(pager(2));

      expect(scrollBy).not.toHaveBeenCalled();
    });

    it("ignores a click on something that isn't a link", () => {
      const { rerender } = render(pager(1));

      fireEvent.click(screen.getByText("Range"));
      navTop = 450;
      rerender(pager(2));

      expect(scrollBy).not.toHaveBeenCalled();
    });

    it("keeps the pager in place only once per click", () => {
      const { rerender } = render(pager(1));

      fireEvent.click(screen.getByText("Older"));
      navTop = 450;
      rerender(pager(2));
      navTop = 300;
      rerender(pager(3));

      expect(scrollBy).toHaveBeenCalledOnce();
    });
  });

  describe("focus after a page change", () => {
    it("moves to the current page that is showing when what was pressed has gone", () => {
      const { rerender } = render(pager(1));
      showRow("narrow");

      fireEvent.click(screen.getByText("Page 9"));
      // The pressed link became the current page, so it is no longer there to
      // hold focus, which falls back to the document.
      (document.activeElement as HTMLElement | null)?.blur();
      rerender(pager(9));

      expect(document.activeElement?.getAttribute("data-row")).toBe("narrow");
    });

    it("stays on the link pressed while that link is still there", () => {
      const { rerender } = render(pager(1));
      showRow("wide");
      const older = screen.getByText("Older");

      older.focus();
      fireEvent.click(older);
      rerender(pager(2));

      expect(document.activeElement).toBe(older);
    });

    it("is left alone when the page changes without a click", () => {
      const { rerender } = render(pager(2));
      showRow("wide");

      rerender(pager(1));

      expect(document.activeElement).toBe(document.body);
    });
  });
});
