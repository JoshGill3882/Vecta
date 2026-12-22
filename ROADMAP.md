# Roadmap

What is planned for Vecta, what is being considered, and what has been ruled out.

> **This is indicative, not a commitment.** Vecta is maintained by one person in whatever time is going spare.
> Items move between sections, and something being listed here is not a promise that it ships.

Items are grouped by how likely they are, not by when.
There are no dates — [see below](#why-there-are-no-dates).

---

## Next

Scheduled: each item here has a milestone and issues.
They are tracked in the [v1.5](https://github.com/JoshGill3882/Vecta/milestone/13) milestone.

- **A Settings page.** A light, dark or system theme, a 12- or 24-hour clock, and which day the week starts on in the due-date calendar, saved in Vecta itself so every device that signs in uses them.
  On a phone, the tabs move to a bar along the bottom of the screen, with Settings beside Tasks, Categories and Logs, and Log out moves into Settings.
  Split across [#268](https://github.com/JoshGill3882/Vecta/issues/268), [#269](https://github.com/JoshGill3882/Vecta/issues/269), [#270](https://github.com/JoshGill3882/Vecta/issues/270), [#271](https://github.com/JoshGill3882/Vecta/issues/271) and [#272](https://github.com/JoshGill3882/Vecta/issues/272), in v1.5.
- **Page numbers on the Logs page.** Newer and Older alone take a press per page, so reaching last week in a long log means pressing Older again and again.
  The pager gains page numbers, and arrows that skip five pages at a time.
  [#267](https://github.com/JoshGill3882/Vecta/issues/267), in v1.5.

## Later

Intended, but unscheduled.
Roughly in order of how useful they seem, not how hard they are.

- **A drag-and-drop board view**, as an alternative to the list rather than a replacement for it, chosen in Settings.
  Moving a card between columns changes its status, with a way to do the same from the keyboard.
  Large enough to be a release of its own rather than part of another.
- **Acceptance criteria on a task**, as a toggleable checklist.
- **Sub-categories.** Categories are deliberately flat today;
  nesting is the natural next step once there are enough of them to want grouping.
- **Task dependencies and a "blocked" status.** These belong together — a blocked status without a reason attached is just a fourth column.
- **A richer Markdown editor** with a preview toolbar.
  The current plain textarea renders on save, which is enough but not pleasant.
- **An end-to-end test suite** (Playwright).
  Deliberately skipped for the MVP;
  the unit and integration suites cover the logic, and E2E covers the wiring between it and the browser.
- **Multi-user mode.** Far and away the largest item here:
  accounts, sessions and a schema that no longer assumes one owner.
  Worth being clear that this changes what Vecta is — being single-user is a decision today, not a gap waiting to be filled — but it is genuinely on the list rather than ruled out.

## Not planned

Things that come up, with the reason they are a "no".
A reason can stop being true, so these are arguments rather than final answers — but assume they hold unless something changes them.

- **Team collaboration: assignment, comments, mentions, permissions.** Distinct from multi-user accounts above.
  Multiple people _having_ logins is a schema problem;
  multiple people _working the same board_ is a product, with notification, permission and conflict questions attached to every feature after it.
  That is not what this is for.
- **A hosted, paid version of Vecta.** If a hosted service ever exists it will be a separate product with a separate name.
  Nothing in this repository will be held back or degraded to make room for one.
- **Feature parity with Trello, Jira or Linear.** Vecta borrows from them and is not trying to replace them.
  "Tool X has this" is not on its own an argument for adding it here.
- **A saved default search for the task list.** Opening the task list always shows every task, and a narrowed view such as "overdue Work tasks" is a bookmark away, since the address keeps the search and filters.
  A list that opened already narrowed could make tasks look lost, with nothing on screen saying why they were missing.
- **Email notifications.** A scheduler, SMTP configuration and deliverability problems, in exchange for telling one person something about a tool they already have open.
  The cost is not close to the benefit for a single-user app.

---

## Why there are no dates

A dated roadmap from a one-person project maintained in spare evenings is a promise that gets broken, and a roadmap nobody believes is worse than none.
What you get instead is honest ordering:
everything under **Next** is genuinely what comes next, and everything under **Later** is genuinely wanted but unscheduled.

Individual work is tracked in [GitHub Issues](https://github.com/JoshGill3882/Vecta/issues).
Where an item here has an issue, it links to it — the issue holds the detail and this file stays an index.

Something missing, or listed in the wrong place?
Open an issue and make the case.
See [`CONTRIBUTING.md`](./CONTRIBUTING.md).
