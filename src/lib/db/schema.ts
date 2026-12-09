import {
  bigserial,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import type { ImportSummary } from "@/lib/import/types";
import { CASH_OPERATION_KINDS } from "@/lib/xtb/types";

// Amounts in PLN, volumes and unit prices. `numeric` comes back from the database as a string, so
// we do arithmetic with decimal.js, not with floats.
const money = (name: string) => numeric(name, { precision: 18, scale: 2 });
const quantity = (name: string) => numeric(name, { precision: 20, scale: 6 });
const timestamptz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const importStatus = pgEnum("import_status", ["pending", "confirmed", "rejected"]);

export const cashOperationKind = pgEnum("cash_operation_kind", CASH_OPERATION_KINDS);

export const accounts = pgTable("accounts", {
  id: serial("id").primaryKey(),
  // Number from the Closed Positions / Cash Operations sheets (it is sometimes wrong in Open Positions).
  xtbAccountNo: text("xtb_account_no").notNull().unique(),
  // Value of the Product column: "IKE", "IKZE" or "My Trades" (the main account).
  product: text("product").notNull(),
  createdAt: timestamptz("created_at").notNull().defaultNow(),
});

export const imports = pgTable(
  "imports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.id),
    fileName: text("file_name").notNull(),
    fileSha256: text("file_sha256").notNull(),
    // Export range (UTC) from the file header.
    dateFrom: timestamptz("date_from").notNull(),
    dateTo: timestamptz("date_to").notNull(),
    // "Data as of report generated": the moment the open positions are valued at.
    exportedAt: timestamptz("exported_at").notNull(),
    openValue: money("open_value").notNull(),
    openProfit: money("open_profit").notNull(),
    // Total rows from the file (Total, Profit/loss), used to check that parsing is correct.
    fileTotals: jsonb("file_totals")
      .$type<{ cashTotal: string | null; closedTotal: string | null }>()
      .notNull()
      .default({ cashTotal: null, closedTotal: null }),
    status: importStatus("status").notNull().default("pending"),
    // Parsed NEW records awaiting approval. Cleared after the decision.
    staged: jsonb("staged").$type<unknown>(),
    // Counters and warnings shown in the preview.
    // Always set when an import is created. The empty object is only the column default.
    summary: jsonb("summary")
      .$type<ImportSummary>()
      .notNull()
      .default({} as ImportSummary),
    createdAt: timestamptz("created_at").notNull().defaultNow(),
    decidedAt: timestamptz("decided_at"),
  },
  (t) => [
    index("imports_account_status_exported_idx").on(t.accountId, t.status, t.exportedAt),
    index("imports_file_sha256_idx").on(t.fileSha256),
  ],
);

// Append-only: we neither update nor delete existing rows.
export const cashOperations = pgTable(
  "cash_operations",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.id),
    importId: uuid("import_id")
      .notNull()
      .references(() => imports.id),
    // The ID column from the file: unique within an account and stable across exports.
    xtbId: text("xtb_id").notNull(),
    rawType: text("raw_type").notNull(),
    kind: cashOperationKind("kind").notNull(),
    occurredAt: timestamptz("occurred_at").notNull(),
    amount: money("amount").notNull(),
    ticker: text("ticker"),
    instrumentName: text("instrument_name"),
    category: text("category"),
    positionId: text("position_id"),
    comment: text("comment").notNull().default(""),
  },
  (t) => [
    uniqueIndex("cash_operations_account_xtb_id_uq").on(t.accountId, t.xtbId),
    index("cash_operations_account_occurred_idx").on(t.accountId, t.occurredAt),
    index("cash_operations_account_ticker_idx").on(t.accountId, t.ticker),
  ],
);

// Append-only. One row per closing, so a position closed in parts
// has several rows with the same position_id (hence the separate dedup_key).
export const closedPositions = pgTable(
  "closed_positions",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.id),
    importId: uuid("import_id")
      .notNull()
      .references(() => imports.id),
    positionId: text("position_id").notNull(),
    // Position ID | Close Time (ms) | Volume | Sale Value | Purchase Value | #n
    dedupKey: text("dedup_key").notNull(),
    ticker: text("ticker").notNull(),
    instrumentName: text("instrument_name").notNull(),
    category: text("category").notNull(),
    volume: quantity("volume").notNull(),
    openPrice: quantity("open_price").notNull(),
    closePrice: quantity("close_price").notNull(),
    openedAt: timestamptz("opened_at").notNull(),
    closedAt: timestamptz("closed_at").notNull(),
    purchaseValue: money("purchase_value").notNull(),
    saleValue: money("sale_value").notNull(),
    grossProfit: money("gross_profit").notNull(),
    profitLoss: money("profit_loss").notNull(),
    commission: money("commission").notNull().default("0"),
    comment: text("comment"),
  },
  (t) => [
    uniqueIndex("closed_positions_account_dedup_uq").on(t.accountId, t.dedupKey),
    index("closed_positions_account_ticker_idx").on(t.accountId, t.ticker),
  ],
);

// Snapshot of the open positions from one import. We do not change old snapshots,
// and treat the one with the latest exported_at for the account as current.
export const openPositions = pgTable(
  "open_positions",
  {
    id: bigserial("id", { mode: "number" }).primaryKey(),
    accountId: integer("account_id")
      .notNull()
      .references(() => accounts.id),
    importId: uuid("import_id")
      .notNull()
      .references(() => imports.id, { onDelete: "cascade" }),
    positionId: text("position_id").notNull(),
    ticker: text("ticker").notNull(),
    instrumentName: text("instrument_name").notNull(),
    category: text("category").notNull(),
    volume: quantity("volume").notNull(),
    // Current value in PLN. Purchase cost = value - net_profit.
    value: money("value").notNull(),
    netProfit: money("net_profit").notNull(),
    openPrice: quantity("open_price").notNull(),
    currentPrice: quantity("current_price").notNull(),
    openedAt: timestamptz("opened_at").notNull(),
  },
  (t) => [
    index("open_positions_import_idx").on(t.importId),
    index("open_positions_account_ticker_idx").on(t.accountId, t.ticker),
  ],
);

export type Account = typeof accounts.$inferSelect;
export type Import = typeof imports.$inferSelect;
export type CashOperation = typeof cashOperations.$inferSelect;
export type ClosedPosition = typeof closedPositions.$inferSelect;
export type OpenPosition = typeof openPositions.$inferSelect;
