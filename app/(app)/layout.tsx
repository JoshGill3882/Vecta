import type { ReactNode } from "react";

import { BackToTop } from "@/src/shared/components/shell/back-to-top";
import { TopBar } from "@/src/shared/components/shell/top-bar";
import { Toaster } from "@/src/shared/components/ui/sonner";

/** Layout for the authenticated area (Tasks, Categories, Logs).
 *
 * The `(app)` route group keeps `/login` out of this shell while leaving URLs
 * unchanged — the folder name in parentheses is not part of the path. Each page
 * still calls `requireSession()` as the real auth guard; the proxy is only a
 * perimeter. Back to top sits here so every signed-in page has it.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <TopBar />
      <main className="mx-auto w-full max-w-[1200px] flex-1 px-4 pt-[26px] pb-20 sm:px-[22px]">
        {children}
      </main>
      <BackToTop />
      {/* Toasts sit at the bottom right, where Back to top goes, so their
          offset from the bottom is a variable that moves them above the button
          while it shows (see globals.css). The fallbacks are sonner's own
          offsets, for a wide window and a narrow one. */}
      <Toaster
        offset={{ bottom: "var(--toast-offset, 24px)" }}
        mobileOffset={{ bottom: "var(--toast-offset, 16px)" }}
      />
    </>
  );
}
