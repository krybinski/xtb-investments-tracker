import { z } from "zod";
import { CashOperationKind } from "@/lib/domain";
import {
  type NewCashOperation,
  type NewClosedPosition,
  type NewOpenPosition,
} from "@/lib/xtb/types";

// New records awaiting approval go to `imports.staged` (jsonb), where dates are ISO text.
// On read we parse them back, so `Date` is restored by `z.coerce.date()`.

const date = z.coerce.date();
const nullableText = z.string().nullable();

const cashOperationSchema = z.object({
  xtbId: z.string(),
  rawType: z.string(),
  kind: z.enum(CashOperationKind),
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

/** Reads `imports.staged`. Throws if the content is corrupted. */
export function parseStaged(value: unknown): StagedImport {
  return stagedImportSchema.parse(value);
}
