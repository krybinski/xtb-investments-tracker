# Ideas for later

## Tests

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
