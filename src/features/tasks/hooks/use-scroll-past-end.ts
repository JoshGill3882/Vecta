"use client";

import { useEffect, useEffectEvent, type RefObject } from "react";

/** Wheel input arriving at least this long after the last counts as a new scroll rather than momentum. */
export const WHEEL_PAUSE_MS = 300;

/** How far a swipe must travel up the screen to count. */
export const SWIPE_DISTANCE_PX = 40;

/** Whether the page is scrolled to its end with an element wholly on screen.
 *
 * Two pixels are allowed at the end, since a zoomed page can stop a fraction short of it.
 *
 * @param element The element that has to be on screen.
 * @returns Whether both hold.
 */
function atEnd(element: Element): boolean {
  const pageEnd = document.documentElement.scrollHeight;
  if (window.scrollY + window.innerHeight < pageEnd - 2) return false;
  const { top, bottom } = element.getBoundingClientRect();
  return top >= 0 && bottom <= window.innerHeight;
}

/** Calls back when the reader scrolls on after reaching the end of the page, with an element on screen.
 *
 * Only a wheel scroll down or a swipe up counts, each started once the page is
 * already at its end, so reaching the end shows the element before anything
 * happens, and scrolling by keyboard never counts. Momentum from the scroll that
 * reached the end is not a new scroll: wheel input counts only after a pause in
 * it, and a swipe only if it began at the end.
 *
 * The listeners are passive and on the window, attached only while `enabled`,
 * and each event is one check of the time or the scroll position.
 *
 * @param ref The element that has to be on screen.
 * @param enabled Whether to watch at all.
 * @param onPastEnd Called once per scroll that counts.
 */
export function useScrollPastEnd(
  ref: RefObject<Element | null>,
  enabled: boolean,
  onPastEnd: () => void
) {
  const pastEnd = useEffectEvent(onPastEnd);

  useEffect(() => {
    const element = ref.current;
    if (!enabled || !element) return;

    let lastWheel = -Infinity;
    let swipeFrom: number | null = null;

    /** Counts a wheel scroll down that starts after a pause, with the page at its end.
     *
     * @param event The wheel input.
     */
    const onWheel = (event: WheelEvent) => {
      const fresh = event.timeStamp - lastWheel >= WHEEL_PAUSE_MS;
      lastWheel = event.timeStamp;
      if (fresh && event.deltaY > 0 && atEnd(element)) pastEnd();
    };

    /** Notes where a one-finger touch began, if the page was already at its end.
     *
     * @param event The touch starting.
     */
    const onTouchStart = (event: TouchEvent) => {
      swipeFrom = event.touches.length === 1 && atEnd(element) ? event.touches[0].clientY : null;
    };

    /** Counts the touch once it has travelled far enough up the screen, and only once.
     *
     * @param event The touch moving.
     */
    const onTouchMove = (event: TouchEvent) => {
      if (swipeFrom === null || swipeFrom - event.touches[0].clientY < SWIPE_DISTANCE_PX) return;
      swipeFrom = null;
      pastEnd();
    };

    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("touchstart", onTouchStart);
      window.removeEventListener("touchmove", onTouchMove);
    };
  }, [ref, enabled]);
}
