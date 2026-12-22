# Ledgerline: Personal Finance Dashboard

[![CI](https://github.com/suvith-24/personal-finance-dashboard/actions/workflows/ci.yml/badge.svg)](https://github.com/suvith-24/personal-finance-dashboard/actions/workflows/ci.yml)

Ledgerline is a full-stack personal finance app for tracking income and expenses, seeing where
money goes, staying within monthly budgets and producing monthly reports. It is built with
**Next.js 16**, **React 19**, **TypeScript**, **Tailwind CSS 4**, **Prisma** and **PostgreSQL**.

- **Dashboard**: KPIs with trends, a 12-month income vs. expense chart and spending by category
- **Transactions**: fast search, filters, sorting, pagination and CSV export
- **Budgets**: monthly limits per category with alerts as you approach or pass them
- **Reports**: a printable monthly statement with category breakdowns and CSV downloads
- **Polished UI**: responsive, accessible, with light, dark and system themes

---

## Contents

- [Screenshots](#screenshots)
- [Features](#features)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Environment variables](#environment-variables)
- [Scripts](#scripts)
- [Testing](#testing)
- [Project structure](#project-structure)
- [Architecture](#architecture)
- [Security](#security)
- [Deployment](#deployment)
- [License](#license)

## Screenshots

All screenshots show the seeded demo account.

**Dashboard**: KPIs with trends, the 12-month income vs. expenses chart and spending by category.

![Ledgerline dashboard in light mode](docs/screenshots/dashboard-light.png)

<table>
  <tr>
    <td width="50%" valign="top">
      <b>Dark mode</b><br />
      <img src="docs/screenshots/dashboard-dark.png" alt="Ledgerline dashboard in dark mode" />
    </td>
    <td width="50%" valign="top">
      <b>Transactions</b>: this month's expenses, filtered<br />
      <img src="docs/screenshots/transactions.png" alt="Transactions list filtered to this month's expenses" />
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <b>Budgets</b>: limits, statuses and month-end forecasts<br />
      <img src="docs/screenshots/budgets.png" alt="Budgets page with over-budget, near-limit and on-track categories" />
    </td>
    <td width="50%" valign="top">
      <b>Monthly report</b>: summary, largest expenses and categories<br />
      <img src="docs/screenshots/reports.png" alt="Monthly report comparing December with the same days of November" />
    </td>
  </tr>
</table>

<p align="center">
  <b>On a phone</b><br />
  <img src="docs/screenshots/mobile-dashboard.png" alt="Ledgerline dashboard on a 375-pixel-wide phone screen" width="300" />
</p>

## Features

### Accounts and security

- Registration and sign-in with email and password. Passwords need 8–72 characters with at
  least one letter and one number, and are hashed with bcrypt.
- Stateless, signed sessions (HS256 JWT) stored in an `httpOnly`, `SameSite=Lax` cookie for 7 days.
- Protected routes: signed-out visitors are sent to the sign-in page and returned to where they
  were afterwards. Signed-in users skip the auth pages.
- Repeated sign-in attempts are rate limited (10 per 15 minutes).
- A **"Try the demo"** button signs in to the seeded demo account in one click.

### Transactions and categories

- Add, edit and delete income and expenses in an accessible dialog, with inline validation.
  Amounts accept input such as `1,234.50`.
- **Search** across descriptions, notes and category names, ignoring case.
- **Filter** by type, category and date. Presets: this month, last month, last 3 months, year
  to date and last 12 months, plus a custom range.
- **Sort** by date, amount, description or category. Paging is stable (10, 20 or 50 rows per
  page) and every filter lives in the URL, so a view can be bookmarked and shared.
- Income, expense and net totals for the filtered set, across all pages.
- **Export CSV** of the filtered list (every page, not just the visible one).
- 17 default categories (12 expense, 5 income) with icons and colors. Categories can be created,
  renamed, recolored and deleted. Deleting a category that is in use moves its transactions to
  another category of the same type in one atomic step.

### Dashboard

- KPI tiles for income, expenses, net savings and savings rate, each with a 12-month sparkline
  and the change from the previous period. While a month is in progress it is compared with
  **the same days of last month**, so a partial month is never compared with a whole one.
- A 12-month **income vs. expenses** chart with tooltips on hover and keyboard focus, a legend,
  and a table view of the same data.
- **Spending by category**: the six largest categories plus "Other", each linking to its
  transactions.
- Recent transactions, a budget summary, and navigation between months.

### Budgets and alerts

- A monthly limit for any expense category, with a configurable alert level (50–100%).
- Progress meters with the alert level marked, a month-end forecast at the current pace, and
  clear statuses: **On track**, **Near limit**, **Over budget**. Status is always shown with an
  icon and a label, never by color alone.
- Saving a transaction that pushes a budget past its alert level or its limit shows an alert
  toast immediately. A bell in the header lists every budget that needs attention this month.

### Monthly reports and CSV export

- A **monthly statement** comparing income, expenses, net savings, savings rate, average daily
  spending and transaction count with the previous period.
- Every expense and income category with its count, total and share, and budget usage for
  expense categories; plus the five largest expenses.
- **Print-friendly**: navigation is hidden in print and the report gets a title line.
- **CSV downloads** for the monthly report and for the month's transactions. Files open
  correctly in Excel, Numbers and Google Sheets (UTF-8 with BOM), and text that a spreadsheet
  would run as a formula is neutralised to prevent CSV injection.

### Interface

- Responsive layout, from a 375 px phone (with a slide-out navigation menu) up to wide desktops.
- Light, dark and system themes without a flash on load. Chart colors are validated for contrast
  and color-vision deficiencies in both themes.
- Accessible components built on Radix UI: keyboard support, focus management, labelled
  controls, live toasts, and `aria-busy` while data refreshes.
- Loading skeletons, empty states and helpful error messages throughout.

## Tech stack

| Area       | Technology                                                                            |
| ---------- | ------------------------------------------------------------------------------------- |
| Framework  | [Next.js 16](https://nextjs.org) (App Router, Cache Components, Partial Prerendering) |
| UI         | React 19, Tailwind CSS 4, Radix UI primitives, lucide-react icons, sonner toasts      |
| Language   | TypeScript (strict)                                                                   |
| Database   | PostgreSQL 17 with [Prisma ORM](https://www.prisma.io) 6                              |
| Validation | [Zod 4](https://zod.dev), shared by forms, Server Actions and route handlers          |
| Auth       | `jose` (JWT), `bcryptjs`, HTTP-only cookies                                           |
| Testing    | Vitest 4, Testing Library, jsdom, a real PostgreSQL database for integration tests    |
| Tooling    | ESLint, Prettier (with Tailwind class sorting), GitHub Actions, Docker Compose        |

## Getting started

### Prerequisites

- **Node.js 24 LTS** (see `.nvmrc`; 22.12 is the minimum) and npm
- **Docker**, for the bundled PostgreSQL. Any PostgreSQL 15+ server also works (see below).

### 1. Clone and install

```bash
git clone https://github.com/suvith-24/personal-finance-dashboard.git
cd personal-finance-dashboard
npm install
```

`npm install` also generates the Prisma client.

### 2. Configure the environment

```bash
cp .env.example .env
```

Replace `AUTH_SECRET` in `.env` with a random value of at least 32 characters:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

The database URLs in `.env.example` already match the Docker setup below.

### 3. Start PostgreSQL

```bash
npm run db:up
```

This starts PostgreSQL 17 in Docker on **port 5434** (to avoid clashing with a local server on 5432) and creates two databases: `finance_dashboard` for development and
`finance_dashboard_test` for the integration tests.

<details>
<summary>Using your own PostgreSQL instead</summary>

Create two databases, one for development and one for tests whose name contains `test`. Then
point `DATABASE_URL` and `TEST_DATABASE_URL` in `.env` at them.

</details>

### 4. Create the schema and sample data

```bash
npm run db:deploy   # apply the migrations
npm run db:seed     # create the demo account with a year of sample data
```

The seed creates a demo user with 12 months of realistic income and spending, the default
categories and six budgets. You can run it again at any time to reset the demo account.

### 5. Run the app

```bash
npm run dev
```

Open <http://localhost:3000> and either create an account or sign in with the demo account:

| Email              | Password    |
| ------------------ | ----------- |
| `demo@example.com` | `Demo1234!` |

## Environment variables

| Variable            | Required        | Description                                                                                                            |
| ------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`      | Yes             | PostgreSQL connection string used by the app and the Prisma CLI.                                                       |
| `AUTH_SECRET`       | Yes             | Secret that signs session tokens. At least 32 random characters. Changing it signs everyone out.                       |
| `TEST_DATABASE_URL` | For integration | A **separate** database for the integration tests. Its name must contain `test`; its data is deleted during test runs. |

## Scripts

| Command                     | Description                                                        |
| --------------------------- | ------------------------------------------------------------------ |
| `npm run dev`               | Start the development server                                       |
| `npm run build`             | Create a production build                                          |
| `npm start`                 | Serve the production build                                         |
| `npm run lint`              | Lint with ESLint (`lint:fix` to fix what it can)                   |
| `npm run typecheck`         | Generate route types and type-check with `tsc`                     |
| `npm run format`            | Format with Prettier (`format:check` to verify only)               |
| `npm test`                  | Unit and component tests                                           |
| `npm run test:watch`        | Unit and component tests in watch mode                             |
| `npm run test:coverage`     | Unit and component tests with a coverage report                    |
| `npm run test:integration`  | Integration tests against `TEST_DATABASE_URL`                      |
| `npm run test:all`          | Every test project                                                 |
| `npm run check`             | Lint, type-check and unit tests, as run before each commit         |
| `npm run db:up` / `db:down` | Start or stop the PostgreSQL container (data is kept in a volume)  |
| `npm run db:migrate`        | Create and apply a migration after changing `prisma/schema.prisma` |
| `npm run db:deploy`         | Apply pending migrations                                           |
| `npm run db:seed`           | Recreate the demo account and its sample data                      |
| `npm run db:reset`          | Drop the development database, re-run migrations and seed          |
| `npm run db:studio`         | Browse the data in Prisma Studio                                   |

## Testing

Tests are split into three Vitest projects:

| Project       | Runs                       | Covers                                                                                                                                               |
| ------------- | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `unit`        | Node                       | Domain logic (money, dates, analytics, budgets, CSV), validation, sessions, redirects, services, actions and route handlers with the database mocked |
| `components`  | jsdom + Testing Library    | Forms, dialogs, tables, charts, budget and report components, checked by role and accessible name                                                    |
| `integration` | Node + **real PostgreSQL** | Services, Server Actions and the CSV routes end to end: queries, constraints, aggregation SQL, ownership checks                                      |

```bash
npm test                    # unit + components
npm run test:integration    # needs PostgreSQL and TEST_DATABASE_URL
npm run test:all            # everything
```

The integration suite applies pending migrations to the test database once, then empties its
tables before every test. As a safeguard it refuses to run against a database whose name does
not contain `test`.

Every push and pull request runs the full suite on
[GitHub Actions](.github/workflows/ci.yml): lint, type-check, format check, unit and component
tests, a production build, and the integration tests against a PostgreSQL 17 service container.

## Project structure

```text
├── .github/workflows/      CI pipeline
├── docker/                 PostgreSQL init script (creates the test database)
├── docs/                   Architecture notes and screenshots
├── prisma/
│   ├── schema.prisma       Data model
│   ├── migrations/         SQL migrations
│   ├── seed.ts             Demo account seed
│   └── demo-data.ts        Deterministic sample-data generator
├── src/
│   ├── app/
│   │   ├── (auth)/         Sign-in and registration pages
│   │   ├── (app)/          Signed-in app: dashboard, transactions, budgets, reports, settings
│   │   ├── api/export/     CSV export route handlers
│   │   └── page.tsx        Landing page
│   ├── components/
│   │   ├── ui/             Design-system primitives (button, dialog, table, ...)
│   │   ├── charts/         Chart card, income/expense chart, sparkline
│   │   └── ...             Feature components (dashboard, transactions, budgets, reports, ...)
│   ├── config/             Default categories, palette, currencies, demo account
│   ├── lib/                Framework-free domain logic and validation schemas
│   ├── server/
│   │   ├── auth/           Sessions, data access layer, rate limiting, redirects
│   │   ├── actions/        Server Actions (validate → service → revalidate)
│   │   └── services/       Database access, always scoped to the signed-in user
│   ├── types/              Shared types
│   └── proxy.ts            Route protection (Next.js middleware)
└── tests/
    ├── unit/               Unit and component tests
    └── integration/        Database-backed tests, fixtures and setup
```

## Architecture

A short summary. [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) covers the design in more depth.

- **Layers.** Pages are React Server Components that read data through **services**
  (`src/server/services`). Mutations go through **Server Actions**, which validate input with
  Zod, call a service, and revalidate the app. Domain rules such as money, dates, analytics,
  budgets and CSV live in framework-free modules in `src/lib`, which are fully unit tested.
- **Authorization next to the data.** The proxy only redirects signed-out visitors. Every
  service call is scoped by the user id from the verified session, so another user's id
  simply matches nothing.
- **Rendering.** Cache Components and Partial Prerendering serve a static shell instantly and
  stream personalised data into `Suspense` boundaries with matching skeletons.
- **Money and dates.** Amounts are integer cents (no floating-point errors). Dates are stored as
  calendar `date`s and handled in UTC, so totals never shift with the server's time zone.
- **Aggregation in the database.** Monthly totals, category breakdowns and budget usage are
  computed with `GROUP BY` queries, so the cost does not grow with the number of transactions
  sent to the server.

## Security

- Passwords are hashed with bcrypt. Sign-in takes the same time whether or not an email is
  registered, and attempts are rate limited.
- Sessions are signed JWTs in `httpOnly` cookies (`Secure` in production), checked with issuer,
  audience and expiry.
- All input is validated on the server with Zod. Every query is scoped to the signed-in user,
  and domain errors return safe, user-facing messages.
- Exports require a session, are never cached (`Cache-Control: private, no-store`), and
  neutralise spreadsheet formulas.
- Security headers on every response: `X-Content-Type-Options`, `X-Frame-Options: DENY`,
  `Referrer-Policy` and `Permissions-Policy`.

## Deployment

Ledgerline runs on any platform that hosts Next.js (for example Vercel, Render, Railway or a
Docker host), with a managed PostgreSQL database.

1. Set `DATABASE_URL` and a strong, unique `AUTH_SECRET` in the host's environment.
2. Apply migrations on each release: `npm run db:deploy`.
3. Build and start: `npm run build && npm start` (most hosts do this for you).
4. Optionally seed the demo account with `npm run db:seed`.

Before running several instances, keep in mind:

- The sign-in rate limiter keeps its state in memory. With several instances or serverless
  functions, back it with a shared store such as Redis.
- A Content Security Policy is not set by default, because Next.js inline scripts need a
  nonce-based policy configured for each deployment.

## License

Released under the [MIT License](LICENSE).
