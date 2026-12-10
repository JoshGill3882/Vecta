"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";

import { cn } from "@/src/shared/lib/utils";

/** Classes that stretch a pinned bar across the page's side padding and paint it with the page's own background.
 *
 * The negative margins match the side padding `<main>` gives every page, so
 * a pinned bar covers the full width of the content scrolling beneath it
 * rather than letting it show at the edges. The background is the page's
 * gradient fixed to the window, as the body's is, so a pinned bar reads as
 * part of the page rather than a panel laid over it.
 */
export const PINNED_BAR =
  "-mx-4 px-4 sm:-mx-[22px] sm:px-[22px] bg-background bg-(image:--bg-grad) bg-fixed";

/** What a stack offers the layers inside it. */
type PinnedStackValue = {
  /** Where a layer at this level pins, in pixels from the top of the window. */
  topOf: (level: number) => number;
  /** Records a layer's height, so the levels below it pin beneath it. */
  report: (key: string, level: number, height: number) => void;
  /** Drops a layer's height once it has gone. */
  forget: (key: string) => void;
};

/** Carries a stack's measurements down to its layers, through any components in between. */
const PinnedStackContext = createContext<PinnedStackValue | null>(null);

/** Calls back with an element's height each time it changes, including once straight away.
 *
 * @param element The element to measure.
 * @param onHeight Called with its height, border included, in pixels.
 * @returns Stops measuring.
 */
function observeHeight(element: Element, onHeight: (height: number) => void): () => void {
  const observer = new ResizeObserver(([entry]) => onHeight(entry.borderBoxSize[0].blockSize));
  observer.observe(element);
  return () => observer.disconnect();
}

/** Calls back with whether a sticky element is pinned each time that changes, including once straight away.
 *
 * The observer watches a line one pixel below where the element pins. An
 * element in the page's flow sits wholly below that line; once pinned, its
 * top edge rests just above it; once the end of its container has pushed it
 * out, none of it is below the line. So the browser reports only when the
 * element crosses one of those, rather than on every scroll.
 *
 * @param element The sticky element.
 * @param top Where it pins, in pixels from the top of the window.
 * @param onPinned Called with whether it is pinned.
 * @returns Stops watching.
 */
function observePinned(
  element: Element,
  top: number,
  onPinned: (pinned: boolean) => void
): () => void {
  const line = top + 1;
  const observer = new IntersectionObserver(
    ([entry]) => onPinned(entry.isIntersecting && entry.boundingClientRect.top < line),
    { rootMargin: `-${line}px 0px 0px 0px`, threshold: [0, 1] }
  );
  observer.observe(element);
  return () => observer.disconnect();
}

/** Tracks the height of the app's top bar, which every stack pins beneath.
 *
 * @returns Its height in pixels, or 0 until it has been measured.
 */
function useAppBarHeight(): number {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const bar = document.querySelector("[data-app-bar]");
    if (!bar) return;
    return observeHeight(bar, setHeight);
  }, []);
  return height;
}

/** A page whose heading, toolbars and list headings pin below the top bar while it scrolls.
 *
 * Each pinned part is a `PinnedLayer` with a level. Level 0 pins directly
 * below the top bar, and each level below that pins beneath the tallest layer
 * of every level above it, measured as it changes, so a bar that grows or
 * shrinks moves the layers beneath it with it.
 *
 * The stack also gives a control scrolled into view by the keyboard a scroll
 * margin as tall as every layer together (see `globals.css`), so tabbing to
 * one never leaves it behind them.
 */
export function PinnedStack({ className, children }: { className?: string; children: ReactNode }) {
  const appBarHeight = useAppBarHeight();
  const [layers, setLayers] = useState<ReadonlyMap<string, { level: number; height: number }>>(
    new Map()
  );

  const report = useCallback((key: string, level: number, height: number) => {
    setLayers((current) => {
      const known = current.get(key);
      if (known?.level === level && known.height === height) return current;
      return new Map(current).set(key, { level, height });
    });
  }, []);

  const forget = useCallback((key: string) => {
    setLayers((current) => {
      if (!current.has(key)) return current;
      const next = new Map(current);
      next.delete(key);
      return next;
    });
  }, []);

  // Several layers can share a level, such as one heading per section of a
  // list. Only one of them is pinned at a time, so the level takes the height
  // of its tallest.
  const levelHeights: number[] = [];
  for (const { level, height } of layers.values()) {
    levelHeights[level] = Math.max(levelHeights[level] ?? 0, height);
  }

  /** Where a layer at a level pins: below the top bar and the tallest layer of every level above.
   *
   * @param level The layer's level.
   * @returns Its distance from the top of the window, in pixels.
   */
  function topOf(level: number): number {
    let top = appBarHeight;
    for (let above = 0; above < level; above++) top += levelHeights[above] ?? 0;
    return top;
  }

  const style = { "--pinned-h": `${topOf(levelHeights.length)}px` } as CSSProperties;

  return (
    <PinnedStackContext value={{ topOf, report, forget }}>
      <section data-pinned-stack="" className={className} style={style}>
        {children}
      </section>
    </PinnedStackContext>
  );
}

/** A part of a `PinnedStack` page that pins while the page scrolls beneath it.
 *
 * It pins where its level says and stays pinned until the end of its parent
 * element scrolls past, so a heading inside a section of the list hands over
 * to the next section's. It carries `data-pinned` while pinned, which draws
 * its bottom edge (see `globals.css`). A lower level sits beneath a higher
 * one, so a heading pushed out of view slides under the bar above it.
 */
export function PinnedLayer({
  level,
  as: Tag = "div",
  className,
  style,
  children,
  ...props
}: {
  /** 0 pins directly below the top bar; each level after that, below the one before. */
  level: number;
  as?: "div" | "h2";
  children: ReactNode;
} & HTMLAttributes<HTMLElement>) {
  const stack = useContext(PinnedStackContext);
  if (!stack) throw new Error("PinnedLayer must be inside a PinnedStack.");
  const { topOf, report, forget } = stack;
  const top = topOf(level);

  const key = useId();
  const [element, setElement] = useState<HTMLElement | null>(null);
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    if (!element) return;
    return observeHeight(element, (height) => report(key, level, height));
  }, [element, key, level, report]);

  useEffect(() => () => forget(key), [key, forget]);

  useEffect(() => {
    if (!element) return;
    return observePinned(element, top, setPinned);
  }, [element, top]);

  return (
    <Tag
      ref={setElement}
      data-pin-layer=""
      data-pinned={pinned ? "" : undefined}
      className={cn("sticky transition-shadow duration-150", className)}
      style={{ ...style, top, zIndex: 30 - 10 * level }}
      {...props}
    >
      {children}
    </Tag>
  );
}
