# XTB Investments Tracker

A local app for viewing your own XTB investments (IKE and IKZE accounts, PLN) based on XLSX files exported from xStation. Details and schedule: [PLAN.md](PLAN.md), ideas for later: [IDEAS.md](IDEAS.md). The UI is in Polish by default and can be switched to English with the language selector in the header (the choice is kept in `localStorage`). Translations live in `src/i18n/messages` and are powered by `next-intl`; `pnpm i18n:check` verifies that both languages have the same keys.

## How it works

1. **Import** (`/import`): upload XLSX files from xStation (one file per account: IKE, IKZE, main account), all at once if you like; several files are approved together, all or none. The app shows a preview of new records only, warnings, and checks of the totals stated in the file. Nothing is written to the database until you confirm the import. Records already in the database are never modified, so uploading the same file again yields 0 new records. A closed IKE/IKZE account whose file you do not have is still counted in the totals, from the transfers on the main account. An import can be deleted from the history on the same page, newest first for each account.
2. **Dashboard** (`/`): total deposited, portfolio value, profit or loss in PLN and percent, and an "as of" date (the date of the latest export). Below them are the open positions: what you hold now, largest first, with the unrealized profit or loss.
3. **Investments** are cycles: a row groups all transactions of one instrument on one account, from the first purchase until the full sale. Buying again after a full sale starts a new cycle. Cycle result = value − invested + dividends + commissions and fees. Clicking a row opens the details: transactions with buy and sell prices, and dividends.
4. The list has a status filter (all, open, closed), live search (750 ms after the last keystroke), and pagination of 15/30/50/100 rows (default 15). The view state lives in the URL, so a refresh does not lose it and the link can be saved.
5. **Dividends** (`/dividends`): totals by month and by year, and the companies that paid the most, for the account chosen in the header. Amounts are the XTB `Dividend` operations; tax booked separately is not deducted.

Taxes (IKE and IKZE) are never shown and never included in the result. The price currency in the details is inferred from the instrument symbol because the XTB file does not provide it. The app has no login and is meant to be run locally.

## Requirements

- Node.js 24 (`.nvmrc`): `nvm install && nvm use`
- pnpm 12 (`corepack enable`). The project blocks installation with npm and yarn.
- A Neon account (PostgreSQL) and the Neon CLI: `npm i -g neon@latest`

## Getting started

```sh
pnpm install
neon env pull     # writes DATABASE_URL and DATABASE_URL_UNPOOLED to .env (or fill them in by hand, see .env.example)
pnpm db:migrate   # database schema
pnpm dev
```

The app runs at http://localhost:3000.

## Scripts

| Script                  | Description                                                                         |
| ----------------------- | ----------------------------------------------------------------------------------- |
| `pnpm dev`              | development server (Turbopack)                                                      |
| `pnpm build`            | production build                                                                    |
| `pnpm start`            | run the production build                                                            |
| `pnpm test`             | unit tests (Vitest, `*.test.ts` next to the code); `pnpm test:watch` for watch mode |
| `pnpm lint`             | oxlint                                                                              |
| `pnpm lint:fix`         | oxlint with automatic fixes                                                         |
| `pnpm format`           | oxfmt (writes changes)                                                              |
| `pnpm format:check`     | oxfmt (check only)                                                                  |
| `pnpm typecheck`        | generates route types and runs `tsc --noEmit`                                       |
| `pnpm db:generate`      | new migration from changes in `src/lib/db/schema.ts`                                |
| `pnpm db:migrate`       | apply migrations                                                                    |
| `pnpm db:studio`        | Drizzle Studio (database browser)                                                   |
| `pnpm xtb:verify`       | verify the parser on the files in `sample-data/`                                    |
| `pnpm import:verify`    | verify the import flow on a test database (see below)                               |
| `pnpm portfolio:verify` | verify the portfolio logic (cycles, KPIs, queries) on a test database               |

## Stack

Next.js 16 (App Router, Server Actions, Cache Components), React 19, TypeScript 7, Tailwind CSS 4, shadcn/ui (`base-nova` style), oxlint and oxfmt, PostgreSQL on Neon with Drizzle ORM.

## Local data

The files in `sample-data/` contain real financial data and are ignored by git. Do not commit them.

## shadcn components

The files in `src/components/ui` are generated (`pnpm dlx shadcn@latest add <component>`) and excluded from oxlint and oxfmt.

## Database

The app runs on Neon Postgres (project linked by `neon init`, config in `neon.ts`, branch pointer in `.neon`). `neon env pull` writes the connection strings to `.env`:

- `DATABASE_URL` is the pooled endpoint (PgBouncer, transaction mode). The app uses it, with `prepare: false` in `src/lib/db/client.ts`.
- `DATABASE_URL_UNPOOLED` is the direct endpoint. `pnpm db:migrate` uses it (see `drizzle.config.ts`). A `DATABASE_URL` passed on the command line still takes priority, which is how the `_test` database below is selected.

## Verifying the import and the portfolio

`pnpm import:verify` and `pnpm portfolio:verify` write data, so they only run against a database whose name ends with `_test`. Create such a database (for example a separate Neon database or branch), then point the commands at its direct connection string:

```sh
DATABASE_URL=<test database URL> pnpm db:migrate
DATABASE_URL=<test database URL> pnpm import:verify
DATABASE_URL=<test database URL> pnpm portfolio:verify
```

The scripts use the files in `sample-data/` and clear the test database before every run.
