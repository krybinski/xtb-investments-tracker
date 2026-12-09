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

// Kwoty w PLN, wolumeny i ceny jednostkowe. `numeric` wraca z bazy jako string, więc
// arytmetykę robimy na decimal.js, a nie na floatach.
const money = (name: string) => numeric(name, { precision: 18, scale: 2 });
const quantity = (name: string) => numeric(name, { precision: 20, scale: 6 });
const timestamptz = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });

export const importStatus = pgEnum("import_status", ["pending", "confirmed", "rejected"]);

export const cashOperationKind = pgEnum("cash_operation_kind", CASH_OPERATION_KINDS);

export const accounts = pgTable("accounts", {
  id: serial("id").primaryKey(),
  // Numer z arkuszy Closed Positions / Cash Operations (w Open Positions bywa błędny).
  xtbAccountNo: text("xtb_account_no").notNull().unique(),
  // Wartość kolumny Product: "IKE", "IKZE" albo "My Trades" (konto główne).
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
    // Zakres eksportu (UTC) z nagłówka pliku.
    dateFrom: timestamptz("date_from").notNull(),
    dateTo: timestamptz("date_to").notNull(),
    // "Data as of report generated": chwila, na którą są wyceny pozycji otwartych.
    exportedAt: timestamptz("exported_at").notNull(),
    openValue: money("open_value").notNull(),
    openProfit: money("open_profit").notNull(),
    // Wiersze sum z pliku (Total, Profit/loss), używane do kontroli poprawności parsowania.
    fileTotals: jsonb("file_totals")
      .$type<{ cashTotal: string | null; closedTotal: string | null }>()
      .notNull()
      .default({ cashTotal: null, closedTotal: null }),
    status: importStatus("status").notNull().default("pending"),
    // Sparsowane NOWE rekordy do zatwierdzenia. Czyszczone po decyzji.
    staged: jsonb("staged").$type<unknown>(),
    // Liczniki i ostrzeżenia pokazywane w podglądzie.
    // Zawsze ustawiane przy tworzeniu importu. Pusty obiekt to tylko domyślna wartość kolumny.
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

// Tylko dopisywane (append-only): istniejących wierszy nie aktualizujemy ani nie usuwamy.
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
    // Kolumna ID z pliku: unikalna w obrębie konta i stabilna między eksportami.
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

// Tylko dopisywane. Jeden wiersz na każde zamknięcie, więc pozycja zamknięta częściami
// ma kilka wierszy z tym samym position_id (stąd osobny dedup_key).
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

// Zrzut stanu pozycji otwartych z jednego importu. Starych zrzutów nie zmieniamy,
// a za aktualny uznajemy ten z najnowszym exported_at dla konta.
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
    // Aktualna wartość w PLN. Koszt zakupu = value - net_profit.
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
