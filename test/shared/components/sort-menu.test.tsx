import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";

import { SortMenu, type SortOption } from "@/src/shared/components/sort-menu";

type Order = "newest" | "oldest" | "a_z";

/** The orders a page might offer, in the order its menu lists them. */
const ORDERS: readonly SortOption<Order>[] = [
  { id: "newest", label: "Newest first" },
  { id: "oldest", label: "Oldest first" },
  { id: "a_z", label: "Name A-Z" },
];

/** Holds the chosen order the way a page does, so a pick shows on the button. */
function Harness({
  initial = "newest",
  onChange = () => {},
}: {
  /** The order chosen on first render. */
  initial?: Order;
  /** Told of every pick, for a test to read. */
  onChange?: (sort: Order) => void;
}) {
  const [sort, setSort] = useState<Order>(initial);
  return (
    <SortMenu
      options={ORDERS}
      value={sort}
      onChange={(next) => {
        onChange(next);
        setSort(next);
      }}
    />
  );
}

/** Opens the menu with a click.
 *
 * @param user The user clicking.
 * @param name The chosen order's label, as the button's name ends.
 * @returns The open menu.
 */
async function openMenu(
  user: ReturnType<typeof userEvent.setup>,
  name = "Newest first"
): Promise<HTMLElement> {
  await user.click(screen.getByRole("button", { name: `Sort: ${name}` }));
  return screen.findByRole("menu");
}

describe("SortMenu", () => {
  it("shows the chosen order on its button, and names it for a screen reader as a sort", () => {
    render(<Harness initial="oldest" />);

    const button = screen.getByRole("button", { name: "Sort: Oldest first" });
    expect(button.textContent).toBe("Oldest first");
  });

  it("names the first order when it is given one it does not offer", () => {
    render(<SortMenu options={ORDERS} value={"gone" as Order} onChange={() => {}} />);

    expect(screen.getByRole("button", { name: "Sort: Newest first" })).toBeDefined();
  });

  it("is headed Sort by, and offers every order in the order given", async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const menu = await openMenu(user);
    expect(within(menu).getByText("Sort by")).toBeDefined();
    expect(within(menu).getByRole("group", { name: "Sort by" })).toBeDefined();
    expect(
      within(menu)
        .getAllByRole("menuitemradio")
        .map((item) => item.textContent)
    ).toEqual(["Newest first", "Oldest first", "Name A-Z"]);
  });

  it("ticks the chosen order and no other", async () => {
    const user = userEvent.setup();
    render(<Harness initial="a_z" />);

    const menu = await openMenu(user, "Name A-Z");
    const checked = within(menu)
      .getAllByRole("menuitemradio")
      .filter((item) => item.getAttribute("aria-checked") === "true")
      .map((item) => item.textContent);
    expect(checked).toEqual(["Name A-Z"]);
  });

  it("passes on the order picked, shows it on the button and closes", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    const menu = await openMenu(user);
    await user.click(within(menu).getByRole("menuitemradio", { name: "Name A-Z" }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith("a_z");
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(screen.getByRole("button", { name: "Sort: Name A-Z" })).toBeDefined();
  });

  it("opens, picks and closes from the keyboard alone, handing focus back to its button", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    await user.tab();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Sort: Newest first" }));

    await user.keyboard("{Enter}");
    await screen.findByRole("menu");
    await user.keyboard("{ArrowDown}{Enter}");

    expect(onChange).toHaveBeenCalledExactlyOnceWith("oldest");
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull());
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Sort: Oldest first" }));
  });
});
