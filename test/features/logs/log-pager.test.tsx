import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";

import type { LogPage } from "@/src/server/services/logs";
import type { LogFilters } from "@/src/shared/lib/schemas/logs";
import { LogPager } from "@/src/features/logs/components/log-pager";

/** No filters, on the first page. */
const NO_FILTERS: LogFilters = { q: "", level: [], source: [], range: null, page: 1 };

/** The moment every page here was read up to, as each pager link writes it. */
const AT = "at=2026-11-17T19%3A30%3A00.000Z";

/** A page of a log of 1,204 matching entries, which fills 25 pages.
 *
 * @param page Which page it is.
 * @param change Any other fields that differ.
 * @returns The page.
 */
function logPage(page: number, change: Partial<LogPage> = {}): LogPage {
  return {
    entries: [],
    page,
    pageCount: 25,
    matching: 1204,
    total: 1204,
    oldest: null,
    levelCounts: { debug: 0, info: 1204, warn: 0, error: 0 },
    sourceCounts: { auth: 0, tasks: 1204, categories: 0, system: 0 },
    readAt: "2026-11-17T19:30:00.000Z",
    ...change,
  };
}

/** A page of a log of 250 matching entries, which fills 5 pages: few enough that every number shows and there are no skip arrows.
 *
 * @param page Which page it is.
 * @returns The page.
 */
function shortLogPage(page: number): LogPage {
  return logPage(page, { pageCount: 5, matching: 250 });
}

/** The names of the page-number links, in the order the document holds them.
 *
 * Both rows of numbers are in the document, and CSS shows one: the desktop's
 * first, then the phone's.
 *
 * @returns Names such as `Page 3`.
 */
function pageLinkNames(): string[] {
  return screen
    .queryAllByRole("link", { name: /^Page \d+$/ })
    .map((link) => link.getAttribute("aria-label") ?? "");
}

