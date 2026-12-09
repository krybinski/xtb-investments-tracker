# Ideas for later

## Tests

- **Unit tests (Vitest):** the XTB parser (on an anonymized fixture file), cash operation type normalization, deduplication, the cycle algorithm (overlapping positions, reopening, partial closings, a dividend after closing), metrics and amount formatting.
- **Integration tests:** the import Server Actions against a real Postgres (Testcontainers or a separate database in docker compose), including idempotent approval and `ON CONFLICT`.
- **E2E tests (Playwright):** upload, preview, approval and the dashboard; filter, debounced search, pagination, modal.
  - The import flow has already been clicked through by hand once in Chrome (Playwright outside the repository): file selection, client and server errors, preview and tabs, approval with a toast, read-only view, duplicate file, rejection and invalid URLs. It can be turned into a permanent test.
- Convert the `xtb:verify` and `import:verify` scripts into Vitest tests, and create the test database automatically (Testcontainers).
- **CI (GitHub Actions):** lint, format:check, typecheck, tests and build.

## Data and valuation

- Live prices for open positions from an external API (e.g. Stooq), including XTB ticker mapping and a price cache.
- Current value of open positions (live): periodic valuation refresh, so you can see whether a position is rising or falling (change since the last reading and since purchase, green/red color, up/down arrow). Uses the same price source and ticker mapping as the item above.
- Import history (`/imports`) with the option to preview and delete abandoned `pending` imports.
- Detecting gaps between earlier import ranges. Today we only warn about a gap after the end of the last import.
- Merging the preview of several files (IKE, IKZE and the main account) into one import with a single approval.
- Automatically cleaning up `pending` imports older than N days.
- Editing account labels (IKE / IKZE) and full instrument names.

## IKE / IKZE

- A counter of the yearly IKE and IKZE deposit limits (deposited in a given year vs the limit) with a warning when approaching the limit.
- A per-account breakdown of the result.

## Analytics

- **A chart of the portfolio state for every day**, if possible. Lines: portfolio value, total deposits and optionally profit/loss. Possible, but the XTB file is not enough for a faithful daily valuation. Variants from the simplest:
  1. _Points from imports._ Each approved import saves `equity` for the export day, so the chart has as many points as there were exports. Needs no new data, but has no daily values.
  2. _Reconstruction from the operation history, without market prices._ For each day we compute cash (the sum of cash operations up to that day) and held positions at purchase price (from position open and close dates). Gives a daily “deposited vs invested” line, but without price fluctuations. Requires importing the account's full history from its opening.
  3. _Full daily valuation._ Variant 2 plus historical closing prices (e.g. Stooq, free daily CSVs for GPW, the US and Germany). The day's value is cash + Σ(volume × closing price). Requires:
     - mapping XTB tickers to the price source's tickers (e.g. `VWCE.DE`),
     - a `daily_prices` cache table (we fetch only the missing days),
     - handling days without quotes (we carry forward the last known price),
     - currency conversion if the instrument is not in PLN (NBP rates, table A),
     - a consistency check: the value computed for the export day should be close to `equity` from the file.
       Recommendation: start with variants 1 and 2 (they do not depend on an external source), and add 3 together with the live prices from the “Data and valuation” section, because both use the same source and ticker mapping.
- Charts for each account separately (e.g. value, deposits and result over time), with the option to switch between accounts like in the account switcher on the dashboard.
- Portfolio structure (share of instruments and asset classes).
- A ranking of the best and worst investments, yearly result.
- Time-weighted and money-weighted rate of return (TWR / XIRR).
