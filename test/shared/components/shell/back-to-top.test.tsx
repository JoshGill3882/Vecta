import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { BackToTop, SHOW_AFTER } from "@/src/shared/components/shell/back-to-top";

/** Puts the page at a scroll position in a window of a height, and tells the page it scrolled.
 *
 * @param scrollY How far down the page is scrolled, in pixels.
 * @param innerHeight The window's height, in pixels.
 */
function scrollTo(scrollY: number, innerHeight = 500) {
  Object.defineProperty(window, "scrollY", { value: scrollY, configurable: true });
  Object.defineProperty(window, "innerHeight", { value: innerHeight, configurable: true });
  act(() => {
    window.dispatchEvent(new Event("scroll"));
  });
}

/** The button, found whether or not it is showing. */
function button(): HTMLElement {
  return document.querySelector<HTMLElement>("[data-back-to-top]")!;
}

/** Whether the button is showing: reachable, and drawn opaque. */
function showing(): boolean {
  return !button().hasAttribute("inert") && button().hasAttribute("data-show");
}

const scrollToSpy = vi.fn();

beforeEach(() => {
  window.scrollTo = scrollToSpy as typeof window.scrollTo;
  scrollTo(0);
});

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

describe("BackToTop visibility", () => {
  it("is hidden at the top of the page", () => {
    render(<BackToTop />);

    expect(showing()).toBe(false);
  });

  it(`shows once the page is scrolled more than ${SHOW_AFTER}px down in a short window`, () => {
    render(<BackToTop />);

    scrollTo(SHOW_AFTER, 500);
    expect(showing()).toBe(false);

    scrollTo(SHOW_AFTER + 1, 500);
    expect(showing()).toBe(true);
  });

  it("waits for a whole window's height in a tall window", () => {
    render(<BackToTop />);

    scrollTo(900, 900);
    expect(showing()).toBe(false);

    scrollTo(901, 900);
    expect(showing()).toBe(true);
  });

  it("hides again once the page is scrolled back above that", () => {
    render(<BackToTop />);
    scrollTo(2000);

    scrollTo(300);

    expect(showing()).toBe(false);
  });

  it("checks again when the window changes size", () => {
    render(<BackToTop />);
    scrollTo(800, 500);
    expect(showing()).toBe(true);

    Object.defineProperty(window, "innerHeight", { value: 1000, configurable: true });
    act(() => {
      window.dispatchEvent(new Event("resize"));
    });

    expect(showing()).toBe(false);
  });

  it("fades rather than jumping, unless the reader asks for less motion", () => {
    render(<BackToTop />);

    expect(button().classList).toContain("transition-[opacity,translate]");
    expect(button().classList).toContain("opacity-0");
    expect(button().classList).toContain("motion-reduce:transition-none");

    scrollTo(2000);
    expect(button().classList).toContain("opacity-100");
  });
});

describe("BackToTop for the keyboard and a screen reader", () => {
  it("cannot be reached by Tab or a screen reader while hidden", () => {
    render(<BackToTop />);

    expect(button().hasAttribute("inert")).toBe(true);
    expect(button().classList).toContain("pointer-events-none");
  });

  it("is named Back to top while it shows, with the arrow left unnamed", () => {
    render(<BackToTop />);
    scrollTo(2000);

    const shown = screen.getByRole("button", { name: "Back to top" });
    expect(shown.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("keeps its name below 720px, where only the arrow shows", () => {
    render(<BackToTop />);
    scrollTo(2000);

    const label = screen.getByText("Back to top");
    expect(label.classList).toContain("max-[719px]:sr-only");
    expect(button().classList).toContain("max-[719px]:size-11");
  });
});

describe("BackToTop when pressed", () => {
  /** Renders the button under a page with a heading, as the app shell does. */
  function renderPage(headingTabIndex?: number) {
    render(
      <>
        <main>
          <h1 tabIndex={headingTabIndex}>Your tasks</h1>
          <button type="button">Further down</button>
        </main>
        <BackToTop />
      </>
    );
    scrollTo(2000);
  }

  it("scrolls smoothly to the top", async () => {
    renderPage();

    await userEvent.click(screen.getByRole("button", { name: "Back to top" }));

    expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
  });

  it("jumps to the top when the reader has asked for reduced motion", async () => {
    const noMatch = window.matchMedia;
    vi.stubGlobal("matchMedia", (query: string) => ({
      ...noMatch(query),
      matches: query === "(prefers-reduced-motion: reduce)",
    }));
    renderPage();

    await userEvent.click(screen.getByRole("button", { name: "Back to top" }));

    expect(scrollToSpy).toHaveBeenCalledWith({ top: 0, behavior: "auto" });
  });

  it("moves focus to the page's heading, kept out of the Tab order", async () => {
    renderPage();

    await userEvent.click(screen.getByRole("button", { name: "Back to top" }));

    const heading = screen.getByRole("heading", { level: 1 });
    expect(document.activeElement).toBe(heading);
    expect(heading.tabIndex).toBe(-1);
  });

  it("leaves a heading's own tabIndex alone", async () => {
    renderPage(0);

    await userEvent.click(screen.getByRole("button", { name: "Back to top" }));

    expect(screen.getByRole("heading", { level: 1 }).tabIndex).toBe(0);
  });

  it("carries the next Tab on from the top", async () => {
    renderPage();

    await userEvent.click(screen.getByRole("button", { name: "Back to top" }));
    await userEvent.tab();

    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Further down" }));
  });
});

describe("BackToTop above the page", () => {
  it("sits above the pinned bars and top bar, and below menus, sheets and dialogs", () => {
    render(<BackToTop />);

    // Pinned layers go up to 30 and the top bar is 40; Radix's overlays and
    // menus are 50.
    expect(button().classList).toContain("z-45");
    expect(button().classList).toContain("fixed");
  });
});
