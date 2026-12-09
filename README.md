# XTB Investments Tracker

A local app for viewing your own XTB investments (IKE and IKZE accounts, PLN) based on XLSX files exported from xStation. Details and schedule: [PLAN.md](PLAN.md), ideas for later: [IDEAS.md](IDEAS.md). The UI is in Polish by default and can be switched to English with the language selector in the header (the choice is kept in `localStorage`). Translations live in `src/i18n/messages` and are powered by `next-intl`; `pnpm i18n:check` verifies that both languages have the same keys.

## How it works

1. **Import** (`/import`): upload an XLSX file from xStation (one file per account: IKE, IKZE, main account). The app shows a preview of new records only, warnings, and checks of the totals stated in the file. Nothing is written to the database until you confirm the import. Records already in the database are never modified, so uploading the same file again yields 0 new records.
2. **Dashboard** (`/`): total deposited, portfolio value, profit or loss in PLN and percent, and an "as of" date (the date of the latest export). The list of investments is below.
3. **Investments** are cycles: a row groups all transactions of one instrument on one account, from the first purchase until the full sale. Buying again after a full sale starts a new cycle. Cycle result = value − invested + dividends + commissions and fees. Clicking a row opens the details: transactions with buy and sell prices, and dividends.
4. The list has a status filter (all, open, closed), live search (750 ms after the last keystroke), and pagination of 15/30/50/100 rows (default 15). The view state lives in the URL, so a refresh does not lose it and the link can be saved.

Taxes (IKE and IKZE) are never shown and never included in the result. The price currency in the details is inferred from the instrument symbol because the XTB file does not provide it. The app has no login and is meant to be run locally.

## Requirements

- Node.js 24 (`.nvmrc`): `nvm install && nvm use`
- pnpm 12 (`corepack enable`). The project blocks installation with npm and yarn.
- Docker (PostgreSQL in a container)

## Getting started

```sh
pnpm install
cp .env.example .env
pnpm db:up        # PostgreSQL in Docker (port 5433)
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
| `pnpm db:up`            | start the PostgreSQL container (waits for the healthcheck)                          |
| `pnpm db:down`          | stop the container (data stays in the volume)                                       |
| `pnpm db:generate`      | new migration from changes in `src/lib/db/schema.ts`                                |
| `pnpm db:migrate`       | apply migrations                                                                    |
| `pnpm db:studio`        | Drizzle Studio (database browser)                                                   |
| `pnpm xtb:verify`       | verify the parser on the files in `sample-data/`                                    |
| `pnpm import:verify`    | verify the import flow on a test database (see below)                               |
| `pnpm portfolio:verify` | verify the portfolio logic (cycles, KPIs, queries) on a test database               |

## Stack

Next.js 16 (App Router, Server Actions, Cache Components), React 19, TypeScript 7, Tailwind CSS 4, shadcn/ui (`base-nova` style), oxlint and oxfmt, PostgreSQL 19 in Docker with Drizzle ORM.

## Local data

The files in `sample-data/` contain real financial data and are ignored by git. Do not commit them.

## shadcn components

The files in `src/components/ui` are generated (`pnpm dlx shadcn@latest add <component>`) and excluded from oxlint and oxfmt.

## Database

The only container is PostgreSQL (`docker-compose.yml`). Data lives in the named volume `xtb-tracker-pgdata`, so it survives `pnpm db:down`. To wipe the database completely: `docker compose down -v`.

The container listens on `127.0.0.1:5433` instead of 5432 so it does not clash with a local Postgres (e.g. Postgres.app). You can change the port in `.env` (`POSTGRES_PORT` and `DATABASE_URL`).

## Verifying the import and the portfolio

`pnpm import:verify` and `pnpm portfolio:verify` write data, so they only run against a database whose name ends with `_test`. Create it in the same container:

```sh
docker exec xtb-tracker-db psql -U xtb -d postgres -c "create database xtb_tracker_test"
DATABASE_URL=postgres://xtb:xtb@localhost:5433/xtb_tracker_test pnpm db:migrate
DATABASE_URL=postgres://xtb:xtb@localhost:5433/xtb_tracker_test pnpm import:verify
DATABASE_URL=postgres://xtb:xtb@localhost:5433/xtb_tracker_test pnpm portfolio:verify
```

The scripts use the files in `sample-data/` and clear the test database before every run.
