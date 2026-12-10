import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { PinnedLayer, PinnedStack } from "@/src/shared/components/pinned-stack";
import { place, resize, watchedLines } from "@/test/support/observers";

/** Height the stand-in top bar is given, in pixels. */
const APP_BAR = 61;

let appBar: HTMLElement;

beforeEach(() => {
  appBar = document.createElement("header");
  appBar.setAttribute("data-app-bar", "");
  document.body.append(appBar);
  resize(appBar, APP_BAR);
});

afterEach(() => {
  appBar.remove();
});

/** A page with a bar at level 0 and up to two sections whose headings pin at level 1. */
function Page({ sections = 2 }: { sections?: number }) {
  return (
    <PinnedStack>
      <PinnedLayer level={0} data-testid="bar">
        Bar
      </PinnedLayer>
      <section>
        <PinnedLayer level={1} as="h2" data-testid="open">
          Open
        </PinnedLayer>
      </section>
      {sections > 1 && (
        <section>
          <PinnedLayer level={1} as="h2" data-testid="closed">
            Closed
          </PinnedLayer>
        </section>
      )}
    </PinnedStack>
  );
}

function renderStack() {
  const { rerender, unmount } = render(<Page />);
  return {
    rerender,
    unmount,
    stack: document.querySelector<HTMLElement>("[data-pinned-stack]")!,
    bar: screen.getByTestId("bar"),
    open: screen.getByTestId("open"),
    closed: screen.getByTestId("closed"),
  };
}

describe("PinnedLayer position", () => {
  it("pins level 0 directly below the top bar", () => {
    const { bar } = renderStack();

    expect(bar.style.top).toBe(`${APP_BAR}px`);
  });

  it("pins each level below the one above it", () => {
    const { bar, open, closed } = renderStack();

    resize(bar, 120);

    expect(open.style.top).toBe(`${APP_BAR + 120}px`);
    expect(closed.style.top).toBe(`${APP_BAR + 120}px`);
  });

  it("moves the levels below a bar when the bar grows or shrinks", () => {
    const { bar, open } = renderStack();

    resize(bar, 120);
    resize(bar, 164);
    expect(open.style.top).toBe(`${APP_BAR + 164}px`);

    resize(bar, 96);
    expect(open.style.top).toBe(`${APP_BAR + 96}px`);
  });

  it("follows the top bar when it changes height", () => {
    const { bar, open } = renderStack();
    resize(bar, 120);

    resize(appBar, 115);

    expect(bar.style.top).toBe("115px");
    expect(open.style.top).toBe(`${115 + 120}px`);
  });

  it("sits each level beneath the one above it, so a heading pushed out slides under the bar", () => {
    const { bar, open } = renderStack();

    expect(Number(bar.style.zIndex)).toBeGreaterThan(Number(open.style.zIndex));
  });

  it("is sticky, and keeps the element it was asked to be", () => {
    const { bar, open } = renderStack();

    expect(bar.classList).toContain("sticky");
    expect(bar.tagName).toBe("DIV");
    expect(open.tagName).toBe("H2");
  });
});

describe("PinnedLayer pinned state", () => {
  it("is not pinned while it sits in the page below where it pins", () => {
    const { bar } = renderStack();

    place(bar, APP_BAR + 12);

    expect(bar.hasAttribute("data-pinned")).toBe(false);
  });

  it("is pinned once it reaches where it pins", () => {
    const { bar } = renderStack();

    place(bar, APP_BAR);

    expect(bar.hasAttribute("data-pinned")).toBe(true);
  });

  it("stops being pinned when the page scrolls back to the top", () => {
    const { bar } = renderStack();
    place(bar, APP_BAR);

    place(bar, APP_BAR + 12);

    expect(bar.hasAttribute("data-pinned")).toBe(false);
  });

  it("stays pinned while the end of its section pushes it out, until it has gone", () => {
    const { bar, open } = renderStack();
    resize(bar, 120);
    resize(open, 40);
    const pinsAt = APP_BAR + 120;

    place(open, pinsAt - 30);
    expect(open.hasAttribute("data-pinned")).toBe(true);

    place(open, pinsAt - 40);
    expect(open.hasAttribute("data-pinned")).toBe(false);
  });

  it("watches the line just below where it pins, and moves the line when that changes", () => {
    const { bar, open } = renderStack();

    resize(bar, 120);
    expect(watchedLines(open)).toEqual([APP_BAR + 120 + 1]);

    resize(bar, 164);
    expect(watchedLines(open)).toEqual([APP_BAR + 164 + 1]);
  });

  it("stops watching once it has gone", () => {
    const { bar, unmount } = renderStack();
    expect(watchedLines(bar)).toHaveLength(1);

    unmount();

    expect(watchedLines(bar)).toEqual([]);
  });
});

describe("PinnedStack scroll margin", () => {
  it("is as tall as the top bar and every level together", () => {
    const { stack, bar, open, closed } = renderStack();

    resize(bar, 120);
    resize(open, 40);
    resize(closed, 44);

    // The two headings share a level, so it is the taller one that counts.
    expect(stack.style.getPropertyValue("--pinned-h")).toBe(`${APP_BAR + 120 + 44}px`);
  });

  it("forgets a layer once it has gone", () => {
    const { stack, bar, open, closed, rerender } = renderStack();
    resize(bar, 120);
    resize(open, 40);
    resize(closed, 44);

    rerender(<Page sections={1} />);

    expect(stack.style.getPropertyValue("--pinned-h")).toBe(`${APP_BAR + 120 + 40}px`);
  });
});

describe("PinnedLayer outside a stack", () => {
  it("says it needs one", () => {
    // React reports the error it rethrows; keep that out of the test output.
    const error = console.error;
    console.error = () => {};
    try {
      expect(() => render(<PinnedLayer level={0}>Bar</PinnedLayer>)).toThrow(/PinnedStack/);
    } finally {
      console.error = error;
    }
  });
});
