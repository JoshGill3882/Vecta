import { describe, it, expect } from "vitest";

import { showMoreState } from "@/src/features/tasks/lib/show-more";

describe("showMoreState", () => {
  it("draws a list of one set or fewer whole, with no count line or button", () => {
    expect(showMoreState(20, 20, 20)).toEqual({ drawn: 20, paged: false, next: 0 });
    expect(showMoreState(3, 20, 20)).toEqual({ drawn: 3, paged: false, next: 0 });
    expect(showMoreState(0, 20, 20)).toEqual({ drawn: 0, paged: false, next: 0 });
  });

  it("draws one set of a longer list, offering a whole set more", () => {
    expect(showMoreState(85, 20, 20)).toEqual({ drawn: 20, paged: true, next: 20 });
  });

  it("offers only what is left for the last set", () => {
    expect(showMoreState(85, 80, 20)).toEqual({ drawn: 80, paged: true, next: 5 });
  });

  it("stays paged once every item is drawn, so the count line remains", () => {
    expect(showMoreState(85, 100, 20)).toEqual({ drawn: 85, paged: true, next: 0 });
  });

  it("never draws more than the list holds after narrowing shrinks it", () => {
    expect(showMoreState(31, 60, 20)).toEqual({ drawn: 31, paged: true, next: 0 });
  });

  it("draws every item and is never paged with no set size", () => {
    expect(showMoreState(500, Infinity, Infinity)).toEqual({ drawn: 500, paged: false, next: 0 });
  });
});
