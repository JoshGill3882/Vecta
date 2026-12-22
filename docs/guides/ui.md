# UI & frontend

How the frontend is put together:
the component toolkit, where components live, how to add a page, how a page's header lays out its heading and buttons, how a page's headings and toolbars stay in view, how a long page gets back to its top, and how theming works.
Task-oriented — for what is planned next see [`ROADMAP.md`](../../ROADMAP.md).

## Toolkit

- **[shadcn/ui](https://ui.shadcn.com/)** (radix base, `radix-nova` style) — we own the component source;
  it lives in `src/shared/components/ui`.
  Config is in [`components.json`](../../components.json); its aliases point at `src/`.
- **[Tailwind CSS v4](https://tailwindcss.com/)** — configured in CSS (`app/globals.css`), no `tailwind.config.js`.
- **[lucide-react](https://lucide.dev/)** for icons.
- **[`sonner`](https://ui.shadcn.com/docs/components/sonner)** for toasts (the replacement for shadcn's deprecated `toast`).
- `cn()` in `src/shared/lib/utils.ts` merges class names (`clsx` + `tailwind-merge`); every component uses it.

## Where components live

[Directory structure](../../ARCHITECTURE.md#directory-structure) in the architecture document is the
single description of the layout — for components and for everything else.

This guide deliberately does not repeat it.
Two copies of the rule is how the previous one came to cite, as its example of a component shared
across routes, a component with exactly one consumer.

## The app shell

Authenticated pages render inside the `(app)` [route group](https://nextjs.org/docs/app/api-reference/file-conventions/route-groups) so the shell wraps them but not `/login`.
The group's layout (`app/(app)/layout.tsx`) renders the top bar, the main content region, the Back to top button and the global toaster:

```text
app/(app)/
  layout.tsx            top bar + <main> + <BackToTop/> + <Toaster/>
  tasks/page.tsx        Tasks route (/tasks) — thin: requireSession(), fetch, <TasksView/>
  categories/page.tsx   Categories route (/categories)
  logs/page.tsx         Logs route (/logs), which also reads its filters from the URL
```

`/` redirects to `/tasks` (`next.config.ts`).
Each route only authenticates, fetches and hands off:
the view it renders and the actions it calls live with their feature, in `src/features/<feature>/`.

The top bar (`src/shared/components/shell/top-bar.tsx`) is a Server Component.
Its logout is a plain `<form action={logoutAction}>` — no client JS needed.
The Tasks/Categories tabs (`src/shared/components/shell/nav-tabs.tsx`) are the one client island in the shell:
they read `usePathname()` to highlight the active route, and collapse to a segmented row on narrow viewports.
The Logs button beside Log out lives in the same file and is marked as the current page the same way, so it reads the same on a phone and a desktop.

## How to add a page

1. Create the route: `app/(app)/<route>/page.tsx`.
   Keep it thin — auth-gate and render the view:

   ```tsx
   import { requireSession } from "@/src/shared/lib/session";
   import { WidgetsView } from "@/src/features/widgets/components/widgets-view";

   export default async function WidgetsPage() {
     await requireSession(); // redirects to /login if signed out
     return <WidgetsView />;
   }
   ```

2. Put the markup in a view file in the feature's folder (`src/features/widgets/components/widgets-view.tsx`).
   Keep it a Server Component; push only interactive bits into `"use client"` children beside it.
3. If it needs a nav tab, add an entry to the `TABS` array in `src/shared/components/shell/nav-tabs.tsx`.
4. Server actions for the feature go in its `actions.tsx` (`src/features/widgets/actions.tsx`) — see the [Server Actions guide](./server-actions.md).
5. Open the view with a header holding its `<h1>` and its main buttons; see [Page headers](#page-headers).
6. If it shows a list that grows long, pin its heading and toolbar; see [Pinned headings and toolbars](#pinned-headings-and-toolbars).

## Page headers

Each page opens with a header holding its `<h1>`, a line under it, and the page's main buttons: **New task** on the Task list, **New category** on the Categories page, and **Export** and **Purge** on the Logs page.
The header sits in the page's pinned bar, so it stays on screen while the list scrolls, and on a phone every row of it is a row less of the list.

- **The heading and its buttons share one row at every width.**
  A button on a row of its own below the heading would be a row the pinned bar keeps above the list for as long as the page is open.
  The header is a `flex` row with `justify-between`, and the column holding the heading and its line takes `min-w-0`, so a long line wraps rather than pushing the buttons off the edge; a `Button` is already `shrink-0`.
- **Below 520px each button shrinks to its icon**, a 44px square, through `max-[520px]:size-11 max-[520px]:gap-0 max-[520px]:px-0`.
  Its label sits in a span marked `max-[520px]:sr-only`, hidden visually rather than removed, so a screen reader still names the button, and `title` names it for a pointer.
  Anything else in the button that only makes sense beside the label, such as Export's chevron, is hidden there too.
- **The line under the heading varies with the data**, such as a count that changes as the list is narrowed, so it can take one line or two.
  From 520px up the buttons are bottom-aligned with it (`items-end`).
  Below 520px the Task list's and the Categories page's headers line their button up with the heading instead (`max-[520px]:items-start`), so the line wraps beside the button without squeezing it, and the button stays put however many lines the line takes.
  The Logs page's header keeps `items-end` at every width.
- **A header with no button gives the heading the whole row**, as the Categories page's does while its create form is open.
- **The tests check the classes, not the layout.**
  jsdom applies no media queries, so the view tests check that the header does not stack and that each button keeps its name and tooltip, and the narrow layout itself is checked in a browser.

## Pinned headings and toolbars

The Task list, the Logs page and the Categories page keep their heading, main buttons, search and filters in view while the list scrolls beneath them, and the headings inside the list (the Task list's status sections, the Logs page's days) pin beneath those.
All of it is built from two components in `src/shared/components/pinned-stack.tsx`, and the bars share their classes from `src/shared/components/pinned-bar.ts`.

- **`PinnedStack` is the page's outer element**, in place of its `<section>`.
  It measures the top bar, which it finds by `data-app-bar` on `top-bar.tsx`, and collects the heights of the layers inside it.
- **`PinnedLayer` is each part that pins, given a level.**
  Level 0 pins directly below the top bar, and each level after that pins beneath the tallest layer of every level above it.
  The Task list has its bar at 0 and its status headings at 1; the Logs page has its heading at 0, its search, filters and new-entries notice at 1, and its day headings at 2; the Categories page has only its bar.
  A layer is a `div`, or an `h2` with `as="h2"` for a heading in the list.
- **Pinning is the browser's own `position: sticky`.**
  The layer sets its `top` from its level, so scrolling does no work in the app.
  A layer pins until the end of its parent scrolls past, so a heading placed inside its section's element hands over to the next section's heading by itself.
  A layer outside its section would stay pinned to the end of the page.
- **Heights are measured as they change**, with one `ResizeObserver` per layer, so a bar that grows (a row of filter chips appearing, the toolbar wrapping, the new-entries notice showing) moves every layer beneath it, with no gap and nothing covered.
  The top bar is measured the same way rather than assumed, as it is a row taller on a phone.
- **A pinned layer carries `data-pinned`**, set by one `IntersectionObserver` per layer that watches a line a pixel below where it pins, so the browser reports only when the layer crosses it.
  A rule in `app/globals.css` draws the bottom edge from that attribute, and takes it away from any layer with a pinned layer after it or inside a later sibling, so a stack of pinned layers shows a single edge at its foot.
  Nothing pinned at the top of the page shows an edge.
- **A page bar takes `PINNED_BAR`** (`pinned-bar.ts`), which stretches it across `<main>`'s side padding and paints it with the page's own background, so the list never shows at its edges.
  It is kept out of `pinned-stack.tsx` because that is a client module, and a Server Component such as `LogsView` importing a value from one receives a reference it can only render or pass on, not the value itself.
  A test cannot see that, since Vitest renders every component as a client one, so `pinned-bar.test.ts` checks the module stays a plain one.
  The negative margins match `<main>`'s padding in `app/(app)/layout.tsx`, and change with it.
  The level-0 bars also reach 14px up into the page's top padding (`-mt-3.5 pt-3.5`), so a pinned heading has room above it, and take `flow-root`, which keeps their last row's bottom margin inside them so the list cannot show through a gap beneath.
- **The keyboard never leaves a control behind a layer.**
  The stack publishes `--pinned-h`, the top bar's height and every level's together, and a rule in `app/globals.css` gives each focusable element outside the layers that much `scroll-margin-top`, so tabbing to it, or focus moved there by the page, scrolls it into view below them.
  Controls inside a layer are left out, as a pinned layer is always in view.
- **No ancestor of a layer may hide its overflow.**
  `overflow: hidden` makes an element a scrolling box of its own, and a sticky element inside it pins to that box, which never scrolls, rather than to the window.
  To round a card's corners around pinned headings, use `overflow-clip`, as the log list's card does (`log-list.tsx`).
- **Menus, sheets and dialogs are unaffected.**
  They open in Radix portals at the end of `<body>`, above every layer, so a menu opened from a pinned bar is positioned and drawn as anywhere else.
- **A component that renders a `PinnedLayer` must be inside a `PinnedStack`**, and throws otherwise, so a test that renders one on its own wraps it in a stack (`task-section.test.tsx`, `log-list.test.tsx`).
  jsdom has neither observer and lays nothing out, so `test/support/observers.ts` stands in for both, reporting the heights and positions a test gives an element with `resize` and `place`.

## Back to top

Every signed-in page has a Back to top button at the bottom right, rendered once in `app/(app)/layout.tsx` from `src/shared/components/shell/back-to-top.tsx`, so a new page gets it with no wiring.

- **It shows once the page is scrolled past the larger of 600px and the window's height** (`SHOW_AFTER`), so a short page never shows it and a tall window waits for a whole screen.
  Whether it shows is read through `useSyncExternalStore` from one passive scroll listener and a resize listener.
  The window is read on every scroll, but React re-renders only when the answer changes, since the store's value is a boolean.
  A sentinel element watched by an `IntersectionObserver` would avoid the listener, but placed that far down it would lengthen a page shorter than it.
- **Hidden, it is `inert`**, which takes it out of the Tab order and the accessibility tree in one attribute, and it fades and slides out rather than disappearing, with no motion when the reader asks for less.
- **Pressing it scrolls to the top and moves focus to the page's `<h1>`**, so the next Tab carries on from the top rather than from where the reader had reached.
  The scroll is smooth, or a jump under `prefers-reduced-motion`.
  The heading gets `tabIndex = -1` if it has no `tabindex` of its own, so a script can focus it without adding it to the Tab order, and is focused with `preventScroll`, which would otherwise cut the smooth scroll short.
  A rule in `app/globals.css` drops the focus ring from a script-focused `main h1`, since a heading is not a control.
  A page therefore needs its title in an `<h1>` inside `<main>` for focus to have somewhere to go; without one, focus stays on the button.
- **Below 720px it is a 44px circle showing only the arrow**, with its label `sr-only`, so a screen reader still names it.
  It sits 16px from the bottom there and 22px from 720px up, which `<main>`'s `pb-20` already clears, so it never covers the page's last content.
- **Toasts move above it while it shows.**
  The `Toaster` takes its bottom offset from `--toast-offset`, falling back to sonner's own 24px and 16px, and a `:root:has([data-back-to-top][data-show])` rule in `app/globals.css` sets that to the button's gap, its tallest height and 12px of room.
  Sonner passes a string offset straight into its CSS, so the two need no JavaScript between them.
- **It is `z-45`**: above the pinned layers (up to 30) and the top bar (40), and below Radix's menus, sheets and dialogs (50).

## Theming

The app is **dark-only**.
`app/layout.tsx` forces `class="dark"` on `<html>`, and the palette lives in the `.dark` block of `app/globals.css`.
It maps the design's colours onto shadcn's semantic tokens (`--background`, `--primary`, `--border`, `--ring`, …) plus a few extras (`--surface-2`, `--text-3`, `--brand-orange`, the status colours) exposed as Tailwind utilities via the `@theme inline` block.

- **To recolour something**, edit the value in the `.dark` block — every component that uses the corresponding token updates.
- Prefer semantic utilities (`bg-primary`, `text-muted-foreground`, `border-border`) over raw colours so components stay theme-consistent.
- The `:root` block holds shadcn's light-mode baseline;
  it's dormant (nothing toggles it) but kept so a light theme could be added later without re-deriving the token set.

## Touch and mouse

What changes between a phone and a desktop is usually the **pointer**, not the width of the screen, so that is what the app keys off.
A narrow desktop window still has a mouse and a keyboard; a laptop with a touch screen has room to spare and a finger.

- **When only the styling differs, use the `pointer-coarse:` variant.**
  Every `Button` size above `xs` grows to a 44px target this way (`button.tsx`), and the task form hides its keyboard-shortcut hints with `pointer-coarse:hidden`, since a phone has no esc and no ⌘.
- **When the markup differs, use `usePointerCoarse`** from `src/shared/hooks/use-pointer-coarse.ts`.
  The task form's due date is the example: a typed field, a calendar and a 24-hour time field for a mouse and keyboard, and the device's own date and time pickers for touch (`due-date-field.tsx`).
  Both versions write the same stored value, so nothing outside the field knows which one was used.
- **The hook answers "mouse" on the server**, which has no pointer to ask about.
  That never shows inside a dialog, whose content only mounts in the browser once it opens.
  On markup the server renders, a touch screen would see the mouse version until hydration swaps it, so prefer the variant there.
- **Buttons get the pointer cursor from one base rule** in `app/globals.css`, covering every enabled `button` and `[role="button"]`, shadcn's and hand-rolled alike.
  Tailwind's Preflight would otherwise leave them on the default arrow.
  Something clickable that is not a button still needs `cursor-pointer` of its own, as the task card's `<article>` has (`task-card.tsx`).

## Toasts

`<Toaster/>` is mounted once in the `(app)` layout, with a bottom offset that rises above the Back to top button while it shows; see [Back to top](#back-to-top).
Fire a toast from any client component:

```tsx
import { toast } from "sonner";

toast.success("Task created");
toast.error("Something went wrong");
```

## Forms

Two submission patterns are in use, and each fits a different kind of form.
Which one to reach for depends on where the form's errors come from.

- **[react-hook-form](https://react-hook-form.com/)** for a form with several fields, rules the client can check on its own, and controls that are not native inputs.
  The task form (`task-form.tsx`) is the reference.
  Its resolver runs the Zod schema from the [validation guide](./validation.md) that the Server Action also runs, so most mistakes are reported inline before anything is sent — one schema, both sides.
  `Controller` connects the status picker, the category select and the due-date field, none of which is an `<input>`.
  The action is called as a promise with a plain object, which is what lets a value be `null`:
  `FormData` carries only strings, so it has no way to send the `categoryId: null` that clears a task's category.
- **React's [`useActionState`](https://react.dev/reference/react/useActionState)** for a small form whose main error only the server can find.
  The category editor (`category-editor.tsx`) is the reference: a duplicate name comes back from the database as a conflict, and the hook hands the editor that result as state with no extra wiring.
  The action takes `FormData`, in the `(previousState, formData)` shape the hook calls it with (see [Signatures & `useActionState`](./server-actions.md#signatures--useactionstate)).

**A react-hook-form form still shows the server's errors**, because the client cannot check everything: a rule that depends on other rows, or a client schema that has drifted from the server's, gets past the resolver.
The form hands the saver an `onFailure` for `useServerAction` ([Server Actions](./server-actions.md#the-return-contract)), and in it:

- `splitFieldErrors` (`src/shared/lib/field-errors.ts`) sorts the failure's `fieldErrors` into those naming one of the form's fields and the rest.
- Each placed error goes on its field with `setError`, focusing the first, so it shows in the same message element as a client-side error.
  Once the form has been submitted, editing a field re-validates it, which clears the server's message along with any client one.
- Whatever is left is returned and shown as a toast: an error naming no field, or one keyed to a field the form does not have, with the key attached.
  A form that has fallen out of step with the server therefore still says what went wrong instead of silently doing nothing.

The category editor reads its result as state instead, showing `fieldErrors.name` under the name field and falling back to the failure's own message.

Neither one is a step towards the other.
Moving the task form to `useActionState` would lose its inline checks and its `null`s;
moving the category editor to react-hook-form would gain nothing, since its main error would still come from the server.

`useActionState` is not chosen for progressive enhancement.
A form can only be submitted without JavaScript if it is in the server-rendered page, and the category editor renders only after a button press.

shadcn's `form` wrapper for react-hook-form is installed (`src/shared/components/ui/form.tsx`), though the task form uses react-hook-form directly with its own label and message markup.

## Confirmations & destructive actions

Every destructive action gets a confirmation step.
Use the shadcn **`AlertDialog`** primitive, not `Dialog`:
it's the modal-confirm variant, and it can't be dismissed by clicking the overlay.
Name the thing being destroyed in the description so the prompt is unambiguous.
The Logs page's Purge confirmation is the one exception: it closes on a click outside as well as on Cancel and Escape, which `AlertDialog` never allows, so it is a `Dialog` given `role="alertdialog"`; see [Purge](#purge).
The task delete flow (`src/features/tasks/components/list/delete-task-dialog.tsx`) is the reference;
the categories delete reuses the same shape.

Three things are easy to get wrong:

- **Trigger and dialog are separate Radix layers.** When the confirm is opened from a `DropdownMenu` item, keep the `AlertDialog` a **sibling** of the menu, not nested inside a menu item — both trap focus, so the menu must close before the dialog opens or they fight over it.
  Drive the dialog from state the menu sets (`onSelect={() => setConfirmOpen(true)}`).
  A confirm opened from inside a `Dialog` is the opposite case: the dialog stays open behind it, so render the `AlertDialog` inside the dialog's content and let it stack.
  Radix pauses the outer focus trap while the inner one is open (`task-view.tsx`).
- **Let the confirm callback own the close.** Give the dialog an `onConfirm: () => Promise<boolean>` that resolves `true` only when the action succeeded — the same contract the [form dialog](#forms) uses for save.
  A failure then keeps the dialog open over the item the user was trying to remove rather than dismissing as though it worked;
  the caller surfaces the error as a [toast](#toasts).
- **Stop `AlertDialogAction` auto-closing when the work is async.** It closes on click by default, which tears the dialog down before an `await` resolves.
  `preventDefault()` in its `onClick` and close via the `onConfirm` result instead;
  disable both buttons while the action is in flight.

## Dialog focus

Every dialog here is **controlled** — opened from an `open` prop, with no `DialogTrigger`.
Radix's modal close behaviour restores focus to that trigger;
with no trigger the restore is a no-op and focus falls to `<body>`, stranding a keyboard or screen-reader user at the top of the page.
The shared `DialogContent`, `AlertDialogContent` and `SheetContent` wrappers close this gap with `useRestoreFocus` (`src/shared/components/ui/use-restore-focus.ts`):
it records the element that had focus when the dialog opened and returns focus to it on close, however the dialog is dismissed (Esc, the close button, Cancel, the overlay).
This is automatic — a new dialog inherits it with no per-dialog wiring.
To opt a dialog out (custom close focus), pass your own `onCloseAutoFocus` and call `preventDefault()`.

The one case the shared restore can't cover is **a close that removes its own opener** — a successful delete unmounts the card or row whose control opened the confirm dialog.
Returning focus to a node that is about to vanish just lands on `<body>` a moment later, and because `router.refresh()` is async the opener is often still mounted at close time, so the restore can't detect it.
Handle this in the view that _survives_ the delete, not in the dialog:

- Record the intent in a **ref** (not state — a render here would race the refresh), then move focus in an effect keyed on the refreshed data, so it runs after the list re-renders without the deleted item.
- Aim focus at a **stable landmark**:
  the task's status-section header (`taskSectionHeaderId(status)` in `task-section.tsx`) for a task delete, the page heading for a category delete.
  A non-interactive landmark like the heading needs `tabIndex={-1}` to be focusable.
- **Have a fallback for a landmark that may not exist.**
  A landmark can vanish in the same delete that needs it: the status section holding the last match is dropped while the list is narrowed, and the empty state that would otherwise stand in is not rendered while other sections still show results.
  `tasks-view.tsx` resolves the first of three ids actually in the DOM — section header, then empty-state heading, then the search field — rather than assuming the first one is there.

The restore skips an opener that has already left the DOM, which covers the other ordering — a refresh that lands before the close animation ends.
What it cannot cover is an opener inside a layer that is closing too.
A confirm opened from the task view's Delete button closes alongside the task dialog, so when the refresh lands first that button is still mounted, fading out with its dialog.
The restore focuses it, and focus falls to `<body>` a moment later, undoing the view's move.
A confirm that can be opened from inside another dialog therefore opts out of the restore after a successful delete, as `delete-task-dialog.tsx` does, and leaves focus to the view.

`tasks-view.tsx` and `categories-view.tsx` are the reference implementations.

## Narrowing the task list

The task list is narrowed **in the browser, never on the server**, and what narrows it is **recorded in the page's address**.
`app/(app)/tasks/page.tsx` already fetches every task and hands the array to `TasksView` as props, so filtering it costs no round trip and no service function.
The trigger for revisiting that is the payload of fetching every task becoming a problem — not filtering feeling slow.
The address only records the narrowing, so a reload, Back and a saved or shared link bring the same narrowed list back; see [The task list's address](#the-task-lists-address).

**The matching logic lives in `src/features/tasks/lib/task-search.ts`, not in the view.**
It is a pure module over `TaskDTO[]` — no state, no DOM, no clock: the due-date filter is handed the moment to measure from rather than reading it.
That is deliberate: a pure module is tested by calling it, with nothing to render or mock.
Logic left inside a component can only be reached through a [component test](./testing.md#component-tests-react-in-jsdom) that renders it, which is slower to write and further from the case under test.
Anything with an edge case worth pinning down belongs in that module; the component keeps the wiring only.

Several things here are easy to get wrong.

- **A narrowing control reads the stored collapsed state and never writes it.**
  A match hidden inside a collapsed section reads as no match, so sections are forced open while the list is narrowed.
  Writing that through the stored preference would destroy something the user set for an unrelated reason.
  `useSectionCollapse` holds the transient override instead, and discards it when the narrowing ends, so clearing a query restores what the user left.
- **Collapse handlers take the new value; they do not flip the old one.**
  `useCollapsedSections` exposes `setCollapsed(status, collapsed)` and `TaskSection` passes Radix’s reported state through.
  A handler that flips assumes the rendered and stored values always agree, which stops being true the moment a section is forced open.
- **The narrowed count is announced, not just displayed.**
  The header subtitle carries `role="status"` — an [ARIA live region](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/ARIA_Live_Regions) — so a screen-reader user hears the list narrow instead of the number changing silently.
  Keep that element mounted with only its text changing: a live region added to the page at the same moment as its content is often missed entirely.
  `status` is polite, so fast typing coalesces into one announcement rather than one per keystroke.
- **Match highlighting uses `indexOf`, not a `RegExp`.**
  The query is user input, so a pattern built from it would need every metacharacter escaped before it could be trusted — a search for `.*` must highlight those two characters rather than the whole title, and an unclosed `[` must not throw.
  `findMatches` (`src/shared/lib/text-search.ts`) returns index pairs into the original string, which also keeps the title's own casing in the output, and `Highlight` (`src/shared/components/highlight.tsx`) marks them.
- **Every page's search box is the shared `SearchField`** (`src/shared/components/search-field.tsx`), so the task list's, the Logs page's and the Categories page's cannot drift apart.
  The page holds what is typed and passes what differs: the label and hint, a `maxLength`, a clear of its own (the Logs page's sends the cleared search at once), and `slashShortcut` for the `/` key.
  Its clear button and Escape both empty the box and leave focus in it, since the clear button disappears once pressed and focus would otherwise fall to `<body>`.
  Escape in an empty box steps out of it instead, and only an Escape that clears is kept from the rest of the page, so once the box is empty the key still closes whatever else it would close.
  A button in the box's row uses `Button`'s `lg` size, or `icon-lg` for a square, the two drawn at the box's height with a mouse and on a touch screen, so the row reads as one line of controls.
  `expectSearchRowAligned` in `test/support/search-row.ts` checks each page's row, so a control added at the default size fails a test.
- **A global key shortcut must not fire mid-typing.**
  `/` focuses the search field on the pages that ask for it, so the handler ignores the key when the event's target is already a field (`input`, `textarea`, `select`, `[contenteditable]`), when a modifier is held, and when `isComposing` is set — an IME composing a character emits keystrokes that are input, not commands.
- **Every narrowing control answers to one predicate.**
  `isNarrowing` in `src/features/tasks/lib/task-search.ts` is what the rules key off - sections forced open, empty sections dropped, the subtitle switching to "n of m".
  None of those rules is about search, so none of them should test a query directly.
  A control that narrows the list adds a criterion to `TaskNarrowing` and the rules follow; a control that tests its own state is a control the other rules do not know about.
  Uncategorised is `null` in the selected set rather than a sentinel string, because `TaskDTO.categoryId` is already `string | null` and a set holding `null` matches an uncategorised task directly.
- **Options within one filter widen the list; separate filters narrow it.**
  Ticking Overdue and No due date shows tasks in either, while a query, a due-date option and a category must all match at once.
  Reading two ticks in one menu as "both" would make most pairs of options match nothing.
- **Every due-date decision in a render is measured from one `now`.**
  `tasks-view.tsx` takes the time once and passes the same value to `narrowTasks` and to every card.
  Two clocks read a moment apart can straddle midnight or a due time, leaving a card marked overdue that the Overdue filter leaves out.
- **The due-date options overlap and leave gaps, on purpose.**
  `inDueBucket` in `src/features/tasks/lib/due-date.ts` is the single definition.
  A task due earlier today is both overdue and due today.
  Next 7 days runs from today to seven days ahead, so the task form's "+1 week" date falls inside it, and leaves out anything overdue.
  A task due next month is in none of them.
  A closed task is only ever in No due date, since the other options ask what still needs doing.
- **A coloured option gives its colour up while its row is highlighted.**
  Overdue's red and Due today's orange both hold 4.5:1 against the menu and the sheet, but the red falls short against the highlighted row, so the row's own text colour takes over there (`toneOnRow` in the task list's `filter-sheet.tsx`; Radix's highlight does the same in the menu).
  The thresholds are pinned in `due-pill-contrast.test.ts`, so a palette change that breaks them fails a test rather than a reader.
- **What narrows the list is named in a row of chips** (`active-filters.tsx`), each removable on its own, with Clear all at the end.
  Chips follow the menus' order rather than the order they were picked, so a chip does not move as others come and go.
  Removing one unmounts the button that was pressed, so focus moves first to the next chip, then the previous one, then the search field.
  From 720px up the chips wrap; below it they stay on one line that scrolls sideways, with Clear all outside the scroll, so the row always costs one line above the list.
  The scrolling list carries padding cancelled by a negative margin, because a scroll container clips the focus rings of what it holds.
- **The no-results state names and clears whatever is actually narrowing.**
  A message blaming a search when a filter emptied the list is wrong, and a button that clears one control leaves a list that still looks broken.
  Both are derived from which controls are active, so adding a control means extending that description rather than leaving it describing the one case it was written for.
- **The transient collapse resets during render, not in an effect.**
  `react-hooks/set-state-in-effect` is an error here, so the reset compares the previous narrowing state to the current one in the component body and clears the map on the transition.
  React applies that before the sections render, so they never see a map left from the last time the list was narrowed.
  It looks like something that belongs in an effect; moving it there fails lint.
- **An empty section means different things while browsing and while narrowing.**
  With nothing narrowing the list, a status holding no tasks keeps its header — `In Progress 0` describes the state of your work — but renders no chevron and no body, because a section with no tasks has nothing to collapse (`task-section.tsx`).
  While narrowing, that same section is dropped entirely: zero matches in a status says something about the query, not about what the status contains.
  Neither form touches the stored collapsed state, so a section that empties and refills returns to where the user left it.

Do **not** debounce the narrowing.
Filtering an array already in memory is sub-millisecond; a debounce would only add latency the user can feel.
Only the search's write to the address waits, for the reason given below.

### The task list's address

The search, the due-date options and the selected categories live in the address, such as `/tasks?q=invoice&due=overdue&due=today&category=none`, in the same shape as the Logs page's filters.

- **The address is the only copy of the filters.**
  `useTaskNarrowing` (`src/features/tasks/hooks/use-task-narrowing.ts`) reads the due-date options and categories through `useSearchParams` and `taskFiltersFromParams`, and holds no state of its own for them.
  The server renders the page from the same address, so a narrowed link is narrowed from the first paint.
- **It is written with the history API, not by navigating.**
  Next follows `history.pushState` and `replaceState` through `useSearchParams` without asking the server for anything, so narrowing still makes no request, and the scroll stays where it is.
  `router.push` would render the page again on the server and fetch every task to do it.
- **A filter ticked or cleared adds a history entry**, so Back undoes it, and Clear all adds one entry for everything it clears.
- **The search reaches the address once typing pauses**, 300ms after the last keystroke (`SEARCH_WRITE_WAIT`), and replaces the current entry rather than adding one, so Back steps past a search rather than through it a word at a time.
  The list itself narrows on every keystroke; only the address waits, because browsers limit how often a page may change its address, and Safari throws once a page passes about 100 changes in 30 seconds.
  The search box's text is therefore held in the hook as well, and a filter changed while the search is waiting writes both.
- **The box follows the address when something else changes the search**, such as Back, by comparing the search it last saw in the component body, as the Logs page's search box does.
  The search's own write arrives matching what is typed, so it never resets the box, and focus is never moved.
- **Addresses come from `tasksHref`** (`src/features/tasks/lib/task-links.ts`).
  It repeats a parameter for each value, writes the search first, then the due-date options and the categories in the menus' order with Uncategorised last as `none`, and leaves out a filter that is off.
  The same narrowing therefore always makes the same address, and an un-narrowed list is plain `/tasks`.
  Nothing is written when the address already says the same, so an equivalent address someone typed by hand is left as it is.
- **Other pages link into the task list through the same module**, so a link they write is the address the filters themselves would write.
  The Categories page's task counts use `categoryTasksHref`, which narrows to one category and nothing else; see [Searching and sorting the Categories page](#searching-and-sorting-the-categories-page).
- **An address is read, never trusted.**
  `taskFiltersFromParams` drops what it does not recognise rather than failing: an unknown due-date option, any other parameter, and a search that is blank or given twice.
  A category id is kept and then pruned against the categories that exist, as a category deleted while selected is, so a stale link never narrows the list to nothing.
- **Plain `/tasks` always shows the whole list.**
  Nothing remembers a narrowing beyond the address, so the tab in the top bar and a fresh visit start un-narrowed; why there is no saved default is in [`ROADMAP.md`](../../ROADMAP.md#not-planned).
- **The sort order and the collapsed sections are not part of it.**
  They are remembered preferences, in cookies; see [Remembering a preference](#remembering-a-preference).
- **The tests stand in for Next's router** with `test/support/address.ts`, which follows jsdom's address and history, so a test reads back what the view wrote and can go Back.

## The Closed section's Show more

The task list's Closed section draws its cards 20 at a time (`CLOSED_PAGE_SIZE` in `src/features/tasks/lib/show-more.ts`), with a count line and a Show more button below them.
It holds every task ever finished, so once opened it would otherwise be the longest list in the app, beneath the ones being worked from.
Open and In Progress always draw every card: `TaskSection` pages only when it is given a `pageSize`, and `tasks-view.tsx` gives one to Closed alone.

- **Only drawing is limited, never fetching or matching.**
  The page still receives every task, and narrowing runs over all of them as described in [Narrowing the task list](#narrowing-the-task-list), so a search finds a closed task that is not drawn yet.
  The paging then applies to the matches, and the section heading's count stays the total.
- **What to draw is worked out by `showMoreState`**, a pure function in the same module, so its edge cases are tested by calling it.
  A list of one set or fewer is drawn whole, with no line or button.
  A longer one draws what the reader has asked for, but never more than it holds, since narrowing can shrink the list below a count asked for earlier.
- **The count goes back to one set whenever narrowing starts or ends**, and is held only in memory, so a reload starts from one set too.
  `PagedTaskCards` (`list/paged-task-cards.tsx`) resets it during render by comparing the narrowing state it last saw, as the transient collapse does, so the cards never draw once with the old count.
- **The count line, such as "Showing 40 of 85", is a `role="status"` region**, rendered for as long as the section is paged and changing only its text, so a screen reader hears each new set however it was added.
  It stays once every card is drawn, reading "Showing 85 of 85", so the end of the list says why the button has gone.
- **The button names what a press adds**, "Show 20 more" or the exact number for the last set, and is removed rather than disabled once nothing is left, since a disabled button would still be announced with nothing to do.
  It is an outline `Button` at the `lg` size, centred at its own width.
- **A press moves focus to the first card it revealed.**
  The new cards appear above the button, so a keyboard user left on it would have to tab back up to reach them.
  The press records that card's task in a ref, and an effect focuses its title button by `taskCardTitleId` (`task-card.tsx`) once it has rendered.
- **Scrolling on at the end of the page adds the next set by itself**, leaving focus where it is.
  `useScrollPastEnd` (`src/features/tasks/hooks/use-scroll-past-end.ts`) counts a wheel scroll down or a swipe up started while the page is already at its end with the button wholly on screen.
  Reaching the end therefore shows the count line and the button, and only a further scroll adds the set.
  Loading as the button came into view instead would push both away the moment they appeared, so neither would be seen until the last set.
- **Momentum from the scroll that reached the end does not count.**
  A trackpad flick goes on sending wheel input after the page stops, so wheel input counts only after a pause of `WHEEL_PAUSE_MS` (300ms), and a swipe only if it began at the end and travels `SWIPE_DISTANCE_PX` (10px) up the screen, adding one set however far it goes.
- **Keyboard scrolling never loads more, Tab included.**
  Only wheel and touch input count, so a keyboard user presses the button.
  Tabbing through the last cards scrolls the button into view while focus is still on a card, so anything that loaded on the button coming into view would load on Tab too, putting the new cards above the reader without warning.
- **The listeners are passive and on the window**, attached only while the button is on the page, and each event is one check of the time or the scroll position.
  They stay attached across sets, so the pause is measured across a load too: the hook reads the latest count through `useEffectEvent` rather than re-subscribing when it changes.

## Searching and sorting the Categories page

The Categories page is searched and sorted **in the browser**, like the task list and for the same reason: `app/(app)/categories/page.tsx` already hands `CategoriesView` every category and its task count, so neither costs a request, and the search needs no debounce.
Unlike the task list's, nothing of the search reaches the URL or the server, and leaving the page forgets it; the order is remembered.

- **The matching lives in `src/features/categories/lib/category-search.ts`**, as the task list's lives in `task-search.ts`, so its cases are tested by calling `narrowCategories` rather than by rendering the page.
- **The category being edited stays in the list until its editor closes**, whatever its name now says.
  `narrowCategories` is handed the editing id and keeps that category, so a rename that no longer matches cannot pull the form out from under the reader.
  The count under the heading includes it, so the number always agrees with the rows on screen.
- **Creating a category empties the search**, so the new one is in view whatever its name.
  The editor calls the view's `onDone` from an effect, so the handler that clears the search is a `useCallback`, as `closeEditors` is: a new function on each render would re-run that effect.
- **The count is announced** as the task list's is: the line under the heading is always mounted with `role="status"`, and only its text changes.
- **A search that matches nothing says so inside the list's card**, naming the search, with a Clear search button that sends focus back to the box, since the button disappears once pressed.
- **The chip marks the match** through its `needle` prop, with the same `Highlight` the task cards and log rows use, so the name keeps the chip's colour and still reads as one string.
- **The Sort menu sits beside the search**: the shared `SortMenu` (see [Remembering a preference](#remembering-a-preference)), given the four orders in `CATEGORY_SORTS` from `src/features/categories/lib/category-sort.ts`.
  Like the search box, it appears once there is a category.
- **The order applies to whatever the search leaves.**
  `sortCategories` is handed what `narrowCategories` returns, so typing changes which categories are listed and never their order.
- **Names compare through one `Intl.Collator`**, with an explicit locale and `sensitivity: "base"`, so case and accents are ignored and the server and the browser agree.
  It is built once at module scope rather than passing options to `localeCompare`, which would build a collator for every comparison.
  Names are unique only exactly, so "Work" and "work" can both exist; the collator calls them equal, and they fall back to comparing code units, so their order never depends on the order the database returned them in.
- **The task-count orders count every task, open or closed**, as the count on each row does, and settle a tie by name, A-Z, whichever way the counts run.
- **The order is remembered** in the `vecta_category_sort` cookie, through `createPersistedValue` as the task list's is.
  The route reads it with `readPreferenceCookie` and passes it down as `initialSort`, so the server renders the list in that order and the first paint is already right.
- **A category just created or renamed takes its place once its editor closes.**
  The editor asks for the fresh list and closes in the same effect, so the list it re-sorts never has a form open in it.
- **Below 720px the Sort button shows only its icon**, a square the height of the search box, so the two keep to one row as the other pages' phone toolbars do, with no sheet for a single control.
  The order's name is hidden with CSS there, and the button's `aria-label` still names it.
- **Each row's task count links to the task list narrowed to that category** (`category-row.tsx`), through `categoryTasksHref` in the task list's `task-links.ts`; see [The task list's address](#the-task-lists-address).
  The list it opens includes closed tasks, as the count does, since any filter opens the Closed section.
  A count of none is plain text, as the list it would open is empty.
  The link is named with the category, such as "12 tasks in Work", because a page of "12 tasks" links would not say which is which; its visible text stays the count, inside that name, so a speech user can still say what they see.
  It keeps the count's look, adding an underline on hover and a focus ring, and grows to a 44px target on a touch screen, which the row's own 44px buttons already leave room for.

## The Logs page

The Logs page (`src/features/logs/`) is narrowed **on the server, with its filters in the URL**: the task list keeps its filters in the URL too, but narrows in the browser, for the opposite reason.
The log grows with everything the app does, so the page reads one page of 50 entries through `listLogPage` rather than fetching the table.
A filter therefore has to reach the server, and the URL is how it gets there.
The header holds the Export menu, which downloads what the filters match, and Purge, which deletes entries behind a confirmation; see [The Export menu](#the-export-menu) and [Purge](#purge).
Between the header and the filters sits the Retention card, which chooses how long entries are kept; see [The Retention card](#the-retention-card).
Between the filters and the list, a notice says when entries matching the filters have been written since the page loaded; see [The new-entries notice](#the-new-entries-notice).

- **The URL is the only copy of the filters.**
  `app/(app)/logs/page.tsx` reads them with `logFiltersSchema`, and `LogFilterBar` changes them by navigating to a new address with `router.push(href, { scroll: false })`, or `router.replace` for the search.
  A refresh, the back button and a shared link all keep them.
  The one client state is the search box's text, held only until it is sent.
- **Addresses come from `logsHref`** (`src/features/logs/lib/log-links.ts`).
  It writes the search first, then the levels and sources in the menus' order, then the range, and leaves out a filter that is off and the first page, so the same filters always make the same address and an unfiltered log is plain `/logs`.
  A filter change goes back to the first page, since a later page of the new filters may not exist.
  The moment a page is read up to, `at`, is written only when it is passed on its own, which only the pager does, so a filter change, which spreads the page's filters into a new address, starts a fresh view.
- **A tick shows before the server answers.**
  The menus render an optimistic copy of the filters (`useOptimistic`), set inside the same `startTransition` as the navigation, so React drops it once the new page arrives.
  A second pick made in the meantime builds on the first.
- **Each choice's count ignores the filters**, so a menu shows what ticking a choice would add rather than what is left.
- **One test says whether a filter is on.**
  `isFiltered` in `src/shared/lib/schemas/logs.ts` is what the count line, Clear filters, Export, Purge and the purge's schema all ask, so they agree, and a new filter is added there once.
- **The search is sent once typing pauses**, 300ms after the last keystroke, unlike the task list's, because each change here is a request to the server rather than a filter over memory.
  It replaces the address rather than adding to the history, so the back button steps past a search instead of back through it a word at a time; the menus still push.
  What is typed is held in `LogFilterBar`, not in the shared `SearchField`, so a menu picked while a search is waiting sends both and cancels the wait.
  The box follows the address when something else changes the search, such as the back button or the empty state's Clear filters, by comparing the search it last saw in the component body, as the task list's collapse reset does.
  It holds off while a search of its own is waiting or loading, which would lose what was typed since, and ignores a difference of spaces at the ends, which the address trims.
  The clear button and Escape both clear the box and leave focus in it.
- **The range menu names its choice on its button**, such as "Last 7 days", rather than counting it, and its `aria-label` adds "Time range" for a screen reader, since the range alone would not say what the button is for.
  Only one range can be on, so its choices are radio items and the menu closes once one is picked.
- **Below 720px the filters fold into a sheet**, at the same width as the task list's toolbar, so the search box and one Filters button keep to one row.
  From 720px up the menus sit beside the search box instead, wrapping below it if they run out of room.
  Both forms are always rendered, with CSS showing one, so a change of width needs no JavaScript.
  The sheet (`log-filter-sheet.tsx`) holds Level, Source and Time range, in the menus' order, with the same choices and counts, and a pick there goes through the same `apply` as a menu's, so it keeps the search and sends one still waiting.
  Its badge counts each level and source picked and one for a range, leaving out the search beside it, and its Clear filters leaves the search too.
  It is built from the parts it shares with the task list's sheet in `src/shared/components/filter-sheet.tsx`: `FilterSheetFrame` for the button, the handle, the title bar and the foot, and `SheetSection` and `OptionRow` for what goes inside.
- **A row marks the search in its message** with the shared `Highlight` and `findMatches`, as the task list does; see [Narrowing the task list](#narrowing-the-task-list).
  An entry can match on its detail alone, and then shows no mark until it is opened.
- **Both Clear filters controls send focus to the first filter's button before they go.**
  The one beside the count and the empty state's link each clear the search with the other filters, and each disappear once they have.
  Left alone, the next Tab would carry on from wherever the control was, which for the empty state is the first entry of the list it brought back.
  Both call `focusFilters()` in `log-filter-bar.tsx`, which finds the Level button and the sheet's button by a data attribute rather than an id: the menu names itself by its button's id, and an id of ours would replace it.
  Of the two, it focuses the one with a box on screen, since CSS hides the other.
- **Paging is links, in one strip** (`log-pager.tsx`): skip back, Newer, the page numbers, Older and skip forward, as one outlined box of cells split by hairlines.
  Every cell that leads somewhere is a `<Link>` to that page's address, so it behaves like any other link and keeps the filters and the moment the page was read up to.
  At either end an arrow with nowhere to go is a disabled button, since a link cannot be disabled.
  The range and the links follow the page the server shows, which is the last for a page number past it.
- **Every page of one view is read up to the same moment.**
  The pager's links carry the page's `readAt` as `at`, such as `/logs?page=2&at=2026-12-22T14%3A05%3A00.000Z`, and `listLogPage` reads the page it opens, and every count on it, up to that moment rather than up to now.
  Entries written while the reader pages through would otherwise push every page along, repeating the end of one page at the top of the next; held back, they wait behind the new-entries notice, which goes on counting from the same moment.
  A link to a later page therefore shows the log as it was when the link was made, with the notice counting what has been written since.
  Anything else that changes the view starts a fresh one, with no `at`: a filter, Clear filters, Show, a purge, the Retention card's two controls, and the Logs button in the top bar.
  A purge of every entry and the Retention card's controls end with their action's refresh, which on a held page would read up to the held moment again, so once the action has worked they call `useStartAfresh` (`src/features/logs/hooks/use-start-afresh.ts`), which replaces an address naming a moment with the filters' own.
- **Which numbers show is worked out by `pageSlots`** (`src/features/logs/lib/page-numbers.ts`), a pure function, so its cases are tested by calling it.
  A row has a fixed number of slots, 7 from 720px and 5 on a phone, with a gap counting as one, and every slot is one width, so neither the row nor the arrows move as the reader pages through.
  A gap never stands for a single page: where it would, the row is still at its start or end.
  From 8 pages (`SKIP_FROM`), arrows at the ends skip 5 pages, or go to the first or last page when fewer remain (`skipBack` and `skipForward`), and the phone's row gives way to the position, such as "4 of 25".
- **Both rows of numbers are rendered, and CSS shows one**, as with the filter bar's sheet, since the server renders the pager without knowing the width.
  A row hidden with `display: none` is out of the accessibility tree as well, so a screen reader hears only one.
  The current page is a `<span>` marked `aria-current="page"`, with an `sr-only` "Page" in front of its number, so it is heard as "Page 4" and seen as "4"; a gap is `aria-hidden`.
- **The pager stays where it was on screen after a page change.**
  A new page is rarely as tall as the last, so everything below the list would move, the pager with it, and the next press would land on whatever moved under the pointer.
  `PagerNav` (`pager-nav.tsx`), the pager's landmark and its one client part, notes the pager's position on a plain click on one of its links, and once the new page is in the document a layout effect scrolls by however far it moved, before the page is painted.
  The links pass `scroll={false}`: Next would otherwise scroll to the top of the page whenever its top had scrolled out of view, and the two scrolls would fight.
  A click that opens the link in another tab, such as with Ctrl or Cmd held, changes nothing here and is ignored, as is a page change with no click, such as Back.
- **Focus moves to the current page when what was pressed has gone.**
  A number pressed becomes the current page, which is not a link, and an arrow pressed onto its end becomes a disabled button, so React replaces the element that had focus and focus would fall back to the top of the document.
  The current page's cell takes `tabIndex={-1}`, so a script can focus it without it becoming a Tab stop, and of the two rows' cells the one with a box on screen is focused.
  A link pressed that is still there, such as Older in the middle of the log, keeps focus.
- **Times and day headings are the server's.**
  The page renders on the server, so a row's time and its Today, Yesterday or date heading use the server's time zone, as the task list's due dates do.
  `LogsView` reads the clock once and hands the same moment to every heading, and Yesterday is the calendar day before rather than 24 hours back, so it holds across a clock change.
- **A row opens with a native `<details>`** (`log-row.tsx`), so the browser opens it, closes it and announces its state with no client code.
  The filter bar with its search box and sheet, the Retention card's two controls, the parts of the Export menu's dropdown, Purge, the new-entries notice, the pager's landmark, and the pinned stack and its layers are the page's only client components.
- **The level badges keep AA contrast on an open row as well as a closed one.**
  The tinted badges mix their colour into the card as an opaque ground (`log-meta.ts`), so the row's own background never shows through them.
  The ratios are pinned in `level-badge-contrast.test.ts`.
- **Two empty states**, through the shared `EmptyState`: an empty log says new entries will appear as they happen, and a search or filters that match nothing say so, with a Clear filters link to `/logs`.
- **Everything from an entry is shown as text.**
  Entries hold titles and names the user typed, so no message or detail value is rendered as HTML or Markdown.

### The Export menu

The menu (`export-menu.tsx`) downloads the entries the filters match, as CSV or JSON.
What goes in the file, and how it is streamed, is in [Logging](./logging.md#exporting-the-entries).

- **Each choice is a link, not a button.**
  CSV and JSON are `<a download>` links to `/api/logs/export`, each the `asChild` of a Radix `DropdownMenuItem`.
  The browser saves whatever the route answers and the page stays where it is, with no client code of the menu's own, while the arrow keys, Enter and closing on a pick work as for any menu item.
- **The links follow the page's filters, not its page.**
  `logExportHref` in `log-links.ts` builds its query from the same `filterParams` as `logsHref`, so an export's address names the same filters as the page's own, in the same order.
  The page number is left out, since an export covers every match.
  The page's `readAt` goes with them, so the file holds the entries the menu counted, without any written since.
- **It says what it will export before anything is picked:** "All 1,204 entries" with no filter on, or "The 12 entries matching your filters", counting the page's `matching`, with a search or a range counting as a filter.
- **It is disabled when that is nothing.**
  `disabled` goes on the `DropdownMenuTrigger`, which passes it to the button and keeps the menu from opening.
- **Below 520px it shrinks to its icon**, a 44px square, with its chevron hidden, as every header button does; see [Page headers](#page-headers).
  The actions sit in their own `shrink-0` flex group beside the heading, so the two buttons stay together.
- **It is a Server Component.**
  It renders the shared dropdown, whose parts are the client components, so the menu adds no client code of its own.

### Purge

Purge (`purge-dialog.tsx`) is a button in the header's actions, after Export, that opens a confirmation and deletes the entries chosen there.
What a purge deletes and records is in [Logging](./logging.md#purging-entries).

- **The confirmation offers two choices, each with its count**: "Entries matching the current filters", counting the page's `matching`, and "Every log entry", counting its `total`.
  The first is chosen by default while a filter is on, and is disabled, saying "No filters are on", when none is.
  The choice goes back to that default each time the confirmation opens.
  They are native radio inputs inside a `<fieldset>`, with a visually hidden legend.
- **The confirm button names the count**, as "Purge 1,204 entries", and is disabled when the choice holds none.
  It sends the page's `readAt` with the choice, so the purge deletes only what the page counted.
- **"Export these first" is a link, not a button**: an `<a download>` to the export route for the chosen entries as JSON, with the same `readAt`, so the browser saves the file and the confirmation stays open.
  With nothing to export it is a disabled button, since a link cannot be disabled.
- **It is a `Dialog` with the alert dialog's role**, so Cancel, Escape and a click outside all close it.
  `AlertDialog` would refuse the click outside; here closing is safe however it happens, since nothing is deleted until the confirm button is pressed.
  It cannot be closed while the purge runs: `onOpenChange` ignores a close while it is pending, and both buttons are disabled.
- **After a purge it closes and says so in a toast.**
  A purge of the filtered entries then goes to plain `/logs`, since the filters now match nothing; a purge of every entry keeps the filters on, and on a page held to a moment goes to their first page, read up to now.
  A failed purge leaves the confirmation open, with the error in a toast.
- **The button is disabled when the log is empty.**
- **Below 520px it shrinks to its icon**, as Export does, with its "Purge…" label `sr-only` there and `title="Purge log entries"` naming it for a pointer.

### The new-entries notice

The notice (`new-entries-notice.tsx`) sits between the filter bar and the list and says how many entries matching the filters have been written since the page read its counts, such as "3 new entries", with a Show button.
How the count is made is in [Logging](./logging.md#entries-written-since-the-page-loaded).

- **New entries are held back rather than slipped into the list.**
  The rows being read never move, and the counts that Export and Purge act on still describe what is on screen.
- **It asks every 15 seconds while the tab is visible** (`CHECK_INTERVAL`), and not as the page loads, which has only just read its counts.
  It stops while the tab is hidden and asks straight away when it is shown again, since that is when the reader comes back to look.
- **A failed check shows nothing**, whether the server errs, the connection drops or the answer is not JSON, and the next check tries again.
  A 401 stops the checks for good, since no later check would be answered differently.
- **The count goes back to nothing whenever the page is read afresh**, by Show, a filter, a purge, a change of retention or Remove now, each of which brings a new `readAt`.
  A page change keeps the same `readAt`, so the count carries on from one page to the next.
  The notice compares the `readAt` it last saw in the component body, as the search box does with the search, and a check still in flight from before is aborted, so a stale count never appears.
- **Show loads the first page of the same filters afresh**: `router.refresh()` on a first page whose address names no moment, and a push to the filters' own address from any other, since refreshing an address that names one would read up to it again and show nothing new.
  It is disabled while that loads.
- **Focus moves to the newest entry once Show has loaded it.**
  The button disappears with the notice, and left alone focus would fall back to the top of the document.
  As with a delete that removes its own opener (see [Dialog focus](#dialog-focus)), Show records the intent in a ref, and an effect keyed on `readAt` focuses the first entry's `<summary>`, found by the `data-log-list` attribute on the list (`log-list.tsx`).
  A new `readAt` for any other reason, such as a purge, leaves focus where it is.
- **It is announced without taking focus.**
  The `role="status"` region is always rendered, empty while there is nothing new, since a live region added at the same moment as its content is often missed.
- **It pins with the search and filters**, in the same layer below the page's heading, so new entries are announced wherever the reader has scrolled to; see [Pinned headings and toolbars](#pinned-headings-and-toolbars).
- **On a touch screen the button is a 44px target**, as every `Button` above `xs` is, and `pointer-coarse:px-3.5` widens its padding to match.

### The Retention card

The card (`retention-card.tsx`) chooses how long the log keeps its entries, says what the next night's run will remove, and says what the last run did.
How retention itself works is in [Logging](./logging.md#retention).

- **It is a Server Component with two client controls.**
  The choice (`retention-choice.tsx`) and Remove now (`remove-now-button.tsx`) are the only parts that need the browser.
  Every sentence on the card is rendered on the server, so its dates are in the server's time zone like the rest of the page, and the last run's "today" is measured from the same moment as the list's day headings.
- **What it shows is read alongside the page.**
  `app/(app)/logs/page.tsx` reads `getRetentionStatus()` beside `listLogPage` with `Promise.all`, so the two reads run together.
  The status holds the choice, the cut-off, how many entries are older than it, and the last run.
- **The choice is a Radix `RadioGroup`**, styled as a segmented control.
  It is one tab stop, landing on the saved choice, and the arrow keys move between the choices and pick each one, wrapping at either end, as a group of radio buttons does.
  It is `w-max`, so it never wraps onto a second line.
- **On a column narrower than 360px it is a dropdown instead**, a 44px button reading "Keep for 90 days", or "Keep forever", that fills the column up to 320px and opens a menu of the five as radio items, with a tick beside the saved one.
  Its `aria-label` names the choice as "Keep log entries for: 90 days", since the button's text alone would not say what it is for.
  Which shows is decided by a container query rather than a breakpoint: the choice's box is an `@container`, the segments carry `@max-[360px]:hidden` and the button `@max-[360px]:inline-flex`, because the column's width depends on the card's layout as well as the window's.
  The box is `w-full`, since a size container takes no width from what it holds, and in a column lined up with `items-start` it would otherwise shrink to nothing.
  Both forms are always rendered and CSS shows one, as with the filter bar's sheet, so a change of width needs no JavaScript.
- **A pick shows straight away and saves in the background**, from either form.
  It is held in `useOptimistic`, set inside the same `startTransition` as the save, so the choice moves at once and goes back by itself if the save fails.
  The save goes through `useServerAction`, which confirms it in a toast or shows why it failed.
  Picking the saved choice again saves nothing: the menu reports that pick where the segments do not, so `choose` ignores it.
- **The line under the choice says one of three things.**
  With Forever chosen, entries are kept until they are purged.
  With nothing older than the cut-off, it says so, naming the date.
  Otherwise it counts what will go tonight, the count in orange, with Remove now beside it; the count is what Remove now then removes.
- **Remove now cannot run twice at once.**
  It is disabled, reading "Removing…", from the press until the action returns.
- **The last run is shown once there has been one**, as "Last run removed 12 entries at 03:00 today", from `runTime` in `log-format.ts`, which says today or yesterday rather than a date where it can.
- **The page re-renders after either action** without a cache tag to clear: the Logs page caches nothing, so the actions call `refresh()` from `next/cache`, and `useServerAction` refreshes the router as it does for every action.
  On a page held to a moment, both controls then move to the filters' own address through `useStartAfresh`, as Purge does, so the page is read up to now.

## Remembering a preference

A preference that survives a reload goes through `createPersistedValue` in
[`src/shared/hooks/use-persisted-value.ts`](../../src/shared/hooks/use-persisted-value.ts).
It takes a cookie name, a parser and a fallback, and hands back a hook.
The task list's collapsed sections and sort order and the Categories page's sort order are all built from it, and the next one should be too — not because the duplication is long, but because most of its parts are subtle and none of them fails loudly:

- **A cookie, because the server renders these preferences.**
  A cookie arrives with the request, so the first paint is already correct.
  Storage the server cannot reach would leave the page painting a default and correcting itself once hydration finished, which reorders the whole list in front of the reader.
- **The parser is shared with the server.**
  It lives beside the data in `lib/`, not in the hook, because a `"use client"` module cannot be called from a Server Component.
  One definition means the two ends cannot disagree about what a stored value means.
- **The store is module scope, not per hook instance.**
  A preference is one value however many components read it.
- **`getSnapshot` returns a cached reference.**
  `useSyncExternalStore` compares snapshots by identity, so parsing the cookie afresh on every call is an infinite render loop rather than a slow render.
- **`getServerSnapshot` returns what the server rendered with**, threaded down as a prop from the route.
  It has to match the first client render exactly, and it does, because both read the same cookie.
- **The parser treats what it reads as untrusted.**
  A stored value survives deploys and is editable by anyone with the console open, so it can name an option a later version removed. Anything the parser rejects falls back.

**Cross-tab changes travel over a `BroadcastChannel`.**
A cookie fires no event of its own, so one tab tells the others to re-read.
Where the API is missing the preference still works and still persists; only live following of a change made in another tab goes.
That trade is the one worth naming: a flash on every reload against live cross-tab sync, and the channel is what buys both rather than either.

**`localStorage` is still the right answer for some preferences**, and this is not a precedent against it.
Reach for it when the server never renders the value, when it should not be sent with every request, or when it is larger than a cookie should carry.

Cookies are prefixed `vecta_`, scoped to `path=/`, set `SameSite=Lax`, and marked `Secure` only when the page is served over HTTPS — this is self-hosted, and an install on a plain-HTTP LAN would find a `Secure` cookie silently never sent back.
Nothing migrates a renamed cookie: a preference reverting to its default once is judged cheaper than carrying migration code for it.

**Sorting is not narrowing, and runs after it.**
On the task list the order applies within each status bucket, so sections keep their fixed order while their contents reorder.
The comparators live in [`src/features/tasks/lib/task-sort.ts`](../../src/features/tasks/lib/task-sort.ts) and compare titles with `localeCompare` against an explicit locale — a plain `<` puts every capital before every lowercase letter, and leaving the locale to the runtime lets the server and the client disagree about collation, which is a hydration mismatch in the markup rather than in any stored value.
The Categories page's comparators follow the same rule; see [Searching and sorting the Categories page](#searching-and-sorting-the-categories-page).

**Every Sort menu is the shared `SortMenu`** (`src/shared/components/sort-menu.tsx`), so the task list's and the Categories page's cannot drift apart.
The page passes its own list of orders, the chosen one and a setter.
The button shows the chosen order's name rather than a static "Sort", so an order picked weeks ago explains itself, and its `aria-label` adds "Sort:" in front, since a name such as "Most tasks" alone does not say what the button does.
The menu is headed Sort by, ticks the chosen order, and closes once one is picked.
A pick is looked up in the page's orders rather than cast, so only an order the page offered reaches the setter.
