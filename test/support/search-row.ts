import { expect } from "vitest";

/** The search box's height classes: 36px with a mouse, 44px on a touch screen. */
const SEARCH_HEIGHT = ["h-9", "pointer-coarse:h-11"];

/** The `Button` sizes drawn at those same heights, as a labelled button and as a square icon. */
const SEARCH_HEIGHT_SIZES = ["lg", "icon-lg"];

/** Checks every button in a search box's row is drawn at the search box's height.
 *
 * jsdom lays nothing out, so the heights cannot be measured. Instead the box's
 * height classes and each button's `Button` size are checked against the pair
 * known to match, so a control added to the row at the default size fails
 * here rather than sitting visibly shorter. The search box's own clear button
 * sits inside the box and is left out.
 *
 * @param searchbox The search box whose row is checked.
 */
export function expectSearchRowAligned(searchbox: HTMLElement): void {
  expect([...searchbox.classList]).toEqual(expect.arrayContaining(SEARCH_HEIGHT));

  const field = searchbox.parentElement;
  const row = field?.parentElement;
  if (!field || !row) throw new Error("The search box is not inside a field and a row");

  const buttons = [...row.querySelectorAll("button")].filter((button) => !field.contains(button));
  expect(buttons.length).toBeGreaterThan(0);

  for (const button of buttons) {
    const name = button.getAttribute("aria-label") ?? button.textContent;
    expect(SEARCH_HEIGHT_SIZES, `the ${name} button's size`).toContain(button.dataset.size);
  }
}
