import { act } from "@testing-library/react";

/** Stand-ins for the browser's ResizeObserver and IntersectionObserver, which jsdom lacks.
 *
 * jsdom lays nothing out, so a test says where an element is instead: `resize`
 * gives it a height and `place` puts its top edge somewhere in the window.
 * Each tells every observer watching that element, as the browser would when
 * the page grew or scrolled. An element observed after being sized or placed
 * is reported straight away, as the browser reports a new target.
 */

/** What a test has said about one element. */
type Geometry = { height?: number; top?: number };

const geometry = new WeakMap<Element, Geometry>();
const resizeObservers = new Set<FakeResizeObserver>();
const intersectionObservers = new Set<FakeIntersectionObserver>();

/** Height an element is taken to have when a test places it without sizing it. */
const DEFAULT_HEIGHT = 40;

/** Reports the heights a test gives the elements it watches. */
class FakeResizeObserver implements ResizeObserver {
  readonly targets = new Set<Element>();

  constructor(private readonly callback: ResizeObserverCallback) {}

  observe(target: Element) {
    this.targets.add(target);
    resizeObservers.add(this);
    if (geometry.get(target)?.height !== undefined) this.notify(target);
  }

  unobserve(target: Element) {
    this.targets.delete(target);
  }

  disconnect() {
    this.targets.clear();
    resizeObservers.delete(this);
  }

  notify(target: Element) {
    const blockSize = geometry.get(target)?.height ?? 0;
    const size = [{ blockSize, inlineSize: 0 }];
    const entry = {
      target,
      borderBoxSize: size,
      contentBoxSize: size,
      devicePixelContentBoxSize: size,
      contentRect: new DOMRect(0, 0, 0, blockSize),
    } as ResizeObserverEntry;
    this.callback([entry], this);
  }
}

/** Reports how much of each element it watches sits below its line, from where a test puts it. */
class FakeIntersectionObserver implements IntersectionObserver {
  readonly root = null;
  readonly rootMargin: string;
  readonly thresholds: readonly number[];
  readonly targets = new Set<Element>();

  constructor(
    private readonly callback: IntersectionObserverCallback,
    options: IntersectionObserverInit = {}
  ) {
    this.rootMargin = options.rootMargin ?? "0px";
    const threshold = options.threshold ?? 0;
    this.thresholds = Array.isArray(threshold) ? threshold : [threshold];
  }

  /** The top of the area this observer watches: the window's top, moved down by a negative top margin. */
  get line(): number {
    return -parseFloat(this.rootMargin.split(" ")[0]) || 0;
  }

  observe(target: Element) {
    this.targets.add(target);
    intersectionObservers.add(this);
    if (geometry.get(target)?.top !== undefined) this.notify(target);
  }

  unobserve(target: Element) {
    this.targets.delete(target);
  }

  disconnect() {
    this.targets.clear();
    intersectionObservers.delete(this);
  }

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }

  notify(target: Element) {
    const { top = 0, height = DEFAULT_HEIGHT } = geometry.get(target) ?? {};
    const rect = new DOMRect(0, top, 0, height);
    const visible = Math.max(0, Math.min(height, top + height - this.line));
    const entry = {
      target,
      time: 0,
      rootBounds: new DOMRect(0, this.line, 0, 0),
      boundingClientRect: rect,
      intersectionRect: new DOMRect(0, Math.max(top, this.line), 0, visible),
      intersectionRatio: height > 0 ? visible / height : 0,
      isIntersecting: visible > 0,
    } as IntersectionObserverEntry;
    this.callback([entry], this);
  }
}

/** Puts the stand-ins on `window`. Called once, from the component setup. */
export function installObservers() {
  window.ResizeObserver = FakeResizeObserver;
  window.IntersectionObserver = FakeIntersectionObserver;
}

/** Gives an element a height, telling every ResizeObserver watching it.
 *
 * @param element The element.
 * @param height Its new height in pixels.
 */
export function resize(element: Element, height: number) {
  geometry.set(element, { ...geometry.get(element), height });
  act(() => {
    for (const observer of [...resizeObservers]) {
      if (observer.targets.has(element)) observer.notify(element);
    }
  });
}

/** Puts an element's top edge somewhere in the window, telling every IntersectionObserver watching it.
 *
 * @param element The element.
 * @param top Its top edge, in pixels from the top of the window.
 */
export function place(element: Element, top: number) {
  geometry.set(element, { ...geometry.get(element), top });
  act(() => {
    for (const observer of [...intersectionObservers]) {
      if (observer.targets.has(element)) observer.notify(element);
    }
  });
}

/** The lines the live IntersectionObservers on an element watch, in pixels from the top of the window.
 *
 * @param element The element.
 * @returns One line per observer watching it.
 */
export function watchedLines(element: Element): number[] {
  return [...intersectionObservers].filter((o) => o.targets.has(element)).map((o) => o.line);
}
