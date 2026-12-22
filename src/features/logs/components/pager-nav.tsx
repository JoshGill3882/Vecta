"use client";

import { useLayoutEffect, useRef, type MouseEvent, type ReactNode } from "react";

/** Whether a click is a plain one that follows a link in this tab.
 *
 * A click with a modifier key, or with any button but the main one, opens the
 * link elsewhere, so this page doesn't change and there is nothing to keep in
 * place.
 *
 * @param event The click.
 * @returns True when it follows a link in this tab.
 */
function followsLinkHere(event: MouseEvent): boolean {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return false;
  }
  return event.target instanceof Element && event.target.closest("a[href]") !== null;
}

/** The first element marked as the current page that is showing.
 *
 * The pager draws a row of numbers for each width and CSS hides one, so of
 * the cells marked current only one takes up any room on screen.
 *
 * @param nav The pager.
 * @returns That cell, if there is one.
 */
function shownCurrentPage(nav: HTMLElement): HTMLElement | undefined {
  return [...nav.querySelectorAll<HTMLElement>('[aria-current="page"]')].find(
    (cell) => cell.getClientRects().length > 0
  );
}

/** The pager's landmark, which keeps the pager where it was on screen when one of its links changes the page.
 *
 * A new page is rarely the same height as the last: it can hold more day
 * headings, or be the short last page. Everything below the list would move,
 * the pager with it, and the next press would land on whatever moved under
 * the pointer. So a click notes where the pager sits, and once the new page
 * is drawn the window scrolls by however far the pager moved. Its links
 * don't scroll the window themselves, which leaves this as the only scroll.
 *
 * A pressed number becomes the current page, which isn't a link, and an
 * arrow pressed onto the end it leads to becomes a disabled button, so in
 * either case the element that had focus is gone. Focus then moves to the
 * current page rather than falling back to the top of the document.
 *
 * `page` is the page showing, so the work runs once each time it changes.
 */
export function PagerNav({
  page,
  className,
  children,
}: {
  page: number;
  className?: string;
  children: ReactNode;
}) {
  const nav = useRef<HTMLElement>(null);
  const topBefore = useRef<number | null>(null);

  /** Notes where the pager sits before one of its links changes the page.
   *
   * Runs in the capture phase, so the position is taken before the link's
   * own click handler starts the navigation.
   *
   * @param event The click, anywhere in the pager.
   */
  function notePosition(event: MouseEvent<HTMLElement>) {
    if (!followsLinkHere(event) || !nav.current) return;
    topBefore.current = nav.current.getBoundingClientRect().top;
  }

  // A layout effect, so the scroll happens before the new page is painted
  // and the pager never shows in the wrong place, even for a frame.
  useLayoutEffect(() => {
    const element = nav.current;
    const before = topBefore.current;
    topBefore.current = null;
    if (before === null || !element) return;

    const moved = element.getBoundingClientRect().top - before;
    if (moved !== 0) window.scrollBy(0, moved);

    if (!element.contains(document.activeElement)) {
      shownCurrentPage(element)?.focus({ preventScroll: true });
    }
  }, [page]);

  return (
    <nav ref={nav} aria-label="Log pages" className={className} onClickCapture={notePosition}>
      {children}
    </nav>
  );
}
