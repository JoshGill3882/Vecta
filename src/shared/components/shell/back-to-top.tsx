"use client";

import { useSyncExternalStore } from "react";
import { ArrowUp } from "lucide-react";

import { Button } from "@/src/shared/components/ui/button";
import { cn } from "@/src/shared/lib/utils";

/** How far down the page, in pixels, the button appears at the least, however short the window. */
export const SHOW_AFTER = 600;

/** Tells React to check again whenever the page scrolls or the window changes size.
 *
 * @param onChange Called on each scroll and resize.
 * @returns Stops listening.
 */
function subscribe(onChange: () => void): () => void {
  window.addEventListener("scroll", onChange, { passive: true });
  window.addEventListener("resize", onChange);
  return () => {
    window.removeEventListener("scroll", onChange);
    window.removeEventListener("resize", onChange);
  };
}

/** Whether the page is scrolled further down than the larger of `SHOW_AFTER` and the window's height.
 *
 * @returns True once the button should show.
 */
function isScrolledPastAScreen(): boolean {
  return window.scrollY > Math.max(SHOW_AFTER, window.innerHeight);
}

/** What the server renders: it has no window to scroll, and every page loads at its top.
 *
 * @returns Always false, so the button starts hidden.
 */
function isScrolledOnServer(): boolean {
  return false;
}

/** Scrolls back to the top of the page and moves focus to its heading. */
function backToTop() {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });

  // Focus follows the view, so the next Tab carries on from the top rather
  // than from wherever the reader had reached. A heading is not focusable by
  // default; tabIndex -1 lets a script focus it without adding it to the Tab
  // order. preventScroll leaves the scroll to scrollTo, which a jump straight
  // to the heading would cut short.
  const heading = document.querySelector<HTMLElement>("main h1");
  if (!heading) return;
  if (!heading.hasAttribute("tabindex")) heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
}

/** A Back to top button that shows once the page is scrolled more than a screen down.
 *
 * Whether it shows is read from the window on every scroll, but React only
 * re-renders when the answer changes, since `useSyncExternalStore` compares
 * the boolean it returns.
 *
 * Hidden, it is `inert`, so neither Tab nor a screen reader can reach it, and
 * it fades rather than disappearing. Below 720px it is a 44px circle showing
 * only the arrow; its label stays for a screen reader. `<main>`'s bottom
 * padding is taller than the button and its gap, so it never covers the
 * page's last content. While it shows, `data-show` moves the toasts up above
 * it (see `globals.css`).
 */
export function BackToTop() {
  const show = useSyncExternalStore(subscribe, isScrolledPastAScreen, isScrolledOnServer);

  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      onClick={backToTop}
      inert={!show}
      data-back-to-top=""
      data-show={show ? "" : undefined}
      className={cn(
        "bg-popover hover:bg-surface-3 dark:bg-popover dark:hover:bg-surface-3 fixed right-4 bottom-(--back-to-top-bottom) z-45 rounded-full px-3.5 shadow-lg transition-[opacity,translate] duration-150 motion-reduce:transition-none max-[719px]:size-11 max-[719px]:px-0 min-[720px]:right-[22px]",
        show ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-2 opacity-0"
      )}
    >
      <ArrowUp aria-hidden className="size-[15px]" />
      <span className="max-[719px]:sr-only">Back to top</span>
    </Button>
  );
}
