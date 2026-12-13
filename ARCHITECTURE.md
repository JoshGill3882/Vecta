# Architecture

How this codebase is put together and why.
Read it once to find your way around;
come back to [`docs/guides/`](./docs/guides/README.md) for the how-to detail on any individual piece.

The split is deliberate: this document owns **shape and rationale**, the guides own **procedure**.
Anything the guides already explain is linked to here rather than restated, so there is only ever one copy to keep true.

> **This is Next.js 16 and Prisma 7.** Two conventions differ from most of what is written about them:
> the request-level interceptor is **Proxy**, not Middleware, and the Prisma client requires a **driver adapter** rather than carrying its own engine.
> See [`AGENTS.md`](./AGENTS.md).

---

## Directory structure

```text
app/                      Routes, and nothing else. Next.js App Router.
  (app)/                  Authenticated area — route group, not a URL segment
    tasks/                page.tsx, loading.tsx
    categories/           page.tsx, loading.tsx
    logs/                 page.tsx, loading.tsx
  api/health/             Liveness endpoint for Docker and reverse proxies
  api/logs/export/        The Logs page's CSV and JSON download
  api/logs/new/           How many entries the Logs page has not shown yet
  login/                  Session entry
src/
  features/               One per feature — the unit most changes touch
    tasks/
      actions.tsx         This feature's Server Actions
      components/         Sliced by surface once past one list
        list/ toolbar/ dialog/
      hooks/  lib/
    categories/           Components, hooks and lib; too small for slices
    logs/                 The Logs page: actions, components, and lib for its wording, dates and addresses
    auth/                 Login and logout actions, the form
  shared/                 Used by more than one feature, or owned by none
    components/
      ui/                 shadcn/ui primitives — we own this source
    hooks/                Reusable behaviour with no feature concepts in it
    lib/
      dtos/               Prisma model -> plain serialisable object
      schemas/            Zod input schemas
      session.ts          The session API
  server/                 Server-only. Never imported from a Client Component
    db.ts                 Prisma singleton and adapter selection
    services/             The data-access seam — all DB access, and signing in and out
    errors.ts             Domain error types
    logger.ts             The shared logger, to stdout and the Log table
    log-retention.ts      Ages old entries out of the Log table, at start-up and nightly
    log-export.ts         Writes log entries as a streamed CSV or JSON download
    log-purge.ts          Deletes log entries on demand, and records that it did
    rate-limit.ts         The in-memory sign-in attempt limiter
    start-up.ts           Configuration checks and the start-up entry
prisma/
  schema.prisma           One schema, both engines
  migrations/sqlite/      Two histories, because the SQL differs per engine
  migrations/postgres/
scripts/                  Build- and boot-time tooling (provider resolution)
test/                     Mirrors the source tree; unit, integration and component projects
docs/guides/              How-to guides for working on the code
```

### Where a file goes

Two questions, in order, and neither of them is about what kind of file it is.

1. **Does it belong to one feature?** It lives in that feature's folder — component, hook, module or
   action alike.
2. **Is it used by more than one feature, or owned by none?** It lives in `src/shared/`.

Sorting by kind instead grows every folder with the whole application, and scatters one feature's
parts across as many folders as it has kinds of file.

A feature's components subdivide into **slices** named for what they build — for tasks, `list`,
`toolbar` and `dialog` — taken from that feature's own dependency graph rather than invented. A
component used by more than one slice sits above them, which is the same rule that sends a component
used by more than one feature up to `src/shared/`.

`src/server/` is the exception and stays layered. It is a boundary the ESLint configuration enforces
by path, and folding services into feature folders would put server-only code in a tree that Client
Components import from. Vecta is feature-first on the client and layered on the server.

### When a file is split

Extract what is cohesive or repeated, not what is long. A file split into pieces that must all be open
at once is worse than the file it replaced.

