# XTB Investments Tracker — plan

An app for viewing your own XTB investments (IKE and IKZE accounts, PLN currency). The data source is an XLSX file exported from xStation. No login, run locally.

## 1. Decisions

| Topic                   | Decision                                                                                                                                                                                                                                                                                                                        |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Input file              | XLSX from xStation, **one file per account** (3 sheets: `Closed Positions`, `Cash Operations`, `Open Positions`). The format is described in section 4, established on three real files from `sample-data/` (a folder in `.gitignore`).                                                                                         |
| Current value           | From the file: the value of open positions from the `Open Positions` sheet (in PLN, at the moment of export) plus cash computed from cash operations. The file contains no balance or equity. The UI always shows the export date.                                                                                              |
| Accounts and currencies | Everything in PLN. Three accounts: **IKE**, **IKZE** and the main account **My Trades**, which is pass-through (an external deposit, then a transfer to IKE/IKZE). Each has its own file. An account is recognized by the number from the `Closed Positions`/`Cash Operations` sheets. Data is summed (with an account filter). |
| Grouping                | **Cycles per instrument.** A cycle lasts from the first purchase until I no longer hold any share. Buying the same company again opens a new cycle, i.e. a new row.                                                                                                                                                             |
| Profit/loss             | Price change + dividends + fees (e.g. SEC fee). **Taxes are not included or shown** (IKE/IKZE). Tax operations are stored in the database but hidden in the UI. Interest on free funds counts only toward the whole portfolio's result.                                                                                         |
| ORM                     | Drizzle ORM + the `postgres` driver (postgres.js).                                                                                                                                                                                                                                                                              |
| Package manager         | **pnpm only.** We do not use `npm` or `npx` (rules in section 2.1).                                                                                                                                                                                                                                                             |
| Language                | The UI is in Polish by default and switchable to English (header selector, choice kept in a cookie so the server renders in it, translations in `src/i18n/messages/{pl,en}.json` via `next-intl`). Code, comments, documentation and database names are in English.                                                             |
| Tests                   | Out of the MVP scope, described in `IDEAS.md`.                                                                                                                                                                                                                                                                                  |

## 2. Stack and versions

Versions in the npm registry as of 2026-12-09. We install `@latest` via pnpm, and `pnpm-lock.yaml` pins the exact versions.

| Tool                      | Version                                | Notes                                                                                                                                                                                   |
| ------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Node.js                   | 24 (`.nvmrc`: `24`, installed 24.22.1) | Next 16 requires ≥ 20.9. The version is enforced by `.nvmrc`, `engines` (`>=24`) and `engine-strict`. The default Node in the terminal is still 18.20, so run `nvm use` before working. |
| pnpm                      | 12.28                                  | Installed via `corepack enable`, and the version is pinned by the `packageManager` field in `package.json`.                                                                             |
| Next.js                   | 16.5                                   | App Router, Turbopack, Server Actions, Cache Components (`"use cache"`, `cacheTag`).                                                                                                    |
| React                     | 19.3                                   |                                                                                                                                                                                         |
| TypeScript                | 7.0                                    | Risk: if `next build` does not support TS 7 (the new native compiler), we pin the latest supported 6.x or 5.x version and note it in the README.                                        |
| Tailwind CSS              | 4.3                                    | Configured by `shadcn init`.                                                                                                                                                            |
| shadcn/ui                 | CLI 4.24                               | Components: button, card, table, alert-dialog, badge, input, select, tabs, toggle-group, pagination, skeleton, sonner, tooltip, separator, alert.                                       |
| @tanstack/react-table     | 9.3                                    | Only for rendering columns. Pagination, sorting and filtering happen on the server.                                                                                                     |
| Drizzle ORM / drizzle-kit | 0.45 / 0.31                            | Migrations generated into `drizzle/`.                                                                                                                                                   |
| postgres (postgres.js)    | 4.3                                    |                                                                                                                                                                                         |
| PostgreSQL                | Neon (pooled + direct endpoints)       | Hosted; no local containers (the earlier Docker setup was removed).                                                                                                                     |
| exceljs                   | 4.4                                    | XLSX parsing. The `xlsx` package from npm is abandoned (0.18.5), so we do not use it.                                                                                                   |
| zod                       | 4.6                                    | Validation of rows from the file and of env.                                                                                                                                            |
| decimal.js                | latest                                 | Arithmetic on amounts without float errors. Amounts in the database are `numeric`.                                                                                                      |
| nuqs                      | latest                                 | Table state in the URL (`?q=&status=&page=&size=`).                                                                                                                                     |
| next-themes               | latest                                 | Light and dark mode.                                                                                                                                                                    |
| oxlint / oxfmt            | 1.97 / 0.82                            | Instead of ESLint and Prettier.                                                                                                                                                         |

### 2.1 pnpm as the only package manager

| Instead of                             | We use                                                                |
| -------------------------------------- | --------------------------------------------------------------------- |
| `npm install`                          | `pnpm install`                                                        |
| `npm install <pkg>` / `npm i -D <pkg>` | `pnpm add <pkg>` / `pnpm add -D <pkg>`                                |
| `npm run <script>`                     | `pnpm <script>`                                                       |
| `npx <tool>`                           | `pnpm dlx <tool>` (one-off) or `pnpm exec <tool>` (installed locally) |
| `npm create next-app`                  | `pnpm create next-app@latest`                                         |
| `npx shadcn add …`                     | `pnpm dlx shadcn@latest add …`                                        |
| `npx drizzle-kit …`                    | `pnpm db:*` (scripts) or `pnpm exec drizzle-kit …`                    |

Enforcing the rule in the repository:

- the `"packageManager": "pnpm@<version>"` field in `package.json`, which together with corepack enforces the right pnpm version,
- the `"preinstall": "node scripts/require-pnpm.mjs"` script, which checks `npm_config_user_agent` and blocks `npm install` and `yarn` (without `npx` and without downloading anything),
- `"engines": { "node": ">=24", "pnpm": ">=12" }` and `engine-strict=true` in `.npmrc`,
- the repository holds only `pnpm-lock.yaml`, while `package-lock.json` and `yarn.lock` are in `.gitignore`,
- `pnpm-workspace.yaml` with the `allowBuilds` option (pnpm 12) listing which packages may run install scripts; currently `sharp` and `unrs-resolver` are disabled because they are not needed,
- the README and all commands in the documentation use only pnpm.

## 3. Architecture

```
Browser
  │  (form + File)            (RSC render)
  ▼                           ▲
Server Actions ──────────► Server Components ── read ──┐
  uploadImport                 dashboard, preview        │
  confirmImport                                          ▼
  rejectImport ───── Drizzle ────────────────────► PostgreSQL (Neon)
        │
        └─ lib/xtb/parser (exceljs) → normalize → dedup
```

