import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight } from "lucide-react";

import type { LogPage } from "@/src/server/services/logs";
import type { LogFilters } from "@/src/shared/lib/schemas/logs";
import { cn } from "@/src/shared/lib/utils";
import { pageRange } from "@/src/features/logs/lib/log-format";
import { logsHref } from "@/src/features/logs/lib/log-links";
import {
  SKIP_FROM,
  pageSlots,
  skipBack,
  skipForward,
  type PageSlot,
} from "@/src/features/logs/lib/page-numbers";

import { PagerNav } from "./pager-nav";

/** What every cell in the strip shares: centred content, and a focus ring drawn inside it so the strip's rounded corners can't clip it. */
const CELL =
  "text-foreground inline-flex items-center justify-center outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset";

/** A cell that can be pressed: a link, or a disabled button at either end. */
const PRESSABLE = "hover:bg-input/50 disabled:opacity-50 disabled:hover:bg-transparent";

/** An arrow's width: 32px with a mouse, and 44px for a finger or on a phone. */
const ARROW = "w-8 pointer-coarse:w-11 max-[719px]:w-11";

/** A page number's width, and a gap's. Every slot is one width, wide enough for a three-digit page, so the row is the same length on every page and nothing in it moves. */
const NUMBER = "min-w-[38px] px-1.5 tabular-nums pointer-coarse:min-w-11 max-[719px]:min-w-10";

/** One of the strip's arrows: a link to the page it leads to, or a dimmed button at either end.
 *
 * A link can't be disabled, so where there is no page to go to a disabled
 * button stands in its place. A screen reader then still finds every arrow,
 * and hears the missing one as unavailable rather than wondering where it went.
 * The arrows show only an icon, so their names are in `aria-label` and
 * `title`.
 */
function Arrow({
  href,
  label,
  className,
  children,
}: {
  href: string | null;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const classes = cn(CELL, PRESSABLE, ARROW, className);
  if (href === null) {
    return (
      <button type="button" disabled aria-label={label} title={label} className={classes}>
        {children}
      </button>
    );
  }
  return (
    <Link href={href} scroll={false} aria-label={label} title={label} className={classes}>
      {children}
    </Link>
  );
}

/** One row of page numbers, with a gap for each run of pages it leaves out.
 *
 * The current page is the filled cell, marked as the current page and not a
 * link. Its "Page" is read but not shown, so a screen reader hears "Page 4,
 * current page" where the eye sees "4". It can take focus from script but
 * isn't a Tab stop, so the pager can hand it focus after a page change.
 * `hrefTo` writes each other page's address.
 */
function PageNumbers({
  slots,
  current,
  hrefTo,
}: {
  slots: PageSlot[];
  current: number;
  hrefTo: (page: number) => string;
}) {
  return slots.map((slot) => {
    if (typeof slot === "string") {
      return (
        <span key={slot} aria-hidden className={cn(CELL, NUMBER, "text-text-3")}>
          …
        </span>
      );
    }
    if (slot === current) {
      return (
        <span
          key={slot}
          aria-current="page"
          tabIndex={-1}
          className={cn(CELL, NUMBER, "bg-primary-strong text-primary-foreground")}
        >
          <span className="sr-only">Page </span>
          {slot}
        </span>
      );
    }
    return (
      <Link
        key={slot}
        href={hrefTo(slot)}
        scroll={false}
        aria-label={`Page ${slot}`}
        className={cn(CELL, PRESSABLE, NUMBER)}
      >
        {slot}
      </Link>
    );
  });
}

/** The pager below the list: which entries the page shows, and a strip for moving between pages.
 *
 * The strip runs skip back, Newer, the page numbers, Older and skip forward,
 * as one outlined box of cells split by hairlines. Newer leads back towards
 * the top of the log, as the list runs newest first. The skip arrows move 5
 * pages, and come in once there are too many pages for the numbers to show
 * them all.
 *
 * From 720px wide, the range sits on the left and the strip on the right,
 * with up to 7 numbers. On a phone both are centred on rows of their own, and
 * the strip has up to 5 numbers so it fits a 320px screen, or just "4 of 25"
 * once the skip arrows are in. Both rows of numbers are drawn and CSS shows
 * one, so the server needn't know the screen's width.
 *
 * Every link keeps the filters, so paging works with the back button and a
 * page can be shared like the filters can. It keeps the moment the page was
 * read up to as well, so the page it leads to is read up to the same moment:
 * entries written meanwhile wait behind the new-entries notice rather than
 * pushing the pages along, which would repeat the end of one page at the top
 * of the next. The links leave the window's scroll alone, as `PagerNav` keeps
 * the pager in place instead. Shown only once the matching entries fill more
 * than one page.
 */
export function LogPager({ page, filters }: { page: LogPage; filters: LogFilters }) {
  if (page.pageCount <= 1) return null;

  const current = page.page;
  const count = page.pageCount;
  const skips = count >= SKIP_FROM;
  const back = skipBack(current);
  const forward = skipForward(current, count);
  const hrefTo = (target: number) => logsHref({ ...filters, page: target }, page.readAt);

  return (
    <PagerNav
      page={current}
      className="text-text-3 mt-3.5 flex flex-col items-center gap-2.5 text-[13.5px] min-[720px]:flex-row min-[720px]:justify-between"
    >
      <p className="tabular-nums">{pageRange(current, page.matching)}</p>
      <div className="border-input bg-input/30 divide-input inline-flex h-8 items-stretch divide-x overflow-hidden rounded-[var(--radius)] border pointer-coarse:h-11 max-[719px]:h-11">
        {skips && (
          <Arrow
            href={current > 1 ? hrefTo(back.page) : null}
            label={back.label}
            className="text-text-2"
          >
            <ChevronsLeft aria-hidden className="size-3.5" />
          </Arrow>
        )}
        <Arrow href={current > 1 ? hrefTo(current - 1) : null} label="Newer">
          <ChevronLeft aria-hidden className="size-3.5" />
        </Arrow>
        <span className="divide-input hidden items-stretch divide-x min-[720px]:flex">
          <PageNumbers slots={pageSlots(current, count, 1)} current={current} hrefTo={hrefTo} />
        </span>
        <span className="divide-input flex items-stretch divide-x min-[720px]:hidden">
          {skips ? (
            <span
              aria-current="page"
              tabIndex={-1}
              className={cn(CELL, "min-w-[76px] px-2.5 font-medium whitespace-nowrap tabular-nums")}
            >
              <span className="sr-only">Page </span>
              {current} of {count}
            </span>
          ) : (
            <PageNumbers slots={pageSlots(current, count, 0)} current={current} hrefTo={hrefTo} />
          )}
        </span>
        <Arrow href={current < count ? hrefTo(current + 1) : null} label="Older">
          <ChevronRight aria-hidden className="size-3.5" />
        </Arrow>
        {skips && (
          <Arrow
            href={current < count ? hrefTo(forward.page) : null}
            label={forward.label}
            className="text-text-2"
          >
            <ChevronsRight aria-hidden className="size-3.5" />
          </Arrow>
        )}
      </div>
    </PagerNav>
  );
}
