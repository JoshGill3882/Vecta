/** Classes that stretch a pinned bar across the page's side padding and paint it with the page's own background.
 *
 * The negative margins match the side padding `<main>` gives every page, so
 * a pinned bar covers the full width of the content scrolling beneath it
 * rather than letting it show at the edges. The background is the page's
 * gradient fixed to the window, as the body's is, so a pinned bar reads as
 * part of the page rather than a panel laid over it.
 *
 * It lives apart from `pinned-stack.tsx` because that is a client module: a
 * Server Component importing a value from one receives a reference it can only
 * render or pass on, not the value, so the Logs page would get no classes.
 */
export const PINNED_BAR =
  "-mx-4 px-4 sm:-mx-[22px] sm:px-[22px] bg-background bg-(image:--bg-grad) bg-fixed";
