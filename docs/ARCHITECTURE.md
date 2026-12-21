# Architecture

This document explains how Ledgerline is put together and why. For setup and a feature tour, see
the [README](../README.md).

## Goals

1. **Correct numbers.** Money and dates must never drift through floating-point maths or time zones.
2. **Secure by construction.** One user's data must be impossible to reach from another account,
   however a request is crafted.
3. **Fast, without a client data layer.** Pages render on the server, stream their data, and stay
   fresh after every change, without a client-side cache to keep in sync.
4. **Easy to change.** Domain rules live in small, framework-free modules with thorough tests.

## Request flow

```mermaid
flowchart LR
    Browser -->|"page request"| Proxy["proxy.ts<br/>(optimistic cookie check)"]
    Proxy -->|"no valid session"| Login["/login?next=…"]
    Proxy --> Page["Server Component page<br/>(static shell)"]
    Page -->|"inside Suspense"| DAL["Data Access Layer<br/>getCurrentUser()"]
    DAL --> Services["Services<br/>(scoped by userId)"]
    Services --> Prisma["Prisma"] --> DB[("PostgreSQL")]

    Browser -->|"form submit"| Action["Server Action"]
    Action -->|"requireUserId() + Zod"| Services
    Action -->|"revalidateApp()"| Page

    Browser -->|"CSV download"| Route["Route handler<br/>/api/export/*"]
    Route -->|"getSessionUser()"| Services
```

- **Reads.** A page is a Server Component. Its static parts (headings, layout, skeletons) are
  prerendered. Everything personal is read inside a `Suspense` boundary and streamed in.
- **Writes.** Client forms call Server Actions. An action gets the user id from the verified
  session, validates the form with Zod, calls a service, and invalidates the signed-in app with
  `revalidatePath("/(app)", "layout")`, so every page shows the change on its next render.
- **Exports.** Route handlers under `/api/export` check the session themselves (the proxy does not
  cover `/api`) and stream CSV.

## Layers

| Layer          | Location              | Responsibility                                                                  | May import              |
| -------------- | --------------------- | ------------------------------------------------------------------------------- | ----------------------- |
| Routes         | `src/app`             | Pages, layouts, route handlers; composition only                                | everything below        |
| Components     | `src/components`      | UI. `ui/` holds design-system primitives; other folders hold feature components | `lib`, `types`, actions |
| Server Actions | `src/server/actions`  | Validate input, call services, map errors to form state, revalidate             | services, auth, `lib`   |
| Auth           | `src/server/auth`     | Sessions, Data Access Layer, rate limiting, redirect rules                      | `lib`, Prisma client    |
| Services       | `src/server/services` | All database access, always filtered by the owner's id                          | Prisma client, `lib`    |
| Domain         | `src/lib`             | Money, dates, analytics, budgets, CSV, validation schemas: pure functions       | nothing app-specific    |
| Config         | `src/config`          | Default categories, chart palette, currencies, demo account                     | -                       |

Server-only modules import `server-only`, so importing one into a Client Component fails the build.

## Data model

```mermaid
erDiagram
    User ||--o{ Category : owns
    User ||--o{ Transaction : owns
    User ||--o{ Budget : owns
    Category ||--o{ Transaction : classifies
    Category ||--o| Budget : "limited by"

    User {
        string id PK
        string email UK
        string passwordHash
        char3 currency
    }
    Category {
        string id PK
        string userId FK
        enum type "INCOME | EXPENSE"
        string name "unique per user and type"
        string color
        string icon
    }
    Transaction {
        string id PK
        string userId FK
        string categoryId FK
        enum type
        int amountCents "always positive"
        date date "calendar date"
        string description
        string notes "nullable"
    }
    Budget {
        string id PK
        string userId FK
        string categoryId "FK, unique"
        int amountCents "monthly limit"
        smallint alertThreshold "percent"
    }
```

Decisions:

- **Integer cents.** Amounts are stored and summed as integers. Only formatting converts to
  units, using `Intl.NumberFormat` with the user's currency. A transaction's direction comes
  from `type`, so amounts are always positive and charts never deal with signs.
- **Calendar dates.** `date` is a PostgreSQL `date`, handled in UTC. Clients send and receive
  `YYYY-MM-DD` strings, so a transaction on the 1st stays on the 1st in every time zone.
- **Referential integrity.**
  - Deleting a user cascades to everything the user owns.
  - Deleting a category also removes its budget.
  - A category that still has transactions cannot be deleted. The foreign key uses
    `NO ACTION` rather than `RESTRICT`, so the user-level cascade still works. The service moves
    the transactions to another category in the same database transaction before deleting.
- **Indexes** match the main queries: `(userId, date desc)` for the list,
  `(userId, type, date)` for totals, and `(categoryId, date)` for budgets.

## Authentication and authorization

- **Sessions** are HS256-signed JWTs created with `jose`, carrying issuer, audience and a
  7-day expiry. They are stored in an `httpOnly`, `SameSite=Lax` cookie, `Secure` in
  production. They are stateless: signing out deletes the cookie, and rotating `AUTH_SECRET`
  invalidates every session.
- **Two checks, on purpose.**
  - `proxy.ts` verifies the cookie signature, without touching the database, so it can redirect
    signed-out visitors before any rendering. It also keeps signed-in users away from the
    sign-in pages and clears tampered or expired cookies.
  - The **Data Access Layer** (`src/server/auth/dal.ts`) is the real gate. `getCurrentUser()`
    for pages, `requireUserId()` for actions and `getSessionUser()` for route handlers verify
    the session again, next to the data.
