import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { PINNED_BAR } from "@/src/shared/components/pinned-bar";

// The Logs page is a Server Component. A value it imports from a "use client"
// module arrives as a reference it can only render or pass on, not the value,
// so the bar's classes would vanish there and only there. Vitest renders every
// component as a client one and cannot see that, so the module is checked here.
describe("PINNED_BAR", () => {
  it("lives in a plain module, so a Server Component receives the classes", () => {
    const source = readFileSync("src/shared/components/pinned-bar.ts", "utf8");

    expect(source).not.toMatch(/^\s*["']use client["']/m);
  });

  it("paints the page's background, so the list never shows through a bar", () => {
    expect(PINNED_BAR.split(" ")).toEqual(
      expect.arrayContaining(["bg-background", "bg-(image:--bg-grad)", "bg-fixed"])
    );
  });
});
