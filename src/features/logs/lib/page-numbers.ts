/** One slot in the pager's row of page numbers: a page, or a gap standing for the pages it skips.
 *
 * The two gaps are told apart so that each can be given a React key of its own
 * when both show, either side of the current page.
 */
export type PageSlot = number | "gap-start" | "gap-end";

/** How many pages a skip arrow moves. */
export const PAGE_SKIP = 5;

/** The fewest pages that bring in the skip arrows.
 *
 * One more than the 7 slots a desktop row has, so the arrows arrive exactly
 * when the numbers can no longer show every page.
 */
export const SKIP_FROM = 8;

/** Which page numbers the pager shows, in order.
 *
 * The row has a fixed number of slots, `2 * around + 5`, and a gap counts as
 * one, so it is the same length on every page. With no more pages than slots,
 * every page shows. Otherwise the first and last pages always do, and:
 *
 * - near the start, the first pages up to the slots, then a gap: `1 2 3 4 5 … 25`
 * - in the middle, the current page with `around` either side, between gaps: `1 … 4 5 6 … 25`
 * - near the end, a gap, then the last pages: `1 … 21 22 23 24 25`
 *
 * A gap never stands for a single page: where it would, the row is still at
 * its start or end, so page 4 reads `1 2 3 4 5 … 25` and page 5 is the first
 * to read `1 … 4 5 6 … 25`.
 *
 * @param current The page showing, from 1.
 * @param count How many pages there are.
 * @param around How many pages show either side of the current one in the middle.
 * @returns The slots, left to right.
 */
export function pageSlots(current: number, count: number, around: number): PageSlot[] {
  const slots = 2 * around + 5;
  const run = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i);

  if (count <= slots) return run(1, count);
  if (current <= around + 3) return [...run(1, slots - 2), "gap-end", count];
  if (current >= count - around - 2) return [1, "gap-start", ...run(count - slots + 3, count)];
  return [1, "gap-start", ...run(current - around, current + around), "gap-end", count];
}

/** Where a skip arrow leads, and its name. */
export interface Skip {
  /** The page it goes to, from 1. */
  page: number;
  /** What it is called to a screen reader and in its tooltip. */
  label: string;
}

/** Where the skip-back arrow leads: 5 pages newer, or the first page when fewer remain.
 *
 * @param current The page showing, from 1.
 * @returns Its page and name.
 */
export function skipBack(current: number): Skip {
  if (current - PAGE_SKIP >= 1) {
    return { page: current - PAGE_SKIP, label: `${PAGE_SKIP} pages newer` };
  }
  return { page: 1, label: "First page" };
}

/** Where the skip-forward arrow leads: 5 pages older, or the last page when fewer remain.
 *
 * @param current The page showing, from 1.
 * @param count How many pages there are.
 * @returns Its page and name.
 */
export function skipForward(current: number, count: number): Skip {
  if (current + PAGE_SKIP <= count) {
    return { page: current + PAGE_SKIP, label: `${PAGE_SKIP} pages older` };
  }
  return { page: count, label: "Last page" };
}
