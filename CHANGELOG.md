# Changelog

All notable changes to this project are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

Entries describe changes as a user of the app experiences them.
Internal refactors that change nothing observable are not listed.

## [Unreleased]

### Changed

- **Move through the Logs page by page number.** Below the list, Newer and Older are now arrows either side of the page numbers, such as 1 … 4 5 6 … 25, so any page you can see is one press away.
  Once there are 8 pages or more, arrows at either end skip 5 pages at a time, or go to the first or last page when fewer are left.
  On a phone the pager shows fewer numbers, or where you are, such as "4 of 25", centred below the count of entries, and every button is big enough for a finger.
  The pager stays under your pointer as you page through, however long each page is

### Fixed

- **Paging through the Logs page could repeat entries you had just read.** When entries were written while a page was open, the next page began with the last few of the one before, and going back to a newer page slipped the new entries in at the top with nothing to say they were new.
  The pages you reach with the pager now show the log as it stood when you opened the first, so they follow on exactly, and the new-entries notice keeps counting what has arrived until you press **Show**.
  A link to a later page shows the log as it was when the link was made, with the notice counting what has been written since

## [1.4.0] - 2026-12-13

Getting around a long list: headings and toolbars that stay in view, a Back to top button, search and sort on the Categories page, the Closed section a set at a time, and the task list's search and filters kept in its address.

### Added

- **Search the Categories page by name.** Once there is a category, a search box below the heading narrows the list as you type, ignoring case, and marks what it matched in each name.
  The line under the heading says how many categories match, such as "3 of 12 categories", and a search that matches nothing says so, with a **Clear search** button.
  `/` jumps to the box from anywhere on the page, as on the task list, and creating a category empties the search, so the new one is in view
- **Sort the Categories page by name or by how many tasks each has.** A Sort menu beside the search offers Name A-Z, Name Z-A, Most tasks and Fewest tasks.
  The list starts A-Z, ignoring case and accents, and Fewest tasks brings the categories nothing uses to the top.
  The order you choose is remembered on this device, as the task list's is
- **Headings and toolbars stay in view while a long list scrolls.**
  On the task list, the heading, **New task**, the search and filters and the row of filters on stay pinned below the top bar, and the heading of the status you are reading (Open, In Progress or Closed) pins beneath them until the next one takes its place.
  On the Logs page, the heading with **Export** and **Purge** stays put while the Retention card scrolls away, the search, filters and new-entries notice pin beneath it, and so does the heading of the day you are reading.
  On the Categories page, the heading, **New category**, the search and Sort stay pinned.
  Filtering, adding or exporting no longer means scrolling back to the top first, and a control you tab to is scrolled into view below them rather than behind
- **A Back to top button on every page.** Once you have scrolled more than a screen down, a **Back to top** button appears at the bottom right and takes you back to the top of the page, where the next Tab carries on from.
  On a phone it is a round button showing only the arrow, and toasts move up above it while it is showing
- **The Closed section shows 20 tasks at a time.** Once opened, it shows the first 20 in the order you have chosen, with a line such as "Showing 20 of 85" and a **Show 20 more** button below them; the last press names exactly how many are left, such as **Show 5 more**.
  Once you reach the bottom, scrolling on with the mouse wheel or trackpad, or swiping up on a phone, shows the next set by itself.
  A search or filter still looks through every closed task, and the section's count is still the total
- **The task list's search and filters are kept in the page's address.** A reload, the back button, and a bookmarked or shared link bring back the same narrowed list, such as your overdue Work tasks.
  Back undoes the last filter you ticked or cleared, and steps past a search rather than back through it a word at a time.
  Opening the task list from its tab still shows every task
- **Each category's task count on the Categories page links to its tasks.** Selecting a count such as "12 tasks" opens the task list filtered to that category, closed tasks included, with its chip in the row of filters on.
  A category with no tasks still shows "0 tasks" as plain text

### Changed

- **Escape in an empty search box on the Logs page now steps out of the box**, as it already did on the task list
- **The task list's Sort menu is headed "Sort by"**, and a screen reader names its button with the order chosen, such as "Sort: Due soonest"

### Fixed

- **Clearing the task list's search with its clear button lost your place**: the button disappeared under the pointer and took focus with it, so a keyboard or screen-reader user was sent back to the top of the page.
  Focus now stays in the box, as on the Logs page, and a long search no longer runs underneath the button
- **The filter and sort buttons beside the search box sat shorter than it on a desktop**, on the task list (Due, Category and Sort) and the Logs page (Level, Source and the time range).
  They now stand as tall as the box, so the row lines up; on a touch screen they were already the same height
- **New task and New category took a row of their own on a phone**, stretched across the page below the heading, and that row stayed pinned above the list as it scrolled.
  They now sit beside the heading at every width, shrinking to a square **+** button on a narrow screen as **Export** and **Purge** do on the Logs page, so a long list gets that room back

