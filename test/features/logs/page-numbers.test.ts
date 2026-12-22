import { describe, it, expect } from "vitest";

import {
  PAGE_SKIP,
  SKIP_FROM,
  pageSlots,
  skipBack,
  skipForward,
} from "@/src/features/logs/lib/page-numbers";

/** Writes a row of slots as the pager reads, such as `1 … 4 5 6 … 25`.
 *
 * @param slots The slots, left to right.
 * @returns The row as text, each gap as `…`.
 */
function row(slots: ReturnType<typeof pageSlots>): string {
  return slots.map((slot) => (typeof slot === "number" ? slot : "…")).join(" ");
}

describe("pageSlots", () => {
  describe("with one page either side, as from 720px", () => {
    it("shows every page while they fit the 7 slots", () => {
      expect(row(pageSlots(1, 2, 1))).toBe("1 2");
      expect(row(pageSlots(4, 7, 1))).toBe("1 2 3 4 5 6 7");
    });

    it("runs the first pages up to the slots near the start", () => {
      expect(row(pageSlots(1, 25, 1))).toBe("1 2 3 4 5 … 25");
      expect(row(pageSlots(4, 25, 1))).toBe("1 2 3 4 5 … 25");
    });

    it("never lets a gap stand for one page, so page 5 is the first in the middle", () => {
      expect(row(pageSlots(5, 25, 1))).toBe("1 … 4 5 6 … 25");
    });

    it("centres the current page between gaps in the middle", () => {
      expect(row(pageSlots(12, 25, 1))).toBe("1 … 11 12 13 … 25");
    });

    it("runs the last pages near the end", () => {
      expect(row(pageSlots(21, 25, 1))).toBe("1 … 20 21 22 … 25");
      expect(row(pageSlots(22, 25, 1))).toBe("1 … 21 22 23 24 25");
      expect(row(pageSlots(25, 25, 1))).toBe("1 … 21 22 23 24 25");
    });

    it("keeps the row at 7 slots on every page once there are more pages than that", () => {
      for (let current = 1; current <= 25; current++) {
        expect(pageSlots(current, 25, 1)).toHaveLength(7);
      }
    });

    it("includes the current page on every page", () => {
      for (let current = 1; current <= 25; current++) {
        expect(pageSlots(current, 25, 1)).toContain(current);
      }
    });

    it("handles the first count past the slots", () => {
      expect(row(pageSlots(1, 8, 1))).toBe("1 2 3 4 5 … 8");
      expect(row(pageSlots(5, 8, 1))).toBe("1 … 4 5 6 7 8");
    });

    it("tells the gaps apart, so each has its own key", () => {
      expect(pageSlots(12, 25, 1)).toEqual([1, "gap-start", 11, 12, 13, "gap-end", 25]);
    });
  });

  describe("with no pages either side, as on a phone", () => {
    it("shows every page while they fit the 5 slots", () => {
      expect(row(pageSlots(3, 5, 0))).toBe("1 2 3 4 5");
    });

    it("uses 5 slots at the start, in the middle and at the end", () => {
      expect(row(pageSlots(1, 7, 0))).toBe("1 2 3 … 7");
      expect(row(pageSlots(3, 7, 0))).toBe("1 2 3 … 7");
      expect(row(pageSlots(4, 7, 0))).toBe("1 … 4 … 7");
      expect(row(pageSlots(5, 7, 0))).toBe("1 … 5 6 7");
      expect(row(pageSlots(12, 25, 0))).toBe("1 … 12 … 25");
      expect(row(pageSlots(23, 25, 0))).toBe("1 … 23 24 25");
    });

    it("keeps the row at 5 slots on every page", () => {
      for (let current = 1; current <= 7; current++) {
        expect(pageSlots(current, 7, 0)).toHaveLength(5);
      }
    });
  });
});

describe("the skip arrows", () => {
  it("arrive one page past what a desktop row can show", () => {
    expect(SKIP_FROM).toBe(8);
    expect(pageSlots(1, SKIP_FROM - 1, 1)).not.toContain("gap-end");
    expect(pageSlots(1, SKIP_FROM, 1)).toContain("gap-end");
  });

  it("go 5 pages at a time", () => {
    expect(PAGE_SKIP).toBe(5);
    expect(skipBack(12)).toEqual({ page: 7, label: "5 pages newer" });
    expect(skipForward(12, 25)).toEqual({ page: 17, label: "5 pages older" });
  });

  it("still go 5 pages when that lands exactly on an end", () => {
    expect(skipBack(6)).toEqual({ page: 1, label: "5 pages newer" });
    expect(skipForward(20, 25)).toEqual({ page: 25, label: "5 pages older" });
  });

  it("go to the end instead when fewer than 5 pages remain", () => {
    expect(skipBack(4)).toEqual({ page: 1, label: "First page" });
    expect(skipForward(22, 25)).toEqual({ page: 25, label: "Last page" });
  });

  it("point at the page showing when already on that end", () => {
    expect(skipBack(1)).toEqual({ page: 1, label: "First page" });
    expect(skipForward(25, 25)).toEqual({ page: 25, label: "Last page" });
  });
});
