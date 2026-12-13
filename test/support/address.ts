import { useMemo, useSyncExternalStore } from "react";

/** What to tell when the address changes. */
const listeners = new Set<() => void>();

/** Tells every subscriber the address may have changed. */
function notify(): void {
  for (const listener of listeners) listener();
}

// Next follows `pushState` and `replaceState` through `useSearchParams`, and
// Back and Forward through `popstate`. jsdom keeps a real address and history
// but has no router to follow them, so the two methods are wrapped once here
// to announce each change, as Next's own patch does.
for (const method of ["pushState", "replaceState"] as const) {
  const original = window.history[method].bind(window.history);
  window.history[method] = (...args: Parameters<History["pushState"]>) => {
    original(...args);
    notify();
  };
}
window.addEventListener("popstate", notify);

/** Subscribes to changes of the address.
 *
 * @param listener Called after each change.
 * @returns The unsubscribe.
 */
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Stands in for Next's `useSearchParams`, reading jsdom's address and following its history.
 *
 * Mock `next/navigation` with it, so a component that writes its address with
 * the history API reads its own writes back, and Back and Forward reach it.
 *
 * @returns The address's query string, a new object only when it changes.
 */
export function useAddressSearchParams(): URLSearchParams {
  const search = useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => ""
  );
  return useMemo(() => new URLSearchParams(search), [search]);
}

/** Puts the test page at an address without adding a history entry.
 *
 * @param href The address, such as `/tasks?due=overdue`.
 */
export function setAddress(href: string): void {
  window.history.replaceState(null, "", href);
}

/** Steps back through the test page's history, and waits for jsdom to say so.
 *
 * jsdom moves through history asynchronously, firing `popstate` once it has,
 * as a browser does.
 */
export async function goBack(): Promise<void> {
  const moved = new Promise<void>((resolve) =>
    window.addEventListener("popstate", () => resolve(), { once: true })
  );
  window.history.back();
  await moved;
}