## [1.3.0] - 2026-11-25

Logging: a record of what goes wrong on the server and what changes in your data, and a Logs page to read, search, export and clear it.
Check your data volume's name before upgrading; see **Changed**.

### Added

- **Clearer server logs.** The container's output now has one JSON line per entry, with its time, kind, level, event and message.
  The app logs one as it starts, naming its version and database engine; one giving the reason when a configuration problem stops it starting; and one with the error's message and stack behind each "Something went wrong".
  Passwords, the session secret, session and cookie values, and the credentials in a database URL are removed before anything is written
- **Changes to your tasks and categories are recorded** in the same logs: each one created, edited or deleted, by its title or name, with which fields an edit changed but not what they now say.
  Deleting a category also notes how many tasks it left uncategorised.
  Signing in, signing out and each failed sign-in are recorded too; a failed one says only why it failed, never what was typed
- **`LOG_LEVEL`** sets how many of the server's own entries are logged: `debug`, `info` (the default), `warn` or `error`.
  Changes to your data and sign-ins are recorded whatever it is set to.
  Any other value stops the app from starting rather than being ignored
- **A Logs page**, opened from the new button beside Log out, lists those entries newest first under a heading for each day, 50 to a page, with Newer and Older to move between pages.
  Each entry shows its time, its level, where it came from (Auth, Tasks, Categories or System) and a one-line message naming the task or category it was about, and opening it shows everything recorded with it, with an error's stack in a block of its own.
  Level and Source filters each take several choices and show how many entries each one holds, and they are kept in the page's address, so a refresh, the back button or a shared link keeps them
- **Search the Logs page, and narrow it to a recent period.** A search box finds entries by their message or by anything recorded with them, such as a task's title, ignoring case, and marks what it found in each message.
  A range menu beside the filters narrows the list to the **Last 24 hours**, **Last 7 days** or **Last 30 days**, or shows **Any time**, and its button names the one chosen.
  Both work with the Level and Source filters, are kept in the page's address, count towards the number of matching entries and go with **Clear filters**, and **Export** and **Purge** cover exactly what they match.
  On a phone the search box and a **Filters** button share one row, and the button opens a sheet holding Level, Source and the time range, as the task list's filter button does
- **Old log entries clear themselves.** A **Retention** card at the top of the Logs page chooses how long entries are kept: 7 days, 30 days, 90 days, 1 year or Forever, with 90 days to start with.
  Older entries are deleted when the app starts and every night at 03:00 server time, with nothing to schedule outside the container.
  The card says how many entries the next night will remove, with **Remove now** to do it straight away, and when the last run was and how many it removed.
  On a phone, where the five choices do not fit on one line, they are a dropdown instead, whose button names the one picked, such as **Keep for 90 days**
- **Log entries can be downloaded** from the Logs page's new **Export** menu, as CSV for a spreadsheet or JSON for full detail.
  It exports whatever the page's filters match, or every entry with none on, says how many before you pick, and names the file by the date and time, such as `vecta-logs-2026-11-17-1930.csv`.
  In the CSV each entry's detail is one column of JSON, and a cell that would start a formula gets an apostrophe in front, so nothing in the file can run as one in a spreadsheet
- **Log entries can be purged** with the Logs page's new **Purge** button, either the entries the filters match or every entry.
  The confirmation counts what will go, names the number on its button, and offers **Export these first** to download them as JSON before they are deleted.
  Only the entries it counted are deleted, so one written while it is open is kept, and each purge leaves a single entry recording what it removed
- **The Logs page says when new entries arrive.** While it is open, a notice above the list counts the entries matching your filters that have been written since it loaded, such as "3 new entries", without moving the rows you are reading.
  **Show** brings them in and moves to the newest, and **Export** and **Purge** act on what the page showed until then.
  It checks every 15 seconds while the tab is visible, and straight away when you come back to the tab
- **`TZ`** sets the server's time zone, such as `Europe/London`, so the nightly clear-out and the times on the Logs page follow your own clock rather than UTC

### Changed

- **Check your data volume's name before you upgrade.** The compose files named the volume holding your database after the folder you ran them from, as `<folder>_app-data`, so moving or renaming that folder started the app on a new, empty database.
  It is now always `vecta_app-data`, and `VECTA_DATA_VOLUME` in `.env` names another.
  If `docker volume ls` shows yours under a different name, set `VECTA_DATA_VOLUME` to it and download the current compose file before you pull, or the app starts with no tasks while your data waits in the old volume; the README's upgrade notes go through it.
  A second install on the same host now needs a `VECTA_DATA_VOLUME` of its own, or both open the same database.
  The Postgres service in the compose files gets the same treatment, with `VECTA_DB_VOLUME`
