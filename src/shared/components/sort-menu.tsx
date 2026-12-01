"use client";

import { ArrowUpDown, ChevronDownIcon } from "lucide-react";

import { Button } from "@/src/shared/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/src/shared/components/ui/dropdown-menu";

/** One order a list can be shown in, as a Sort menu lists it. */
export interface SortOption<T extends string> {
  /** What the page stores and sorts by. */
  id: T;
  /** What the menu and its button show. */
  label: string;
}

/** Chooses the order a list is shown in.
 *
 * The button carries the chosen order's label rather than a static word. An
 * order chosen weeks ago has to explain itself, and a control reading "Sort"
 * makes the reader open it to find out what it is already doing. Its name for a
 * screen reader starts "Sort:" for the same reason the menu has a heading: the
 * label on its own, such as "Most tasks", does not say what the control does.
 *
 * Radio rows rather than checkboxes, because exactly one order applies - and
 * choosing one closes the menu, since there is nothing further to pick.
 *
 * Drawn at the `lg` size, the search box's height, since it sits beside one.
 *
 * Below 720px, where the other toolbars fold into one square button beside the
 * search box, it shows only its icon and keeps to the search box's row. The
 * chosen order is then in its screen-reader name and the menu's tick alone.
 */
export function SortMenu<T extends string>({
  options,
  value,
  onChange,
}: {
  /** The orders, in the order the menu lists them. */
  options: readonly SortOption<T>[];
  /** The chosen order, which the menu ticks. */
  value: T;
  /** Called with the order picked. */
  onChange: (sort: T) => void;
}) {
  const active = options.find((option) => option.id === value) ?? options[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          size="lg"
          aria-label={`Sort: ${active.label}`}
          className="max-[720px]:size-9 max-[720px]:px-0 max-[720px]:pointer-coarse:size-11"
        >
          <ArrowUpDown aria-hidden />
          <span className="max-[720px]:hidden">{active.label}</span>
          <ChevronDownIcon
            aria-hidden
            className="text-text-3 transition-transform duration-150 group-aria-expanded/button:rotate-180 max-[720px]:hidden"
          />
        </Button>
      </DropdownMenuTrigger>

      {/* Sized to its longest option rather than to the button, which is only as wide as the chosen one. */}
      <DropdownMenuContent align="end" className="w-auto min-w-44">
        <DropdownMenuLabel className="text-text-faint text-[11px] tracking-[0.04em] uppercase">
          Sort by
        </DropdownMenuLabel>
        {/* Looks the pick up rather than casting it, so only an order the page offered reaches it. */}
        <DropdownMenuRadioGroup
          aria-label="Sort by"
          value={value}
          onValueChange={(next) => {
            const picked = options.find((option) => option.id === next);
            if (picked) onChange(picked.id);
          }}
        >
          {options.map((option) => (
            <DropdownMenuRadioItem key={option.id} value={option.id}>
              {option.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