- **Writes** happen only through Server Actions: upload, approving and rejecting an import.
- **Reads** happen in Server Components, which query the database directly through Drizzle. We need no API or additional backend.
- **Cycles and metrics** are computed in TypeScript on read. There is little data (hundreds or thousands of rows), so it is not worth materializing. The result is cached via `"use cache"` and `cacheTag("portfolio")`, and approving an import invalidates it (`updateTag`).
- Server Actions accept requests up to 1 MB by default, so we set `experimental.serverActions.bodySizeLimit = "10mb"`.

### Directory structure

```
src/
  app/
    layout.tsx                 # header, navigation, ThemeProvider, Toaster
    page.tsx                   # Dashboard: KPIs, results
    investments/page.tsx       # Investments list (search, filters, sorting, pagination)
    investments/[accountId]/[ticker]/[cycle]/page.tsx  # one cycle with its transactions
    dividends/page.tsx         # dividends by month and year, and by company
    import/page.tsx            # file selection
    import/[id]/page.tsx       # import preview (approve / reject)
    import/batch/page.tsx      # preview of several files, approved with one button
  actions/
    import.ts                  # uploadImport, confirmImports, rejectImports, deleteImport
  components/
    ui/                        # shadcn (generated)
    dashboard/kpi-cards.tsx
    dashboard/investments-table.tsx
    dashboard/investments-toolbar.tsx   # search + status filter
    dashboard/cycle-details.tsx         # a cycle's page with transactions
    dashboard/table-pagination.tsx
    import/file-dropzone.tsx
    import/preview-tables.tsx
    common/money.tsx, pl-value.tsx      # amount formatting / coloring profit and loss
  lib/
    db/schema.ts, db/client.ts
    xtb/parser.ts              # XLSX → raw rows (sheet and header detection)
    xtb/normalize.ts           # raw rows → domain types (zod)
    xtb/dedup.ts               # deduplication keys + comparison with the database
    portfolio/cycles.ts        # building cycles per instrument
    portfolio/metrics.ts       # KPIs, cycle profit/loss
    portfolio/query.ts         # filter, sort, pagination, search
    format.ts                  # Intl pl-PL (PLN, %, dates)
    env.ts
drizzle/                       # SQL migrations
neon.ts                        # Neon project config
.env.example
```

## 4. XTB file format and parser

This section is based on an analysis of three real files (`IKE_<number>_<from>_<to>.xlsx`, `IKZE_…`, `PLN_…` from the main “My Trades” account). The file is in English, contains one account and three sheets.

### 4.1 What is in the file

| Sheet              | Header (rows 1-4)                                                                                                     | Table                                    | Total row at the end                             |
| ------------------ | --------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------------------------ |
| `Closed Positions` | `Account number`, `Date from (UTC)`, `Date to (UTC)`                                                                  | from row 5, one row per **each closing** | `Instrument = "Profit/loss"` with the profit sum |
| `Cash Operations`  | as above                                                                                                              | from row 5                               | `Type = "Total"` with the sum of all operations  |
| `Open Positions`   | `Account number`, `Data as of report generated` (export time), and below a metrics block `Open position value/profit` | from row 9                               | none                                             |

Columns:

- **Closed Positions:** `Instrument, Ticker, Category, Type, Volume, Open Price, Open Time (UTC), Close Price, Close Time (UTC), Product, Profit/Loss, Gross Profit, Purchase Value, Sale Value, Commission, Open/Close Conversion Rate, Position ID, Comment` (among others the empty `Stop Loss`, `Margin`, `Swap`, `Rollover`).
- **Cash Operations:** `Type, Instrument, Ticker, Category, Time, Amount, ID, Comment, Product, Position ID`.
- **Open Positions:** `Product, Instrument/Position, Ticker, Category, Type, Volume, Value, Current price, Open price, Open time (UTC), Net Profit %, Net Profit, Gross Profit, …`.

### 4.2 Findings that differ from the original assumptions