- **A new, flat Vecta logo**, drawn as clean shapes without the glow, in the top bar, on the login screen and on every icon.
  It always sits on the app's dark background, so the browser tab icon looks the same in a light or dark browser, and the tab icon draws it smaller on its dark rounded tile, so it sits lightly among other tabs rather than as a dark square.
  The desktop icon, which was small and looked off-centre, is now a rounded tile the logo fills, and the phone and iPhone home-screen icons show it larger
- **The dots beside Open, In Progress and Closed** above each part of the task list are plain dots, without the faint ring around them

### Fixed

- **HTML in a task's description disappeared** when the task was opened, so a description of just `<script> </script>` showed a blank space, and `Fix the <div> layout` lost its tag.
  HTML is now shown exactly as it was typed, as plain text that does nothing
- On a desktop browser, **the whole page shifted sideways** when expanding or collapsing a section made the list start or stop scrolling.
  The page now keeps its place, and opening a dialog, the filter sheet or a menu doesn't move it either
- **Text on closed task cards was too faint to read comfortably**: the whole card was faded, which took its timestamp and its "Closed" badge below the WCAG AA contrast minimum.
  A closed card is no longer faded: it stands back from open tasks through its grey, struck-through title and grey badge, while all its text stays readable
- **Placeholders and hints in the task form, and other quiet grey text in dialogs and menus, fell below the WCAG AA contrast minimum.**
  The grey used for secondary text is now slightly lighter, and one shade throughout, so it is readable on every surface

## [1.2.0] - 2026-11-11

Due dates, and seeing what is late — and Vecta can now be installed to a phone's home screen.

### Added

- **Due dates on tasks**, with an optional time of day, set from the task form.
  With a mouse and keyboard, type the date — `24/9/26`, `24 sep`, `tomorrow` and `+3` all work, read day first — or pick it from a calendar with **Today**, **Tomorrow** and **+1 week** shortcuts.
  On a touch screen, the device's own date and time pickers are used instead.
  A line under the field previews how the date will show on the card, and the date and its time can each be cleared
- **Due dates on task cards**, as "Due today", "Due Thu" or "Due 4 Oct", with the full date on hover.
  A task with a date but no time stays due until the end of that day
- **Overdue tasks stand out**, in red with an alert icon and a count such as "2 days overdue", and a task due today is picked out in orange.
  A closed task is never shown as overdue: its date reads "Was due" instead
- **Sort by due date**, with the **Due soonest** order putting tasks with no due date last
- **Filter the task list by due date**, from a **Due** menu offering **Overdue**, **Due today**, **Next 7 days** and **No due date**.
  Tick several to see tasks in any of them; combined with search or a category, a task must match all of them.
  Closed tasks are left out of every option but **No due date**, and when nothing matches, the message says which filters emptied the list
- **The filters in use are shown as chips** above the list, each removable on its own, with **Clear all** to drop the search and every filter at once.
  On a phone the chips stay on one line that scrolls sideways
- **Delete a task from the task view**, through the same confirmation as the card's menu, rather than closing it and finding its card first
- **Install Vecta to your phone's home screen**, where it opens in its own window with no address bar, under its own icon on the app's dark background.
  Installing needs your instance served over HTTPS; see the README for how

### Changed

- **On a phone, the task toolbar is a single row**: the search field and a filter button, which opens a sheet holding the due-date and category filters and the sort.
  A badge on the button counts the filters in use.
  From 720px wide upwards the toolbar is unchanged
- **Buttons show the pointer cursor** on hover, not the default arrow
- Per-commit images are tagged `main-<sha>` rather than `develop-<sha>`.
  `:latest`, `:unstable` and the version tags are unaffected, and older `develop-<sha>` images age out under the usual retention

### Fixed

- On a narrow screen, a **long category name** on the Categories page pushed its task count onto two lines.
  The name now truncates instead, with the full name on hover
- **A task the server refused to save** said only "Invalid input", without saying which field was wrong.
  The message now appears under the field it is about, as the form's own checks do, and clears once that field is edited
- **Editing a task straight after creating it** created a second task with the changes, leaving the first as it was.
  Saving from the same window now updates the task you just created

## [1.1.0] - 2026-09-21

Making a longer task list usable: search, filter and sort.

### Added

- **Search the task list** by title and description.
  Matches are highlighted where they appear, and the header reports how many of your tasks matched.
  Press `/` from anywhere on the page to jump to the field, and `Esc` to clear it
- **Filter the task list by category**, choosing any number of them at once.
  Tasks with no category are reachable through an explicit **Uncategorised** option, so nothing can hide behind a filter.
  Deleting a category while it is selected drops it from the filter rather than leaving you with an empty list
