/** How many closed tasks the task list draws at a time. */
export const CLOSED_PAGE_SIZE = 20;

/** How much of a list drawn a set at a time is on screen. */
export interface ShowMoreState {
  /** How many items are drawn. */
  drawn: number;
  /** Whether the list is long enough to be drawn in sets, which is what shows its count line. */
  paged: boolean;
  /** How many items the next set adds, or 0 once every item is drawn. */
  next: number;
}

/** Works out how much of a list to draw, given how many items the reader has asked to see.
 *
 * A list no longer than one set is drawn whole and is not paged, so it gets no
 * count line or button. A longer one draws what was asked for, but never more
 * than it holds: narrowing can shrink the list below a count asked for earlier.
 *
 * @param total How many items the list holds.
 * @param shown How many items the reader has asked to see.
 * @param pageSize How many items each set adds.
 * @returns What to draw.
 */
export function showMoreState(total: number, shown: number, pageSize: number): ShowMoreState {
  const paged = total > pageSize;
  const drawn = paged ? Math.min(shown, total) : total;
  return { drawn, paged, next: Math.min(pageSize, total - drawn) };
}
