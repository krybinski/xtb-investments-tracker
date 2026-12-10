// Every address of the app in one place.

export const ROUTES = {
  dashboard: "/",
  investments: "/investments",
  dividends: "/dividends",
  import: "/import",
} as const;

/** Set on the dashboard's address after an import is approved: how many records were added. */
export const IMPORTED_PARAM = "imported";

export const importPreviewPath = (id: string) => `${ROUTES.import}/${id}`;

export const importBatchPath = (ids: readonly string[]) =>
  `${ROUTES.import}/batch?${new URLSearchParams(ids.map((id) => ["id", id]))}`;

export const importedPath = (records: number) => `${ROUTES.dashboard}?${IMPORTED_PARAM}=${records}`;