1. **No balance or equity in the file.** The portfolio value has to be computed: cash (the sum of all of the account's cash operations) + the value of open positions (section 7).
2. **All amounts are already in PLN**, also for US-dollar stocks (`Purchase Value`, `Sale Value`, `Value` include the conversion at the rate, and `Open/Close Conversion Rate` is only informational). Unit prices are in the instrument's currency, so we do not compute values from them.
3. **Time is in UTC** (`Time (UTC)`), so we store it without any time zone conversion.
4. **We take the account number from the `Closed Positions`/`Cash Operations` sheets.** In the `Open Positions` sheet the account number is wrong: in all three files it is the main account's number. The open positions sheet belongs to the account from the other sheets (the `Product` column matches).
5. **The main “My Trades” account is pass-through.** A deposit arrives there from outside (`Deposit`), and from there by transfer to IKE/IKZE (`IKE deposit` / `IKZE deposit`, negative on the main account and positive on the target). The main account's balance is 0, and the sum of its external deposits equals the sum of transfers to IKE and IKZE.
6. **Every sheet ends with a total row**, which has to be skipped, but we use it for correctness checks (section 6).
7. **Partial closings share a `Position ID`.** One position bought as 3.4 units and sold in three orders is three rows with the same `Position ID`. The purchase cost is split proportionally to volume. So `Position ID` is not a unique key (details in 4.3).
8. **The `Open Positions` sheet has two kinds of rows:** a summary row for the instrument (empty `Type` column, no open time) and position rows (`Type = BUY`, the `Instrument/Position` column holds the `Position ID`, there is an `Open time`). We take only the position rows. The sum of their `Value` equals the `Open position value` metric, and the summary rows counted together would give double the value.
9. **We do not parse the `Comment` column.** Its format varies (`OPEN BUY 0.9658 @ 118.82` and `OPEN BUY YEXT.US 3/3.4046 @ 9.15`), and everything we need is in structured columns.
10. **Positions from corporate actions** (e.g. `spinoff`) have no purchase operation in `Cash Operations` and have a purchase cost of 0. The percentage result of such a cycle may be undefined (section 7).
11. **Operation types in the sample:** `Stock purchase`, `Stock sell`, `Deposit`, `IKE deposit`, `IKZE deposit`, `Dividend`, `Free funds interest`, `SEC fee`. It has no withdrawals or taxes, so we map those types by name pattern (below).
12. **Relations consistent with the data (checked on all files):** `Profit/Loss = Gross Profit − Commission`; `Gross Profit = Sale Value − Purchase Value`; the count and sum of `Stock sell` rows equals the count and sum of `Sale Value` in closed positions.

### 4.3 Parser rules

1. We recognize sheets by name, and find the table header row by known column names (not by row number). Date cells may be `Date` objects or ISO text, and `Position ID` and `ID` are normalized to text.
2. Rows without required fields (totals, empty) are skipped. Every remaining row goes through `zod` validation, and an invalid one ends up in the preview's warnings and does not abort the import.
3. Mapping the cash operation `Type` to `kind` (the raw type stays in `raw_type`):

   | Type pattern                             | `kind`                          |
   | ---------------------------------------- | ------------------------------- |
   | `Deposit`, `IKE deposit`, `IKZE deposit` | `deposit` (deposit/transfer)    |
   | `IKE return …`, `IKZE return …`          | `deposit` (money coming back)   |
   | contains `withdraw`                      | `withdrawal`                    |
   | `Stock purchase` / `Stock sell`          | `stock_purchase` / `stock_sell` |
   | `Dividend`                               | `dividend`                      |
   | `Free funds interest`                    | `interest`                      |
   | contains `fee` (e.g. `SEC fee`)          | `fee`                           |
   | contains `tax`                           | `tax` (hidden in the UI)        |
   | other                                    | `other` (with a warning)        |

4. Deduplication keys:
   - **cash operations:** `(account_id, ID)`. `ID` is unique within the file and stable across exports,
   - **closed positions:** `dedup_key = Position ID | Close Time (ms) | Volume | Sale Value | Purchase Value | #n`, where `#n` is the occurrence number of an identical row in the file. On the sample, `Position ID | Close Time | Volume` alone gave collisions: once a row identical in every column, once two rows differing only in `Sale Value` by a cent. Identical rows are interchangeable, so only their count matters,
   - **open positions:** no deduplication, because it is a state snapshot (section 5).

> The temporary analysis scripts were removed after stage 3. `pnpm xtb:verify` (`scripts/verify-xtb.mts`) took over their role.

## 5. Data model (Drizzle / PostgreSQL)

Amounts are `numeric(18,2)`, volumes and unit prices `numeric(20,6)`, time `timestamptz`.

```
accounts
  id                serial PK
  xtb_account_no    text UNIQUE        -- from the Closed Positions / Cash Operations sheets
  product           text               -- "IKE" | "IKZE" | "My Trades" (from the Product column)
  created_at

imports
  id                uuid PK
  account_id        FK accounts
  file_name         text
  file_sha256       text               -- for the “this file was already uploaded” warning
  date_from, date_to  timestamptz      -- export range (UTC)
  exported_at       timestamptz        -- "Data as of report generated"
  open_value        numeric(18,2)      -- the "Open position value" metric
  open_profit       numeric(18,2)      -- the "Open position profit" metric
  file_totals       jsonb              -- total rows from the file, for checks: cash_total, closed_total
  status            enum(pending, confirmed, rejected)
  staged            jsonb NULL         -- parsed NEW records (only when pending)
  summary           jsonb              -- counters: new / skipped / warnings
  created_at, decided_at

cash_operations                         -- append-only
  id                bigserial PK
  account_id, import_id
  xtb_id            text               -- the ID column
  raw_type          text
  kind              enum(deposit, withdrawal, stock_purchase, stock_sell,
                         dividend, interest, fee, tax, other)
  occurred_at       timestamptz
  amount            numeric(18,2)
  ticker, instrument_name, category   text NULL
  position_id       text NULL
  comment           text
  UNIQUE(account_id, xtb_id)

closed_positions                        -- append-only, one row per closing
  id                bigserial PK
  account_id, import_id
  position_id       text               -- NOT unique (partial closings)
  dedup_key         text               -- see 4.3
  ticker, instrument_name, category   text
  volume            numeric(20,6)
  open_price, close_price             numeric(20,6)
  opened_at, closed_at                timestamptz
  purchase_value, sale_value, gross_profit, profit_loss, commission   numeric(18,2)
  comment           text NULL          -- e.g. "SNT.PL spinoff"
  UNIQUE(account_id, dedup_key)

open_positions                          -- state snapshot from a given import
  id                bigserial PK
  account_id, import_id (ON DELETE CASCADE)
  position_id       text
  ticker, instrument_name, category   text
  volume            numeric(20,6)
  value             numeric(18,2)      -- current value in PLN
  net_profit        numeric(18,2)      -- purchase cost = value − net_profit
  open_price, current_price           numeric(20,6)
  opened_at         timestamptz
```

**Why open positions are in a separate table:** an open position is a state, not an operation, and it changes with every export (market price, and later closing). Each approved import adds its own snapshot, and we do not change old ones. We treat the snapshot from the import with the latest `exported_at` for a given account as “current”, not the one from the most recently uploaded file. This way uploading an older file does not roll the state back.

An open and a closed position need no deduplication against each other, because they describe different parts of the volume. A partially closed position appears in both (the closed part and the remaining open part) and is not counted twice.

## 6. Import flow and deduplication

1. `/import`: the user selects or drags one or more `.xlsx` files (at most one per account, 10 MB in total).
2. The `uploadImport(formData)` action reads every file before saving anything, then for each file:
   - parses the file and recognizes the account (creates an `accounts` record if there is none),
   - runs **correctness checks** on the total rows from the file and shows them in the preview: the sum of cash operations equals the `Total` row, the sum of closed positions' `Profit/Loss` equals the `Profit/loss` row, the sum of open positions' `Value` equals the `Open position value` metric. A discrepancy is a warning about a possible parsing error,
   - detects a **data gap**: if the file's `date_from` is later than the `date_to` of the account's last approved import, operations from the interval in between are missing. We compute the cash balance from the sum of all operations, so a gap would falsify the portfolio value. The preview shows a red warning,
   - computes the file's SHA-256. If the file was already approved, a warning appears in the preview (not a block),
   - checks with one query which deduplication keys are already in the database,
   - saves `imports` with status `pending` and only the **new** records in `staged`,
   - redirects to `/import/[id]`, or for several files to `/import/batch?id=…&id=…`.
3. `/import/[id]` shows the preview (the UI is described in section 8).
4. `confirmImports(ids)` in a single transaction, so several files are approved all or none:
   - inserts the records from `staged` via `INSERT … ON CONFLICT DO NOTHING`, which protects against a race and a double click,
   - saves the open positions snapshot,
   - sets `status = confirmed`, clears `staged` and invalidates the `portfolio` cache,
   - redirects to the dashboard and shows a toast “Dodano N rekordów” (N records added).
5. `rejectImports(ids)` sets `status = rejected`, clears `staged` and redirects to `/import`.

Guarantee from the requirements: an import never updates or deletes existing records, and unique indexes enforce this at the database level. Records are removed only when the user deletes an import (the history on `/import`): an approved one only while it is the account's newest approved import, which restores the state from before it. Pending imports of that account are then rejected.

**Recommendation for the user:** always export the file starting from the end date of the previous export (or earlier). Overlapping ranges are safe, a gap is not.

## 7. Domain logic

### Portfolio KPIs (the sum of accounts)

| KPI               | Formula                                                                                                                                                                                                                                                                                                       |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Total deposited   | Σ `amount` of `deposit` and `withdrawal` operations across all accounts. **Transfers between own accounts cancel out.**                                                                                                                                                                                       |
| Cash              | Σ `amount` of all the account's cash operations                                                                                                                                                                                                                                                               |
| Portfolio value   | Cash + `open_value` from the account's latest snapshot (i.e. Σ `value` of its open positions)                                                                                                                                                                                                                 |
| Profit/loss (PLN) | Portfolio value − Total deposited                                                                                                                                                                                                                                                                             |
| Profit/loss (%)   | Profit/loss ÷ Total deposited × 100                                                                                                                                                                                                                                                                           |
| XIRR (% per year) | Money-weighted return (`portfolio/xirr.ts`): the rate at which the dated deposits and withdrawals, compounded, give the final value (portfolio value, taxes added back). Same-day flows are netted. Shown only when the history spans at least 30 days. TWR is not computed (no historical portfolio values). |
| As of             | `exported_at` of the latest snapshot (for the sum of accounts the oldest of these dates, so freshness is not overstated)                                                                                                                                                                                      |

**Closed accounts without a file** (`portfolio/closed-accounts.ts`): closing IKE/IKZE shows up on the main account as `IKZE return full`, and XTB may no longer export the closed account. If a retirement account got a full return, nothing was sent there afterwards and its file is not imported, the sum of accounts counts it from the transfers: the money sent there stays in “total deposited”, and what did not come back is that account's result (in the history it is valued at cost until the return). Without this, the money sent there would disappear from the deposits and appear as profit. An account that is only missing, not closed, is left out. A closed account's file, if imported, has to be exported after the closing. Operations stored as `other` before returns were recognized are corrected when read.

**Results section** (`portfolio/performance.ts`, under the KPIs): a ranking of the 5 best and 5 worst investment cycles by profit (PLN), and the result by calendar year (Europe/Warsaw): a transaction counts in the year it was closed (commissions included), a dividend or cash fee in the year it was booked. Positions still open are shown separately as unrealized, and the yearly results plus the unrealized part add up to the sum of all cycle profits.

Why “deposited” is a sum across all accounts: an external deposit `+X` on the main account and a transfer `−X` from it to IKE cancel out, and the `+X` on IKE remains. So the result is the same whether or not the main account's file was uploaded, and it never counts the same money twice.

**Checked on the sample:** for IKE and IKZE the profit computed as `value − deposits` matches to the cent the sum of components: realized result of closed positions + unrealized result of open positions (`Open position profit`) + dividends + interest + fees. This relation is an extra correctness test during implementation.

**Taxes:** there are none in the sample (IKE/IKZE). If `tax` operations appear, we do not show them in the UI and do not include them in the cycles' result. We subtract their sum from the portfolio result (i.e. add them back), and the portfolio value remains the account's actual state.

### Investment cycles (`lib/portfolio/cycles.ts`)

Each position is an interval `[opened_at, closed_at]`, where `closed_at = ∞` for an open position. Sources: `closed_positions` rows and `open_positions` from the account's latest snapshot.

The algorithm for each (account, ticker) pair:

1. We sort the intervals by `opened_at`.
2. We merge overlapping intervals. If the next position opens after all earlier ones have closed, a new cycle begins.
3. A cycle is **open** if it contains at least one open position. Otherwise it is closed, and the close date is `max(closed_at)`.
4. Dividends and fees (`kind = dividend` or `fee`, same ticker) are assigned to the cycle whose interval they fall in. If they fall after a cycle closes, they go to the last cycle before them, and if before the first cycle, to the first.

The same instrument on IKE and on IKZE is two separate rows (cycles are per account). When there is more than one account, each row has a badge with the account name.

On the sample the algorithm gives 10 cycles (IKE, 9 instruments) and 32 cycles (IKZE, 29 instruments), 2 open per account.

### Cycle metrics

| Field                  | Formula                                                                                                         |
| ---------------------- | --------------------------------------------------------------------------------------------------------------- |
| Number of transactions | the number of rows (closings and open positions) in the cycle                                                   |
| Invested               | Σ `purchase_value` (closed) + Σ (`value` − `net_profit`) (open)                                                 |
| Value                  | Σ `sale_value` (closed) + Σ `value` (open)                                                                      |
| Dividends              | Σ dividends assigned to the cycle                                                                               |
| Fees                   | Σ `commission` and `fee` operations assigned to the cycle                                                       |
| **Profit/loss (PLN)**  | Value − Invested + Dividends + Fees (fees are negative)                                                         |
| **Profit/loss (%)**    | Profit/loss ÷ Invested × 100. When `Invested = 0` (e.g. a `spinoff` only), we show “—” instead of a percentage. |

The sum of the cycles' results differs from the portfolio result by interest on free funds (`interest`) and fees that cannot be assigned to an instrument. In the UI a tooltip with the exact difference explains this.

### Sorting, filtering, searching, pagination (`lib/portfolio/query.ts`)

- **Sorting:** open cycles first, sorted descending by the date of the last transaction. Then closed cycles, descending by close date (the longest-closed are last). A column header can also sort by any column (ascending, descending, back to the default), with the sort in the `sort` and `dir` URL parameters.
- **Status filter:** `all` (default), `open`, `closed`.
- **Search:** by ticker and instrument name, ignoring letter case and Polish characters. The input works live with a 750 ms debounce, and every change of the phrase or filter returns to page 1.
- **Pagination:** `size ∈ {15, 30, 50, 100}`, 15 by default. An invalid value in the URL falls back to the default.
- All table state is kept in the URL (`nuqs`), so refreshing the page does not lose it and the link can be shared. The status filter, page size and sorting are also remembered in `localStorage` and restored when the URL carries none of them.

## 8. UI and UX

Principles: one main screen (the dashboard), import as a separate step, amounts in `pl-PL` format (`12 345,67 zł`), profit in green and loss in red (always with a `+`/`−` sign, because color alone is not enough), light and dark mode, responsive layout (on mobile the table scrolls horizontally and the KPIs form a 2×2 grid). The UI text is in Polish, so the wireframes below show the Polish labels.

### Layout

```
┌────────────────────────────────────────────────────────────────────┐
│ ◆ XTB Tracker        Pulpit   Import            [Konto: Wszystkie▾] ◐ │
└────────────────────────────────────────────────────────────────────┘
```

### Dashboard `/`

```
Stan na 08.12.2026 (data ostatniego eksportu)

┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│ Wpłacono      │ │ Wartość       │ │ Zysk/strata   │ │ Zwrot         │
│ 48 000,00 zł │ │ 55 312,40 zł │ │ +7 312,40 zł │ │ +15,23 %     │
└──────────────┘ └──────────────┘ └──────────────┘ └──────────────┘

Inwestycje
┌──────────────────────────┐  [ Wszystkie | Otwarte | Zamknięte ]
│ 🔍 Szukaj instrumentu…    │
└──────────────────────────┘
┌──────────┬──────────┬────┬─────────────────────┬───────────┬───────────┬─────────┬─────────────┬────────┐
│Instrument│ Status   │ Tr.│ Okres               │Zainwest.  │ Wartość   │Dywidendy│ Zysk/strata │   %    │
├──────────┼──────────┼────┼─────────────────────┼───────────┼───────────┼─────────┼─────────────┼────────┤
│VWCE.DE   │● Otwarta │ 14 │ 03.2023 – teraz     │ 21 000,00 │ 25 870,10 │    0,00 │ +4 870,10   │ +23,2% │
│PKN.PL    │○ Zamkn.  │  5 │ 01.2024 – 06.2025   │  4 200,00 │  4 610,00 │  180,00 │   +584,00   │ +13,9% │
│ …        │          │    │                     │           │           │         │             │        │
└──────────┴──────────┴────┴─────────────────────┴───────────┴───────────┴─────────┴─────────────┴────────┘
Wierszy na stronę [15 ▾]            1–15 z 87          ‹  1  2  3  4  ›
```

- **Open positions** (`portfolio/open-positions.ts`) sit right under the KPIs: what is held now, largest value first, with the invested amount, value and unrealized profit or loss, and a total. Only unsold transactions count, without dividends, so the total profit equals the “unrealized” figure of the yearly results. 10 rows are listed, the rest behind “show all”; a row opens the cycle's page. No shares of the portfolio are shown.
- The whole row is clickable (with `cursor-pointer`, `hover` and keyboard support: the name is a link) and opens the cycle's page. On desktop a chevron marks it as clickable. Narrower screens hide columns step by step (status, period and count below 1280 px, invested and dividends below 1024 px), and on phones the percent and value move under the profit, so no column is off screen. The ranking entries on the dashboard open the same page.
- The “Transakcje” (transactions) column is a `×14` badge with a tooltip “Zsumowano 14 transakcji” (14 transactions summed).
- If a symbol has more than one cycle, a small note “cykl 2” (cycle 2) appears next to the name.
- Each instrument has a round icon: the company logo from Brandfetch (hotlinked, with a public client ID in `NEXT_PUBLIC_BRANDFETCH_CLIENT_ID`) or, when there is none, a fallback icon by kind (stock / ETF / other).
- Every column header sorts the table, and a “Resetuj sortowanie” (reset sorting) button restores the default order.
- While the filter, search or page changes, the table shows a loading state (`useTransition` + dimming).
- **Empty state** (no imports): a card with an icon illustration, the text “Nie masz jeszcze danych” (you have no data yet) and a “Wgraj plik z XTB” (upload an XTB file) button.
- **No search results:** “Brak inwestycji pasujących do «…»” (no investments matching) and a “Wyczyść filtry” (clear filters) button.

### Dividends `/dividends`

A page in the menu: totals, a bar chart by month of the chosen year (or by year for “all years”) with a table view, yearly totals, and the companies that paid the most in the chosen period (`portfolio/dividends.ts`). Months and years are in Warsaw time. Amounts are the `Dividend` operations; tax booked separately is not deducted.

### Investment details `/investments/[accountId]/[ticker]/[cycle]`

```
┌─────────────────────────────────────────────────────────────────┐
│ ← Wróć do inwestycji                                            │
│ VWCE.DE · Otwarta                                               │
│ 03.03.2023 – teraz · 14 transakcji · konto IKE                  │
│                                                                 │
│ Zainwestowano  Wartość      Dywidendy  Prowizje  Zysk/strata    │
│ 21 000,00 zł   25 870,10 zł 0,00 zł    0,00 zł   +4 870,10 zł   │
│                                                   +23,19 %      │
│ Transakcje                                                      │
│ ┌──────┬────────┬───────────────────┬───────────────────┬──────┐│
│ │Wolum.│ Kupno  │ Sprzedaż          │ Zakup → Wartość   │ Wynik││
│ │ 3    │03.03.23│ —  (otwarta)      │ 1 500 → 1 860     │ +360 ││
│ │      │ 500,00 │                   │                   │+24 % ││
│ │ 2    │05.04.23│ 12.06.24  612,30  │ 1 010 → 1 224     │ +214 ││
│ └──────┴────────┴───────────────────┴───────────────────┴──────┘│
│ Dywidendy (jeśli są): data · kwota                              │
└─────────────────────────────────────────────────────────────────┘
```

A page of its own with a “Wróć do inwestycji” (back to investments) link; the list's filters, sorting and page travel in the address, so going back restores them. The data comes from the already computed cycles, so it needs no extra query. Transactions are sorted chronologically by purchase date.

### Import `/import`

```
Import danych z XTB
┌───────────────────────────────────────────────────────────┐
│                     ⬆                                      │
│     Przeciągnij plik .xlsx tutaj lub kliknij, aby wybrać   │
│     Eksport z xStation: Historia konta → Eksportuj (XLSX)  │
└───────────────────────────────────────────────────────────┘
                                          [ Przeanalizuj plik ]
```

- Client-side validation (extension and size up to 10 MB) and server-side.
- While parsing, the button is in a loading state (`useActionState` / `pending`).
- A parsing error (e.g. it is not an XTB file) shows a readable `Alert` in place, without reloading the page.

### Import preview `/import/[id]`

```
Podgląd importu · konto 12345678 (IKE) · eksport z 08.12.2026
┌────────────────┐ ┌────────────────┐ ┌────────────────┐
│ Nowe operacje   │ │ Nowe zamknięte  │ │ Pominięte       │
│ gotówkowe: 12   │ │ pozycje: 3      │ │ (już w bazie): 241│
└────────────────┘ └────────────────┘ └────────────────┘
⚠ Ostrzeżenia (2) ▸ (expandable: unknown operation types, invalid rows)

[ Operacje gotówkowe (12) | Pozycje zamknięte (3) | Pozycje otwarte (8) ]
┌ table of new records for the active tab ───────────────────────────┐
└────────────────────────────────────────────────────────────────────┘

────────────────────────────────────────────── (sticky at the bottom) ──
                                  [ Odrzuć ]  [ Zatwierdź import (15) ]
```

- Below the summary cards is a row of **correctness checks** (✓/✗): sum of operations = the `Total` row, sum of closed results = the `Profit/loss` row, sum of open values = `Open position value`. When data from the interval between exports is missing, a red gap warning appears.
- “Open positions” is a state snapshot. The description under the tab: “Zastąpi aktualny stan otwartych pozycji (wycena na dzień eksportu)” (replaces the current state of open positions, valued at the export date).
- If there are no new records, the message “Wszystkie operacje z tego pliku są już w bazie” (all operations from this file are already in the database) appears, and the button changes to “Zaktualizuj tylko wycenę” (update the valuation only). Such an import still makes sense, because it refreshes the open positions' prices.
- If the file is older than the account's latest approved import, a note shows that the valuation will not be changed.
- “Odrzuć” (reject) requires confirmation in an `AlertDialog`. “Zatwierdź” (approve) is disabled after the click.
- An import that was already approved or rejected is read-only and has no buttons.

## 9. Implementation stages

**Stage 0. Preparation**

- Node 24 (`.nvmrc` exists), `corepack enable` (pnpm), checking that Docker works.
- A sample XLSX file in `sample-data/`.

**Stage 1. Skeleton and tooling**

- The Next.js 16 skeleton (created by `create-next-app`, then adapted: code moved to `src/`, the `@/*` alias points to `src/*`, ESLint removed).
- pnpm configuration per section 2.1: `packageManager`, `engines`, `preinstall` (`scripts/require-pnpm.mjs`), `.npmrc`, `pnpm-workspace.yaml`. Removing any `package-lock.json`.
- Adding oxlint (`.oxlintrc.json`, with the react, typescript, nextjs, import and jsx-a11y plugins; the `src/components/ui` files are excluded from linting and formatting) and oxfmt (`.oxfmtrc.json`).
- Scripts: `dev`, `build`, `start`, `lint`, `lint:fix`, `format`, `format:check`, `typecheck`. The `db:up`, `db:down`, `db:generate`, `db:migrate`, `db:studio` scripts arrive in stage 2, together with `docker-compose.yml` and Drizzle.
- `pnpm dlx shadcn@latest init` and `pnpm dlx shadcn@latest add …` (components), a layout with a header, `ThemeProvider`, `Toaster`.
- `.gitignore` (with `sample-data/` and `.env*`), `.env.example`, `README.md` (how to run).
- Checking TS 7 compatibility with `next build`.

**Stage 1 status: done.** `pnpm lint`, `pnpm format:check`, `pnpm typecheck` and `pnpm build` pass on Node 24 with TypeScript 7.0.2 (compatibility confirmed, so there is no need to pin an older version). The shadcn components were installed (the `base-nova` style, based on Base UI): button, card, table, dialog, alert-dialog, badge, input, select, tabs, toggle-group, pagination, skeleton, sonner, tooltip, separator, alert.

**Stage 2. Database**

- `docker-compose.yml`: only `postgres:19-alpine`, a named volume (mounted at `/var/lib/postgresql`, because since version 18 the image keeps data in a version subdirectory), a `pg_isready` healthcheck, port **5433** on `127.0.0.1` (5432 is taken by the local Postgres.app), credentials from `.env`.
- The Drizzle schema (section 5, adjusted to the file analysis), `drizzle.config.ts`, the first migration, the DB client as a singleton (safe for HMR).
- `lib/env.ts` with `DATABASE_URL` validation (zod).

**Stage 2 status: done.** `pnpm db:up` starts `postgres:19-alpine` (healthy), and `pnpm db:migrate` creates 5 tables from the `drizzle/0000_*.sql` migration. We verified in the database itself that unique indexes reject duplicates, `ON CONFLICT DO NOTHING` keeps the original row, and a bad enum is rejected. The Drizzle client works in Next.js, and a missing `DATABASE_URL` gives a readable error. The `postgres` package is version 4.3.0.

**Stage 3. XTB parser**

- Analysis of the sample files: **done**, results in section 4.
- `parser.ts`, `normalize.ts` (zod and type mapping), `dedup.ts` according to the rules in section 4.3.
- Verification: `pnpm xtb:verify` (`scripts/verify-xtb.mts`) parses the files from `sample-data/` and checks the file's sum checks, the uniqueness and stability of the deduplication keys, a simulation of importing again, and the relation from section 7 (value − deposits = sum of components, separately for each account and for the total).

**Stage 3 status: done.** The `src/lib/xtb` module: `parser.ts` (reading sheets by column names), `normalize.ts` (zod validation, operation type mapping), `dedup.ts` (keys and the split into new/known), `checks.ts` (sum checks), `parse.ts` (`parseXtbFile`), `types.ts`, `numbers.ts`. `pnpm xtb:verify` passes on all three files, and files that are corrupted, lack sheets, mix accounts or have bad rows give readable Polish messages (a bad row is skipped with a warning, and the sum check detects its absence).

Notes for stage 4: `parseXtbFile` returns dates as `Date`, so when saving to `imports.staged` (jsonb) they must be serialized and parsed again after reading. `exceljs` runs on the server side and may need an entry in `serverExternalPackages` in `next.config.ts`. The data gap and file duplicate (SHA-256) checks need the database, so they will live in the `uploadImport` action.

**Stage 4. Import flow**

- The `uploadImport`, `confirmImport`, `rejectImport` actions (return a typed result, and errors show up as an `Alert` or a toast).
- The `/import` and `/import/[id]` pages with a dropzone, summary, tabs, warnings and a sticky action bar.
- Manual check: importing a file, importing the same file again (0 new), importing a newer file (only the difference), rejection.

**Stage 4 status: done.** The flow works from the file to approved data:

- **Actions** (`src/actions/import.ts`): `uploadImport`, `confirmImport`, `rejectImport`. The logic is in `src/lib/import/service.ts`, and reading and writing `staged` (with date restoration) in `staged.ts`.
- **Pages:** `/import` (a file field with drag and drop, client and server validation, and a “Dane w bazie” card showing how far each account's data reaches) and `/import/[id]` (the preview: warnings, summary cards, sum checks, tabs with new records, the action bar).
- **Approval** is a single transaction with a lock on the import row (`FOR UPDATE`) and `ON CONFLICT DO NOTHING`. On success it redirects to `/?imported=N`, where `ImportedToast` shows a toast and clears the parameter from the URL.

Deviations and findings:

- The account (`accounts`) is created already when the file is uploaded, so a rejected import leaves an account without data. The dashboard (stage 6) shows only accounts with an approved import.
- The approve button has three variants: “Zatwierdź import (N)”, “Zaktualizuj tylko wycenę” (no new records) and a disabled “Brak zmian do zatwierdzenia” (no new records and the file is older than the account's last import).
- A data gap is detected relative to the end of the range of the account's last approved import. Holes between earlier imports are not detected (see `IDEAS.md`).
- Error pages (`notFound()`) have Polish text but **HTTP status 200**, because `notFound()` is called in the stream behind `Suspense`, after the page shell has been sent. In a local app this does not matter.
- The app has no login, so Server Actions are available to anyone who reaches the server. We run it locally and do not expose it to the internet.

Verification:

- `pnpm import:verify` (`scripts/verify-import.mts`) checks the flow on a real database: the preview saves nothing, approval, importing the same file again (0 new), a newer file (only the difference, and a changed amount of an existing operation does not overwrite the original), rejection, a race of two approvals, and gap detection. The script runs only on a database whose name ends with `_test`.
- A scenario in a real browser (Chrome, Playwright run outside the repository) passed in full: file selection, client and server errors, the preview and tabs, approval with a toast, the read-only view, a duplicate file, rejection, invalid URLs and no console errors.

**Stage 5. Portfolio logic**

- `cycles.ts`, `metrics.ts`, `query.ts`, `format.ts` and the cache with `cacheTag("portfolio")`.

**Stage 5 status: done.** The logic lives in `src/lib/portfolio/` and is split into pure layers with no database dependency, data loading, and a thin cache layer:

- `types.ts` (inputs and results), `cycles.ts` (grouping positions into cycles), `metrics.ts` (cycle profit, KPIs), `build.ts` (`buildPortfolio`: accounts, KPIs of all accounts together, cycles), `query.ts` (URL parameters, search, filter, sorting, pagination).
- `data.ts` (`server-only`) reads the database: each account's last approved import, cash operation sums by kind, dividends and fees, closed positions, and open positions only from the latest snapshot.
- `get-portfolio.ts`: `getPortfolio()` with `"use cache"`, `cacheTag("portfolio")` and `cacheLife("max")`. It is invalidated by `updateTag("portfolio")` after an import is approved.

Deviations and findings:

- Positions belong to one cycle when their time intervals overlap or touch (an open position lasts “to infinity”). Payouts and fees go to the instrument's last cycle that started no later than the event, and earlier ones to the first cycle. Events without a ticker or with an unknown ticker are “unassigned”.
- Position costs (commissions, regulatory fees) are `profit_loss − (sale − purchase)`, so a transaction's result = value − purchase + costs.
- Portfolio profit = value − deposits (taxes added back, so they are not visible in the result). The difference versus the sum of cycles (`unallocated`) is interest on cash and a possible remainder. On the sample data the remainder is 0, so cycles and interest fully explain the result. The dashboard shows this in a tooltip.
- The percentage is `null` (shown as “—” in the UI) when the base is 0 (e.g. a position from a company spin-off with no purchase cost, or no deposits).
- The cached result must be serializable: amounts are text, and dates are `Date` (verified to survive the cache).
- `getPortfolio()` must be called only after reading runtime data (e.g. `await searchParams`), otherwise the database query would run during `next build`.

Verification:

- `pnpm portfolio:verify` (`scripts/verify-portfolio.mts`): part 1 on synthetic data (cycles, assigning payouts, metrics, KPIs, queries), part 2 on the files from `sample-data/` through a test database: the number of cycles and transactions, profit identities, agreement of cash and deposits with the files, order, pagination, search, and behavior with a newer and an older open positions snapshot. Runs only on a `_test` database.
- The cache was checked on a production server in Chrome: the result is constant until an import is approved through the interface, and afterwards it refreshes (`updateTag`).

**Stage 6. Dashboard**

- KPIs, account switcher, toolbar (search with a 750 ms debounce and the status filter), table, pagination with a page-size selector, details modal, empty and loading states.

**Stage 6 status: done.** The dashboard (`src/app/page.tsx`, the investments table later moved to its own page `src/app/investments/page.tsx`, and `src/components/dashboard/`):

- The page is a thin shell: a header and `Suspense` with a skeleton, and inside a server component that first reads `searchParams`, then calls `getPortfolio()` and `queryInvestments()`. Only the current page's rows (with their transactions, so the modal makes no extra queries) reach the client.
- The table state (`account`, `status`, `q`, `page`, `size`, and later `sort` and `dir`) lives in the URL via `nuqs` (`shallow: false`, so every change renders the page on the server, and `useTransition` dims the table). `NuqsAdapter` is in `layout.tsx`. Purely default parameters do not reach the URL.
- Search: the field reacts immediately, while the URL and the query update 750 ms after the last keystroke (`limitUrlUpdates: debounce(750)`, `history: "replace"`). Changing the phrase, status, account or page size returns to page 1.
- Components: `kpi-cards` (4 cards with tooltips, including the breakdown of the result into investments and interest), `account-switcher`, `investments-toolbar` (search and the status filter with counts), `investments-table`, `table-pagination` (15/30/50/100, page numbers with an ellipsis), `cycle-dialog` (modal), `dashboard-skeleton`. Also added `Percent` and the `formatMonth` and `formatSignedPercent` formatting.

Deviations and findings:

- For each transaction the modal shows the buy and sell price per unit (for an open position the current price) in the instrument's currency. The XTB file **does not give the currency**, so `src/lib/portfolio/currency.ts` infers it from the symbol's suffix (`.US` USD, `.PL` PLN, `.DE` and other euro-area exchanges EUR, etc.), and for London (`.UK`) from the PLN-per-price-unit rate (`purchase cost / (volume × price)`: below 0.2 it is GBX, from 4.5 GBP, otherwise USD). It is a heuristic, so the modal notes that the currency is inferred. When the exchange cannot be recognized, the price has no currency. We do not store the “Open/Close Conversion Rate” columns from the file, because it would require a schema change and backfilling already imported records.
- Invalid URL parameters fall back to defaults. (An account switcher in the header was part of this stage and was later removed, see stage 9.)
- The whole row is clickable with the mouse, and for the keyboard (Tab, Enter, Space) there is a button in the first column. This way the `<tr>` element does not need a role.
- Amounts always have a thousands separator (`useGrouping: "always"`), because `pl-PL` skips it for four-digit numbers by default, which made columns look inconsistent.
- Next.js keeps previous pages hidden in the DOM (e.g. the import preview after navigating to the dashboard), so in browser tests selectors must be narrowed to the visible page.

Verification (Chrome, production build, a test database with the sample files): KPIs consistent with `portfolio:verify`, the status filter, search with a debounce (the URL changes after ≥ 750 ms, not earlier), no results and “Wyczyść filtry”, pagination and page-size change, the modal (mouse, Enter on the button, Escape), the account switcher, a refresh that preserves state, invalid parameters, a mobile view without horizontal page scrolling, dark mode, the empty state, and the full flow “upload a file → approve → dashboard with a toast” with no console errors.

**Stage 7. Polish**

- Accessibility (focus, aria-labels, keyboard support in the table), the mobile view, tooltips explaining formulas, `error.tsx` and `not-found.tsx`.
- `pnpm lint`, `pnpm format:check`, `pnpm typecheck` and `pnpm build` without errors.
- Completing the README.

**Stage 7 status: done.**

- **Error pages:** `src/app/error.tsx` (an error boundary with a “Spróbuj ponownie” (try again) button and a hint about `pnpm db:up`), `src/app/global-error.tsx` (when the layout fails) and `src/app/not-found.tsx`. In this Next.js version the error prop is `retry` (not `reset`) and `error` has type `unknown`.
- **Accessibility:** a “Przejdź do treści” (skip to content) link, a table caption for screen readers, formula tooltips available from the keyboard (`InfoHint` is a button with an `aria-label`, opened on focus) next to the KPIs and in the “Zainwestowano” and “Zysk / strata” headers, `aria-pressed` on the status filter, a scrollable import preview with focus, a Polish label for the modal close button, `prefers-reduced-motion` in `globals.css`. Profit and loss colors have a contrast of at least 4.5:1 (green darkened to `emerald-700`).
- **Mobile view:** KPI cards in a 2×2 grid, the table scrolling horizontally inside its frame, a full-screen modal, the import preview tabs one under another (previously they pushed the page horizontally).
- Removed the unused `ui/pagination` component (pagination is custom, with Polish labels).

Verification (Chrome, production build, test database): an `axe-core` audit (WCAG 2.0/2.1 A and AA and best practices) with no violations on the dashboard, in the modal, in the “no results” state, on the import and preview pages and on the 404, in light and dark mode and on a phone. A keyboard-only test: a link that skips navigation, a tooltip on focus, Space and Enter open the modal, focus stays in the modal and returns to the row after closing, the filter from the keyboard. The error boundary with an unavailable database (a server with a bad `DATABASE_URL`) shows a message and keeps the app header.

**Stage 8. Table and app extras**

- Sorting by any column (`sort` and `dir` in the URL, applied on the server before pagination, empty values last), a “Resetuj sortowanie” button, and remembering the status filter, page size and sorting in `localStorage`.
- PWA: `src/app/manifest.ts`, an SVG favicon, `apple-icon`, and PNG icons generated at build time (`/pwa-icons/<name>`, including a maskable one). No service worker, so no offline mode.
- Instrument icons in the table and the modal: logos from the Brandfetch Logo API (hotlinked; a public client ID in `NEXT_PUBLIC_BRANDFETCH_CLIENT_ID`) looked up by domain from the manual `LOGO_DOMAINS` map or by symbol for `.US` tickers, with a fallback icon by `category` (stock / ETF / other).

**Stage 9. Server components and shared types**

- The interface language moved from `localStorage` to a cookie (`xtb-tracker-locale`), set by a Server Action. `next-intl` reads it in `src/i18n/request.ts`, so pages are rendered on the server already translated. The static shell is a text-free skeleton.
- Components are server components by default. Client components are only the interactive parts: navigation highlighting, the language and theme controls, the list's controls (`investments-params.tsx` holds one shared transition, so the table dims for every change), clickable rows, expanders, charts, the period switch and the import forms and dialogs.
- The account switcher and the `?account=` parameter were removed: every page shows all accounts together.
- Shared types and constants: `lib/domain.ts` (account kinds, operation kinds, statuses, instrument and cycle references), `lib/routes.ts`, `lib/dates.ts`, `lib/portfolio/search-params.ts` (the list's URL parameters, one definition for the server and the browser), `lib/chart-colors.ts`.
- Rendering on the server brought two things to watch: Node's and the browser's `Intl` data differ in places (compact numbers), and an image can fail to load before React attaches `onError`.

## 10. Acceptance criteria

- [x] The project installs and runs only through pnpm: `npm install` is blocked, and the repository has only `pnpm-lock.yaml`.
- [x] `docker compose up -d` starts only Postgres, and `pnpm db:migrate` creates the schema.
- [x] Uploading an XTB file shows a preview. Nothing reaches the operation tables before approval.
- [x] Uploading the same file again shows 0 new operations. A newer file shows only the missing records, and existing records stay unchanged.
- [x] Rejecting an import changes no data.
- [x] The dashboard shows: total deposited, portfolio value, profit/loss in PLN and %, the “as of” date.
- [x] The table shows investment cycles with the number of summed transactions, status, profit/loss in PLN and %.
- [x] Clicking a row opens a page with the individual transactions (and dividends).
- [x] Filter: all / open / closed.
- [x] Order: open on top, then closed from the latest close date.
- [x] Pagination 15 / 30 / 50 / 100, 15 by default.
- [x] Live search with a 750 ms debounce.
- [x] Taxes are not shown anywhere or included in the cycles' result.
- [x] `lint`, `format:check`, `typecheck` and `build` pass.

**Criteria verification (09.12.2026): all 14 met.** Checked from scratch on a fresh test database, in Chrome on a production build, on the files from `sample-data/`:

- Points 1-2: the preinstall guard rejects `npm` and `yarn` (code 1) and lets `pnpm` through, there is one lockfile (`pnpm-lock.yaml`), `docker compose` has one service (Postgres), and `pnpm db:migrate` on an empty database creates 5 tables.
- Points 3-5: after uploading a file the operation tables have 0 rows until approval, and rejection does not change them. The same file gives 0 new records. The IKZE file without its 10 newest operations, then the full one: the preview showed exactly the 10 missing, 10 were added (327 → 337), earlier rows unchanged and without duplicates. Overwriting a changed amount of an existing operation is checked by `pnpm import:verify`.
- Points 6-12: the dashboard, table, modal (12 transactions and 6 dividends for one instrument), the status filter, order (4 open, then 38 closed descending by close date), pagination and search with a debounce (the URL changes 910 ms after the first character, not earlier).
- Point 13: the UI has no word “podatek” (tax). A real `tax` operation (−50 zł) inserted into the database lowered cash and portfolio value by 50 zł, but did not change the profit, the cycles' result or the total profit.
- Point 14: `lint`, `format:check`, `typecheck` and `build` finish with code 0 with no warnings. `xtb:verify`, `import:verify` and `portfolio:verify` pass too.

Change after verification: page size 15 was added and set as the default (the new values: 15 / 30 / 50 / 100, i.e. 25 replaced by 30), which was checked again in the browser and in `portfolio:verify`. Limitations: the sample has only 42 cycles, so page sizes 50 and 100 give the same view on it (truncation is checked by `portfolio:verify` on 60 synthetic cycles). The order of closed ones in the browser was checked to the month, and to the day in `portfolio:verify`. A file with rows removed served as the “older export”, not a real older export from XTB.

## 11. Risks and open issues

As of 09.12.2026. Six previously listed risks (the XLSX format, the data gap, unknown operation types, files from different date ranges, TS 7 with Next 16 and withholding tax on dividends) were checked by tests and removed from the list. Two remain open, because the previously recorded handling turned out to be untrue.

| Risk                                    | Status and proposal                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No login, and Server Actions are public | **Open.** The database listens only on `127.0.0.1`, but the app server (`next dev` and `next start`) listens on all interfaces (`*:3100`), and a request by LAN address returned HTTP 200. Any device on the same network sees the data and can upload, approve and reject imports. Proposal: run the server with `-H 127.0.0.1` in the `dev` and `start` scripts.                                                                                              |
| Local default Node 18                   | **Open.** `engine-strict=true` does not abort `pnpm install` (pnpm 12 only shows an “Unsupported engine” warning), so the note “will report a version error” was untrue. `pnpm build` and `pnpm dev` under Node 18 do end with a readable Next.js error (it requires Node 20.9 or newer). Proposal: also check the Node version in the `preinstall` script (`scripts/require-pnpm.mjs`). Until then, run `nvm use` before working (`.nvmrc` points to Node 24). |
