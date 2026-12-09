import { z } from "zod";
import {
  CASH_OPERATION_KINDS,
  type NewCashOperation,
  type NewClosedPosition,
  type NewOpenPosition,
} from "@/lib/xtb/types";

// Nowe rekordy czekające na zatwierdzenie trafiają do `imports.staged` (jsonb), gdzie daty są tekstem ISO.
// Przy odczycie parsujemy je z powrotem, więc `Date` jest odtwarzany przez `z.coerce.date()`.

const date = z.coerce.date();
const nullableText = z.string().nullable();

const cashOperationSchema = z.object({
  xtbId: z.string(),
  rawType: z.string(),
  kind: z.enum(CASH_OPERATION_KINDS),
  occurredAt: date,
  amount: z.string(),
  ticker: nullableText,
  instrumentName: nullableText,
  category: nullableText,
  positionId: nullableText,
  comment: z.string(),
}) satisfies z.ZodType<NewCashOperation>;

const closedPositionSchema = z.object({
  positionId: z.string(),
  dedupKey: z.string(),
  ticker: z.string(),
  instrumentName: z.string(),
  category: z.string(),
  volume: z.string(),
  openPrice: z.string(),
  closePrice: z.string(),
  openedAt: date,
  closedAt: date,
  purchaseValue: z.string(),
  saleValue: z.string(),
  grossProfit: z.string(),
  profitLoss: z.string(),
  commission: z.string(),
  comment: nullableText,
}) satisfies z.ZodType<NewClosedPosition>;

const openPositionSchema = z.object({
  positionId: z.string(),
  ticker: z.string(),
  instrumentName: z.string(),
  category: z.string(),
  volume: z.string(),
  value: z.string(),
  netProfit: z.string(),
  openPrice: z.string(),
  currentPrice: z.string(),
  openedAt: date,
}) satisfies z.ZodType<NewOpenPosition>;

export const stagedImportSchema = z.object({
  cashOperations: z.array(cashOperationSchema),
  closedPositions: z.array(closedPositionSchema),
  openPositions: z.array(openPositionSchema),
});

export type StagedImport = z.infer<typeof stagedImportSchema>;

/** Odczyt `imports.staged`. Rzuca, jeśli zawartość jest uszkodzona. */
export function parseStaged(value: unknown): StagedImport {
  return stagedImportSchema.parse(value);
}
