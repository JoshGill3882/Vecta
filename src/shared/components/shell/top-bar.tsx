import Image from "next/image";
import { LogOut } from "lucide-react";

import { logoutAction } from "@/src/features/auth/logout-actions";
import { Button } from "@/src/shared/components/ui/button";

import { AppNav, AppNavMobile, LogsLink } from "./nav-tabs";

/** The authenticated shell's top bar: brand and title, the Tasks/Categories tabs, the Logs button and logout.
 *
 * Rendered as a Server Component — the logout is a plain <form> bound to the
 * logout server action, so it works without client-side JavaScript.
 *
 * `data-app-bar` is how a page's pinned layers find it, to pin beneath it.
 */
export function TopBar() {
  return (
    <header
      data-app-bar=""
      className="bg-background/80 sticky top-0 z-40 border-b backdrop-blur-md"
    >
      <div className="mx-auto flex h-[60px] max-w-[1200px] items-center justify-between gap-3 px-4 sm:px-[22px]">
        <div className="flex min-w-0 items-center gap-3">
          {/* alt="" — the wordmark beside it names the app, so the mark is
              decorative and would otherwise be announced twice. */}
          <Image
            src="/logo.svg"
            alt=""
            width={34}
            height={34}
            className="size-[34px] shrink-0"
            priority
          />
          <div className="mr-1.5 flex min-w-0 items-center">
            <span className="text-base font-semibold tracking-[-0.02em] whitespace-nowrap">
              Vecta
            </span>
          </div>
          <AppNav />
        </div>

        <div className="flex items-center gap-1">
          <LogsLink />
          <form action={logoutAction}>
            <Button type="submit" variant="ghost" size="sm" className="gap-2">
              <LogOut className="size-[15px]" />
              Log out
            </Button>
          </form>
        </div>
      </div>

      <AppNavMobile />
    </header>
  );
}