- **Scoping.** Every service takes a `userId` and puts it in its `where` clause. Updates and
  deletes use `updateMany` or `deleteMany` with `{ id, userId }`, so another user's id matches
  nothing and returns "not found". When a request refers to a category, the service checks that
  the user owns it and that its type matches the transaction.
- **Passwords** are hashed with bcrypt. Sign-in always performs exactly one hash comparison,
  against a dummy hash for unknown emails, so response time does not reveal which emails are
  registered. Sign-in attempts are rate limited per client address and email, with in-memory
  state (see _Trade-offs_).

## Rendering and caching

The app uses Next.js **Cache Components** with **Partial Prerendering**:

- Reads of cookies, search params or the database happen inside `Suspense` boundaries, each with
  a skeleton of the same shape, so the layout does not jump when data arrives.
- Code that reads the current time after request data marks the boundary with `io()`, so it
  always runs at request time and never in a prerender.
- `React.cache` memoizes per request the reads that several components need:
  `getCurrentUser`, `listCategoryOptions` and `listBudgetsWithSpending`. For example, the
  header's alert bell and the budgets page share one query.
- After a mutation, `revalidateApp()` invalidates the whole signed-in area. Transactions feed
  every page (dashboard, budgets, reports), so precise per-page tags would add complexity for
  little gain.
- Filter, sort, page and month state lives in the URL. Links stay shareable, the browser's
  back button works, and Server Components read the state directly from `searchParams`.

## Domain logic

All of these are pure functions in `src/lib`, so they are unit tested without a database:

- **Periods** (`analytics.ts`). A finished month is compared with the whole previous month. The
  current month covers the 1st through today and is compared with the same days of last month
  (shorter months are clamped), so mid-month figures are never set against a full month.
- **Category ranking.** The six largest categories are shown and the rest fold into "Other".
  A single leftover category is shown by name instead.
- **Budgets** (`budgets.ts`). A budget's status is `on-track`, `warning` (at or past its
  alert threshold) or `exceeded` (over the limit). After each save, `detectBudgetAlert`
  compares the status before and after the change and raises an alert only when it gets worse,
  so the same warning is not repeated on every purchase. The month-end forecast extrapolates
  the daily pace once at least five days have passed.
- **Money and dates** (`money.ts`, `dates.ts`) parse user input such as `1,234.50` into
  cents, format currencies, and do all month arithmetic in UTC.
- **CSV** (`csv.ts`) quotes fields per RFC 4180, uses CRLF line endings, and prefixes text that
  starts with `= + - @`, a tab or a carriage return with an apostrophe, so spreadsheets don't
  run it as a formula. Plain numbers stay numeric.

Aggregation happens in PostgreSQL: Prisma `groupBy` for totals, and one raw SQL query for the
12-month series (`to_char(date, 'YYYY-MM')` grouping). Only summary rows reach the server.

## Forms and errors

- Zod schemas in `src/lib/validations` are the single source of truth. Server Actions use them
  to validate, and their output types become the service input types.
- Actions return a `FormState`: `{ status, message?, fieldErrors?, values? }`. Forms echo the
  submitted values, so a failed submission keeps the user's input.
- Services throw **domain errors**: `ValidationError`, `ConflictError`, `NotFoundError`. A
  domain error can name the form field it belongs to. `actionErrorState()` turns these into
  field or form messages. Any other error is logged on the server and replaced with a generic
  message, so internal details never reach the browser.
- Database uniqueness violations (Prisma `P2002`) become friendly conflicts, for example
  "Groceries already has a budget."

## User interface and data visualization

- Design tokens (CSS variables) drive both themes. Tailwind's `dark` variant follows a class set
  by `next-themes`, which supports light, dark and system modes without a flash on load.
- Chart colors use a fixed categorical palette, validated for contrast and color-vision
  deficiencies on both theme surfaces. Income and expenses keep the same two hues everywhere.
  Status colors (success, warning, destructive) are reserved for states and always come with an
  icon and a text label.
- Every chart has a **table view** of the same data, tooltips that also open on keyboard focus,
  and a legend when there is more than one series. Charts are plain SVG and HTML, with no
  charting library to ship.
- Interactive primitives come from Radix UI (dialogs, menus, selects), so focus management and
  keyboard support are built in.

## Testing strategy

| Level       | What it proves                                                                                                     | Speed |
| ----------- | ------------------------------------------------------------------------------------------------------------------ | ----- |
| Unit        | Domain rules, validation, sessions, redirects, and the service, action and route logic with the database mocked    | Fast  |
| Component   | UI behaviour through roles and accessible names, as a user or screen reader finds it                               | Fast  |
| Integration | Real queries against PostgreSQL: constraints, aggregation SQL, ownership checks, actions and CSV routes end to end | ~30 s |

The integration suite lives in its own Vitest project:

- It applies migrations with `prisma migrate deploy`, empties all tables before each test, and
  runs files one at a time against a shared database.
- `tests/integration/test-database.ts` refuses any database whose name lacks `test`, so a wrong
  environment variable can never wipe real data.
- Only request-bound APIs are stubbed: the session, and `revalidatePath`.

CI ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml)) runs lint, type-check, the format
check, unit and component tests and a production build in one job, and the integration suite
against a PostgreSQL 17 service container in a parallel job.

## Trade-offs and possible next steps

- **Rate limiting in memory.** This is right for a single instance. Serverless or multi-instance
  deployments should implement the same `RateLimiter` interface on Redis or a similar store.
- **Stateless sessions** cannot be revoked one at a time before they expire. A session table, or
  a per-user token version checked in the DAL, would add revocation.
- **Content Security Policy.** A nonce-based CSP should be configured per deployment.
- **Feature ideas:** recurring transactions, CSV import, multi-currency accounts with exchange
  rates, and saved report filters.