So a component used by exactly one other component stays in that component's file, as a private
helper written above it — `SectionHeading` in `task-section.tsx` is the pattern. It moves to its own
file when a second consumer appears, or when it becomes something you would read and change on its
own, and it moves to wherever [Where a file goes](#where-a-file-goes) sends it rather than beside its
first user by default.

---

## The layers

Two paths reach the database, and both go through the same seam.

```mermaid
flowchart LR
    subgraph Read
        RSC[Server Component] --> S1[Service]
    end
    subgraph Write
        SA[Server Action] --> V[Zod schema] --> S2[Service] --> R[revalidate]
    end
    S1 --> P[(Prisma)]
    S2 --> P
```

**Reads** happen in Server Components, which call a service directly and render the result.
There is no client-side fetching layer and no API surface in between.
The one read that is not a page is the log export, a route handler under `app/api/`, because a download has to be streamed as a file rather than rendered; it calls the log service like any other read.

**Writes** go through a Server Action, which validates its input, calls a service, and refreshes what the write made stale: the affected cache tags, or the page itself where it caches nothing.

### Why a service layer

`src/server/services/` is the only place Prisma is touched.
Nothing in `app/` imports the client directly.

That constraint buys three things.
A future REST or mobile API can call the same services without the logic being trapped inside a React-specific entry point — which is the seam this project most wants to keep open.
Validation has exactly one place it can be bypassed from, so "did this path check its input?" is answerable by reading one directory.
And the services return **DTOs**, not Prisma models, so `Date` objects are converted to ISO strings before they can cross the server/client boundary and fail to serialise.

→ [Database & service layer](./docs/guides/database.md) for adding a service.

### The action contract

Every Server Action returns an `ActionResult<T>` — a discriminated union of `{ ok: true, data }` or `{ ok: false, error, code?, fieldErrors? }`.
Actions do not throw at their callers.

Services _do_ throw, using the `DomainError` subclasses in `src/server/errors.ts` (`NotFoundError`, `ConflictError`).
`toActionError()` converts them at the action boundary:
a `DomainError` becomes a friendly message plus a machine-readable `code`, while anything unanticipated is logged and flattened to a generic message.
This is what stops an internal failure from leaking a stack trace or a database detail into the UI, and it is why the distinction between "expected domain outcome" and "bug" is expressed as a type rather than as a convention.

→ [Server Actions](./docs/guides/server-actions.md) · [Input validation](./docs/guides/validation.md)

---

## Auth model

Single admin user.
There is no user table — the password lives in `ADMIN_PASSWORD` and a valid session is the only state that exists.

Authentication is **two-tier**, and the distinction matters:

1. **The perimeter** — `proxy.ts` runs before every matched request, decrypts the session cookie, and redirects unauthenticated traffic to `/login`.
   It does no database work.
2. **The real guard** — every protected page and Server Action calls `requireSession()` itself.
   A route handler under `/api`, which the proxy does not match at all, checks `getSession()` and answers 401.

The perimeter is an optimisation, not the security boundary.
It is what makes an unauthenticated request cheap to reject, but a page that relied on it alone would be unprotected the moment a route stopped matching the proxy's matcher.
Treating it as the only check is the standard way this pattern goes wrong.

The session itself is an encrypted, `httpOnly` cookie via [iron-session](https://github.com/vvo/iron-session) — the payload is `{ isLoggedIn: true }` and nothing else.
`SESSION_SECRET` is the encryption key, which is why rotating it logs everyone out.

Signing in and out lives in `src/server/services/auth.ts`, a service like any other, so every entry point gets the same checks and every attempt is recorded.
The login action in `src/features/auth/login-actions.tsx` only turns the outcome into a message or a redirect.

Three details are deliberate and worth not undoing: the service's password comparison hashes both sides to equal length before `timingSafeEqual`, so neither the password nor its length leaks through timing;
failed attempts are rate-limited in memory;
and the action rejects the `?next=` redirect target unless it is a same-origin absolute path, closing an open-redirect vector.

→ [Authentication & sessions](./docs/guides/authentication.md) · [Rate limiting](./docs/guides/rate-limiting.md)

---

## Data model

```mermaid
erDiagram
    Category ||--o{ Task : categorises

    Task {
        string   id PK
        string   title
        string   description
        string   status
        string   categoryId FK "nullable"
        datetime createdAt
        datetime updatedAt
        string   dueAt "nullable, local wall-clock"
    }

    Category {
        string   id PK
        string   name UK
        string   color
        datetime createdAt
    }

    Log {
        string   id PK
        datetime createdAt
        string   kind
        string   level
        string   event
        string   message
        string   detail "nullable, JSON"
    }

    Settings {
        int      id PK "always 1"
        int      logRetentionDays "0 for forever"
        datetime logAgeOutRanAt "nullable"
        int      logAgeOutRemoved "nullable"
    }
```

Deleting a category sets its tasks' `categoryId` to null rather than deleting them — losing a category should never lose work.

`Log` holds two kinds of event in one table, so they can be listed, exported and aged out in one place:
**operational** entries for what happened on the server, and **activity** entries for what the user did to their data.
It has no relation to `Task` or `Category`, by design.
An entry has to outlive the row it describes — "task deleted" is exactly the entry a cascade would remove — so any ids it refers to are kept in `detail`.
Only `src/server/services/logs.ts` reads or writes it, and the lint enforces that.
An entry's source (Auth, Tasks, Categories or System) is not stored: it is read from the event name's prefix, so every entry has one however old it is.

`Settings` holds the settings chosen in the app rather than in the environment, so a change needs no restart and survives one: how long the log keeps its entries, and what the last age-out run did.
It is one row of typed columns rather than a key-value table, so each setting has its own type and default in the schema.
The row is created the first time anything is saved, and a read before then returns the defaults.
Only `src/server/services/settings.ts` reads or writes it.

Two constraints on this schema come from supporting both engines.
Column types are restricted to `String`, `Int`, `DateTime` and `Boolean`: no `Json`/`Jsonb`, no native UUID.
So `detail` is JSON serialised into a `String`, written and parsed in the log service alone.
And `status`, `kind`, `level` and `logRetentionDays` are columns holding a fixed set of values rather than database enums, with each set enforced in TypeScript and Zod instead.
Both are the price of one schema compiling to both providers.

---

## Running on two database engines

One image serves SQLite or Postgres, chosen from the shape of `DATABASE_URL`.
Three things have to agree for that to work:

| Piece             | Selected by                         | Where                          |
| ----------------- | ----------------------------------- | ------------------------------ |
| Schema provider   | rewritten before any Prisma command | `scripts/resolve-provider.mjs` |
| Migration history | `sqlite/` or `postgres/` directory  | `prisma.config.ts`             |
| Runtime adapter   | `PrismaBetterSqlite3` or `PrismaPg` | `src/server/db.ts`             |

All three read the URL through the same `detectProvider()` helper, so they cannot disagree about which engine is in play.

`prisma generate` bakes the provider into the client it emits, and that client is compiled into the bundle — so an image built the obvious way could only ever serve the engine it was built against.
The way out is to generate **both** clients at build time (`scripts/generate-clients.mjs` runs the generator twice, into `generated/prisma-sqlite/` and `generated/prisma-postgresql/`) and choose between them at runtime.
That is what `src/server/db.ts` does when it picks an adapter.

The schema's `provider` line is a separate problem, because Prisma cannot read it from an environment variable.
`scripts/resolve-provider.mjs` rewrites it at container start, before `prisma migrate deploy` runs, which is what selects the matching migration history.
This is why `prisma/` is the one directory the app user needs write access to.

→ [Dual-provider DB & migrations](./docs/guides/dual-provider-migrations.md)

---

## Caching

Reads are cached by tag and invalidated explicitly.
`src/shared/lib/cache.ts` owns the tag vocabulary;
actions call `revalidateTasks()` / `revalidateCategories()` after a successful mutation.

Note that `revalidateCategories()` also invalidates the tasks tag.
Task cards render their category's name and colour, so a renamed category leaves stale task views behind unless both are dropped together.

The Logs page caches nothing, since the table it reads is written to all the time the app runs.
Its actions have no tag to clear, so they call `refresh()` from `next/cache`, which re-renders the page they were called from.

---

## Configuration

The app **refuses to boot** without valid configuration rather than failing at the first request.
`instrumentation.ts` runs once per server instance and hands over to `src/server/start-up.ts`, which throws if `ADMIN_PASSWORD` is missing, if `SESSION_SECRET` is missing or shorter than 32 characters, or if `LOG_LEVEL` is not a level — logging the reason first.
`DATABASE_URL` is checked separately at module load in `src/server/db.ts`.

Failing at boot means a misconfigured container crash-loops visibly instead of serving a broken app.

Once the configuration has passed, start-up also starts ageing old entries out of the log.
That is the one part of start-up allowed to fail without stopping the server: a failure is logged and the app serves as normal, since old entries waiting a night longer harms nothing.

→ [Environment & boot-time contract](./docs/guides/environment.md) · [configuration reference](./README.md#configuration)

---

## Logging

The server logs through one shared logger, `src/server/logger.ts`, to two destinations that are deliberately not equal.
**stdout** gets every entry as a JSON line, before anything touches the database, because the failures most worth seeing — a bad `DATABASE_URL`, a failed migration, a container that will not start — are the ones where the database is what broke.
**The `Log` table** gets the same entry in the background, best-effort: the caller never waits on it or sees it fail, and a failed write is reported on stdout only, so it cannot loop.

Entries come in two kinds.
**Operational** entries are what happened on the server, and `LOG_LEVEL` decides how many are kept.
**Activity** entries are what happened to the user's data — a task or category created, changed or deleted, a sign-in or a failed one — and are always kept, because a quieter log level must not erase that history.
Activity is recorded in the services, where each change is made, once it has succeeded, so any future entry point that calls a service is covered without remembering to log.
An entry names what it is about by id and by title or name, and an update lists which fields changed but not their contents, so the log does not become a second copy of the user's data.

Redaction is the logger's job, not each caller's.
Every entry's detail passes through `src/server/log-detail.ts`, which hides sensitive keys, strips credentials from URLs and spells out errors, so a log that is later exported or shared does not carry a secret.

The logger is hand-written rather than pino.
Pino redacts values at paths listed ahead of time, where this needs a key such as `password` hidden wherever it appears and credentials stripped from any URL, so that part would be custom either way; what remained for pino, level filtering and writing JSON lines, is a few lines here.

The table is read by the Logs page, at `/logs`, through the log service's `listLogPage`.
It pages and filters on the server, with the filters held in the URL, because the table grows with everything the app does.
Its search is the exception within that: matched in code rather than by the database, since a database's substring match reads `%` and `_` as wildcards and ignores case differently on SQLite and Postgres, so a search reads every entry the other filters match.
The task list is the opposite case: small enough to fetch whole and narrow in the browser, though it keeps its filters in the URL too, so a reload or a link brings them back.
The same page downloads what its filters match as CSV or JSON, through a route handler that streams the entries a batch at a time, so a large log is never held in memory, and that writes nothing to the log it reads.
It also purges entries on demand, behind a confirmation that counts them.
A purge deletes only entries written up to the moment the page read its counts, so one written while the confirmation was open is kept and the count confirmed is the count deleted.
A purge, unlike the age-out described next, is recorded in the log itself, as an activity entry written after the deletion, so an emptied log still shows when it was cleared.

The table does not keep everything forever.
Entries older than a chosen age, 90 days unless changed on the Logs page, are deleted once at start-up and then every night at 03:00 server time, by a timer inside the server rather than cron or a second container, so a self-host stays one container.
The deletion is one query that can be repeated safely, so two instances sharing a database can each run their own timer without harm.
A run records what it did in `Settings`, never in the log, so retention never adds to the log it trims.

→ [Logging](./docs/guides/logging.md) · [Purging](./docs/guides/logging.md#purging-entries) · [Retention](./docs/guides/logging.md#retention) · [The Logs page](./docs/guides/ui.md#the-logs-page)

---

## Packaging

A multi-stage build produces a standalone Next.js server on `node:24-alpine`, running as a non-root user, with the Prisma CLI installed into the image so the entrypoint can apply migrations before the server starts.
Data lives in `/app/data`.

Images are published to GHCR for `linux/amd64` and `linux/arm64`, and signed with cosign in keyless mode.

Each push to `main` publishes an immutable `main-<sha>` beside the moving `:unstable`, which is what keeps a dev build pinnable and an `:unstable` regression bisectable.
GHCR applies no retention to tagged versions, so a weekly job prunes all but the ten most recent, along with their signatures and any manifest nothing references.
`:unstable`, `:latest` and every `v*` are never touched, nor is anything reachable from them.

That last clause is the whole design.
A multi-arch tag is an index pointing at per-architecture manifests, and those manifests are untagged — so the usual "delete untagged versions" retention recipe would strip a published release of the images it consists of, leaving the tag listed and unpullable.
The job marks everything reachable from a protected tag and sweeps only what is left.

→ [`Dockerfile`](./Dockerfile) · [`.github/workflows/publish.yml`](./.github/workflows/publish.yml) · [`.github/workflows/prune-ghcr.yml`](./.github/workflows/prune-ghcr.yml) · [self-hosting](./README.md#self-hosting)

### Names that stay fixed

Some identifiers carry the product's name but are kept outside this repository, in browsers, in self-hosters' `.env` files and in Docker.
Renaming one costs every existing install something, so they keep their names whatever the product is called, and a rename changes only what users see:

| Identifier                                                  | Kept in                                                                                  | Renaming it would                                                     |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| `Vecta-Auth`                                                | the session cookie, `src/shared/lib/session.ts`                                          | sign every browser out                                                |
| `vecta_task_sort`, `vecta_collapsed`, `vecta_category_sort` | cookies holding the task list's sort and folded sections, and the Categories page's sort | reset each browser's sorts and folded sections                        |
| `VECTA_*` variables                                         | self-hosters' `.env` files                                                               | leave each setting ignored, with nothing to say so                    |
| `vecta_app-data`, `vecta_db-data`                           | Docker volume names, set in both compose files                                           | start every install on a new, empty volume, with its data left behind |

The image path, `ghcr.io/joshgill3882/vecta`, is the exception: it has to move with a rename, because it is where the image is published.
An install picks up a new path by replacing its compose file, which loses it nothing.

---

## Testing

Vitest, split into three projects:
`unit` for pure logic, `integration` for tests that exercise services against a real in-memory SQLite database,
and `component` for React components rendered into jsdom.
All three run on every pull request.

→ [Testing patterns](./docs/guides/testing.md)

---

## Stack choices

Settled before the first line was written, and kept.
The reasoning is recorded here because "why this and not that" is the question a new reader asks first, and because several of these turn up again below as things that are now expensive to undo.

| Concern       | Choice                                                                                                  | Why                                                                                                                |
| ------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Framework     | Next.js (App Router), TypeScript, Tailwind                                                              | Server Components and Server Actions remove the API layer a single-user app does not need                          |
| UI components | [shadcn/ui](https://ui.shadcn.com/) on Radix                                                            | The component source lives in this repository rather than inside a dependency, and Radix carries the accessibility |
| ORM           | [Prisma](https://www.prisma.io/)                                                                        | One schema file for both engines, and a generated client that types every query                                    |
| Database      | SQLite by default, Postgres opt-in                                                                      | SQLite makes a self-host one container with one file to back up; Postgres is there for people already running one  |
| Auth          | Single admin, password from the environment, [iron-session](https://github.com/vvo/iron-session) cookie | The smallest thing that keeps an exposed instance shut, with no user table to migrate away from later              |
| API style     | Server Actions over a service layer                                                                     | Actions for the speed of writing them, the service layer as the seam a REST API would attach to                    |
| Validation    | [Zod](https://zod.dev/) at every entry point                                                            | One definition produces both the runtime check and the TypeScript type                                             |
| Distribution  | GHCR; `:latest` from non-prerelease `v*` tags, `:unstable` from `main`                                  | One moving pointer per channel, published from an immutable tag rather than from a branch                          |
| Licence       | MIT                                                                                                     | Permissive, with the standard no-warranty disclaimer                                                               |

The database choice is the one with teeth: supporting both engines constrains what the schema may use, which is why [the migrations guide](./docs/guides/dual-provider-migrations.md) rather than this table is where the column-type rule lives.

---

## Decisions that would be expensive to reverse

- **Server Actions instead of a REST API.** The service layer is the hedge; the actions are a thin shell over it.
- **No user table.** Multi-user support means introducing identity everywhere at once, not adding a column.
- **Both database engines from day one.** Cheap to maintain now, and it constrains the schema;
  adding Postgres later would have meant a migration history that never existed.
- **Dark-only theming.** A light theme means auditing every colour token, not adding a toggle.