describe("LogPager", () => {
  it("draws nothing while the matching entries fit on one page", () => {
    const { container } = render(
      <LogPager page={logPage(1, { pageCount: 1, matching: 50 })} filters={NO_FILTERS} />
    );

    expect(container.innerHTML).toBe("");
  });

  it("is a navigation landmark named for the log's pages", () => {
    render(<LogPager page={logPage(2)} filters={NO_FILTERS} />);

    expect(screen.getByRole("navigation", { name: "Log pages" })).toBeDefined();
  });

  it("says which entries the page shows, of how many", () => {
    render(<LogPager page={logPage(2)} filters={NO_FILTERS} />);

    expect(screen.getByText("51-100 of 1,204")).toBeDefined();
  });

  describe("Newer and Older", () => {
    it("link to the pages either side", () => {
      render(<LogPager page={logPage(3)} filters={NO_FILTERS} />);

      expect(screen.getByRole("link", { name: "Newer" }).getAttribute("href")).toBe(
        `/logs?page=2&${AT}`
      );
      expect(screen.getByRole("link", { name: "Older" }).getAttribute("href")).toBe(
        `/logs?page=4&${AT}`
      );
    });

    it("show only an arrow, with the name in a tooltip as well", () => {
      render(<LogPager page={logPage(3)} filters={NO_FILTERS} />);

      const newer = screen.getByRole("link", { name: "Newer" });
      expect(newer.textContent).toBe("");
      expect(newer.getAttribute("title")).toBe("Newer");
      expect(screen.getByRole("link", { name: "Older" }).getAttribute("title")).toBe("Older");
    });

    it("leave the page number out of the first page's address", () => {
      render(<LogPager page={logPage(2)} filters={NO_FILTERS} />);

      expect(screen.getByRole("link", { name: "Newer" }).getAttribute("href")).toBe(`/logs?${AT}`);
    });

    it("keep the filters", () => {
      render(
        <LogPager
          page={logPage(2)}
          filters={{ q: "", level: ["warn", "error"], source: ["auth"], range: null, page: 2 }}
        />
      );

      expect(screen.getByRole("link", { name: "Newer" }).getAttribute("href")).toBe(
        `/logs?level=warn&level=error&source=auth&${AT}`
      );
      expect(screen.getByRole("link", { name: "Older" }).getAttribute("href")).toBe(
        `/logs?level=warn&level=error&source=auth&page=3&${AT}`
      );
    });

    // The server shows the last page for one past it, so the links are counted
    // from the page shown, not the one the URL asked for.
    it("count from the page shown, not the page asked for", () => {
      render(<LogPager page={logPage(25)} filters={{ ...NO_FILTERS, page: 90 }} />);

      expect(screen.getByRole("link", { name: "Newer" }).getAttribute("href")).toBe(
        `/logs?page=24&${AT}`
      );
      expect(screen.getByText("1,201-1,204 of 1,204")).toBeDefined();
    });

    it("dim Newer on the first page, still offering Older", () => {
      render(<LogPager page={logPage(1)} filters={NO_FILTERS} />);

      const newer = screen.getByRole("button", { name: "Newer" });
      expect(newer.hasAttribute("disabled")).toBe(true);
      expect(screen.queryByRole("link", { name: "Newer" })).toBeNull();
      expect(screen.getByRole("link", { name: "Older" })).toBeDefined();
    });

    it("dim Older on the last page, still offering Newer", () => {
      render(<LogPager page={logPage(25)} filters={NO_FILTERS} />);

      const older = screen.getByRole("button", { name: "Older" });
      expect(older.hasAttribute("disabled")).toBe(true);
      expect(screen.queryByRole("link", { name: "Older" })).toBeNull();
      expect(screen.getByRole("link", { name: "Newer" })).toBeDefined();
    });
  });

  // Every page of one view is read up to the same moment, so entries written
  // while it is open don't push the pages along.
  it("carries the moment the page was read up to on every link", () => {
    render(<LogPager page={logPage(12)} filters={{ ...NO_FILTERS, level: ["warn"], page: 12 }} />);

    const hrefs = screen.getAllByRole("link").map((link) => link.getAttribute("href") ?? "");
    expect(hrefs.length).toBeGreaterThan(0);
    for (const href of hrefs) {
      expect(new URL(href, "http://vecta.test").searchParams.get("at")).toBe(
        "2026-11-17T19:30:00.000Z"
      );
    }
  });

  describe("the page numbers", () => {
    it("show every page in both rows while they all fit", () => {
      render(<LogPager page={shortLogPage(3)} filters={NO_FILTERS} />);

      // Desktop row, then the phone's: every page but the current one is a link.
      expect(pageLinkNames()).toEqual([
        "Page 1",
        "Page 2",
        "Page 4",
        "Page 5",
        "Page 1",
        "Page 2",
        "Page 4",
        "Page 5",
      ]);
    });

    it("link to each page's address, leaving the page number out of the first's", () => {
      render(<LogPager page={shortLogPage(3)} filters={NO_FILTERS} />);

      const [first] = screen.getAllByRole("link", { name: "Page 1" });
      const [fifth] = screen.getAllByRole("link", { name: "Page 5" });
      expect(first.getAttribute("href")).toBe(`/logs?${AT}`);
      expect(fifth.getAttribute("href")).toBe(`/logs?page=5&${AT}`);
    });

    it("keep the filters", () => {
      render(
        <LogPager page={shortLogPage(3)} filters={{ ...NO_FILTERS, source: ["auth"], page: 3 }} />
      );

      const [fifth] = screen.getAllByRole("link", { name: "Page 5" });
      expect(fifth.getAttribute("href")).toBe(`/logs?source=auth&page=5&${AT}`);
    });

    it("mark the current page, which is not a link, and name it as a page", () => {
      const { container } = render(<LogPager page={shortLogPage(3)} filters={NO_FILTERS} />);

      expect(screen.queryByRole("link", { name: "Page 3" })).toBeNull();
      const current = [...container.querySelectorAll('[aria-current="page"]')];
      expect(current.map((cell) => cell.textContent)).toEqual(["Page 3", "Page 3"]);
      expect(current.every((cell) => cell.tagName === "SPAN")).toBe(true);
    });

    it("show 7 slots on the desktop, with gaps hidden from screen readers", () => {
      const { container } = render(<LogPager page={logPage(12)} filters={NO_FILTERS} />);

      // The phone's row holds only "12 of 25" here, so these are the desktop's.
      expect(pageLinkNames()).toEqual(["Page 1", "Page 11", "Page 13", "Page 25"]);
      const gaps = [...container.querySelectorAll('[aria-hidden="true"]')].filter(
        (el) => el.textContent === "…"
      );
      expect(gaps).toHaveLength(2);
    });

    it("give way on a phone to where the page is, once the skip arrows are in", () => {
      const { container } = render(<LogPager page={logPage(12)} filters={NO_FILTERS} />);

      const current = [...container.querySelectorAll('[aria-current="page"]')];
      expect(current.map((cell) => cell.textContent)).toEqual(["Page 12", "Page 12 of 25"]);
    });
  });

  describe("the skip arrows", () => {
    it("are missing while every number can show", () => {
      render(<LogPager page={logPage(3, { pageCount: 7, matching: 350 })} filters={NO_FILTERS} />);

      expect(screen.queryByRole("link", { name: /pages (newer|older)|First page|Last page/ })).toBe(
        null
      );
      expect(screen.queryByRole("button", { name: /First page|Last page/ })).toBeNull();
    });

    it("go 5 pages either way in the middle of the log", () => {
      render(<LogPager page={logPage(12)} filters={NO_FILTERS} />);

      const back = screen.getByRole("link", { name: "5 pages newer" });
      const forward = screen.getByRole("link", { name: "5 pages older" });
      expect(back.getAttribute("href")).toBe(`/logs?page=7&${AT}`);
      expect(forward.getAttribute("href")).toBe(`/logs?page=17&${AT}`);
      expect(back.getAttribute("title")).toBe("5 pages newer");
      expect(forward.getAttribute("title")).toBe("5 pages older");
    });

    it("go to the first and last pages when fewer than 5 remain", () => {
      render(<LogPager page={logPage(3, { pageCount: 10, matching: 500 })} filters={NO_FILTERS} />);

      expect(screen.getByRole("link", { name: "First page" }).getAttribute("href")).toBe(
        `/logs?${AT}`
      );
      expect(screen.getByRole("link", { name: "5 pages older" }).getAttribute("href")).toBe(
        `/logs?page=8&${AT}`
      );
    });

    it("are dimmed only on the end they lead to", () => {
      const { unmount } = render(<LogPager page={logPage(1)} filters={NO_FILTERS} />);
      expect(screen.getByRole("button", { name: "First page" }).hasAttribute("disabled")).toBe(
        true
      );
      expect(screen.getByRole("link", { name: "5 pages older" })).toBeDefined();
      unmount();

      render(<LogPager page={logPage(25)} filters={NO_FILTERS} />);
      expect(screen.getByRole("button", { name: "Last page" }).hasAttribute("disabled")).toBe(true);
      expect(screen.getByRole("link", { name: "5 pages newer" })).toBeDefined();
    });

    it("sit at the ends of the strip, around Newer and Older", () => {
      render(<LogPager page={logPage(12)} filters={NO_FILTERS} />);

      const names = screen
        .getAllByRole("link")
        .map((link) => link.getAttribute("aria-label"))
        .filter((name) => !/^Page /.test(name ?? ""));
      expect(names).toEqual(["5 pages newer", "Newer", "Older", "5 pages older"]);
    });
  });
});