- **Sort the task list**, by recently updated, oldest first, or title in either direction.
  The choice is remembered across reloads and follows you between open tabs.
  Ordering applies within each status section, so the sections themselves stay in their usual order

Search, filtering and sorting all compose: narrow by both a query and a category, and the result is sorted the way you chose.

### Changed

- **A status section holding no tasks now shows only its heading and a count.**
  It previously offered a collapse control for a section with nothing in it, and a line of text repeating what the count already said
- **Collapsed sections reset once when you upgrade.**
  Which sections are folded is now remembered differently, and the old setting is not carried over.
  Fold them again and the choice sticks as before
- The published image no longer includes the Prisma command-line tool, which was never used at runtime

### Fixed

- The **"No tasks yet"** message appeared _below_ the three empty status sections rather than replacing them, so a new install looked like it had a list and a message rather than neither
- The **favicon** was almost entirely soft glow with nothing solid behind it, leaving it close to invisible in a light-themed tab strip
- The task list **no longer flashes its default order** before settling.
  Your sort order and folded sections are now applied to the page as it arrives, rather than corrected a moment after it appears

### Security

- Dependency advisories reported by Dependabot are cleared, including transitive ones pinned ahead of their upstream fixes

## [1.0.0] - 2026-09-07

### Changed

- The project is now **Vecta**, hosted at `github.com/JoshGill3882/Vecta`.
  The old repository URL redirects, but published images move:
  pull `ghcr.io/joshgill3882/vecta` rather than `ghcr.io/j-l-dev-studio/task-management-solution`.
  Images already published under the old path are unaffected and stay where they are
- `TMS_VERSION` is now `VECTA_VERSION`.
  Rename it in your `.env` before upgrading — an unrecognised variable is ignored silently, which resolves the image to `latest` rather than to the version you pinned
- The optional Postgres service's database is named `vecta` rather than `taskmanager`.
  Existing Postgres deployments should leave `POSTGRES_DB` and the `DATABASE_URL` database name as they are;
  the data is keyed to the old name
- The session cookie is named `Vecta-Auth` rather than `Task-Manager-Auth`.
  Upgrading signs you out once — the old cookie is ignored rather than read, so sign in again and the new one replaces it

### Fixed

- Setting `PORT` no longer leaves the app unreachable and the container permanently unhealthy.
  The container always listens on 3000 and `PORT` moves only the host side, which is what the configuration table always described
- New categories are given a default colour that meets AA contrast as chip text.
  Categories that already have a colour keep it

### Upgrading from 0.1.0

Cloning fresh into `Vecta/` rather than `Task-Management-Solution/` changes the Compose project name, and with it the volume Compose looks for — a rename from `task-management-solution_app-data` to `vecta_app-data`.
The app will come up against an empty database while the old volume sits untouched beside it.
Either keep the old directory name, or pass `-p task-management-solution` to `docker compose`, or back up and restore into the new volume following the backup instructions in the README.

## [0.1.0] - 2026-08-30

### Added

- Tasks with a title, optional Markdown description, category, and an open / in progress / closed status, grouped into collapsible sections
- Inline quick-add — type a title, press Enter
- Categories, each with an assignable colour.
  Deleting a category keeps its tasks and leaves them uncategorised
- Single-admin authentication with an encrypted session cookie
- Mobile-responsive layout, usable from phone width upwards
- `GET /api/health` liveness endpoint for Docker healthchecks and reverse proxies
- Docker image built for `linux/amd64` and `linux/arm64`, applying database migrations on start
- `docker-compose.yml` and `docker-compose.prod.yml` covering the build-from-clone and pre-built-image self-hosting paths
- PostgreSQL as an opt-in alternative to the default SQLite, served by the same image and selected by the shape of `DATABASE_URL`
- Images published to GitHub Container Registry and signed with cosign
- `README.md` covering configuration, backup and restore, and upgrades, and `ARCHITECTURE.md` covering the shape of the codebase

### Security

- The app refuses to start when `ADMIN_PASSWORD` is missing, or when `SESSION_SECRET` is missing or shorter than 32 characters
- Login attempts are rate-limited, and the password comparison is timing-safe
- The post-login redirect only accepts same-origin absolute paths

[unreleased]: https://github.com/JoshGill3882/Vecta/compare/v1.4.0...main
[1.4.0]: https://github.com/JoshGill3882/Vecta/compare/v1.3.0...v1.4.0
[1.3.0]: https://github.com/JoshGill3882/Vecta/compare/v1.2.0...v1.3.0
[1.2.0]: https://github.com/JoshGill3882/Vecta/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/JoshGill3882/Vecta/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/JoshGill3882/Vecta/compare/v0.1.0...v1.0.0
[0.1.0]: https://github.com/JoshGill3882/Vecta/releases/tag/v0.1.0
