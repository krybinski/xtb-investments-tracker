import type { Msg } from "@/lib/message";
import type { IntegrityCheck, ParseWarning } from "@/lib/xtb/types";

/** Import summary saved in `imports.summary` (only JSON-safe values). */
export type ImportSummary = {
  counts: {
    cashNew: number;
    cashKnown: number;
    closedNew: number;
    closedKnown: number;
    openPositions: number;
  };
  warnings: ParseWarning[];
  checks: IntegrityCheck[];
  /** The same file (SHA-256) was already approved. */
  duplicateOf: { importId: string; decidedAt: string | null } | null;
  /** This file's range starts after the end of the account's last approved import range. */
  gap: { previousDateTo: string } | null;
  /** The account number was previously saved with a different kind (Product). */
  productMismatch: { stored: string; file: string } | null;
  /** How many records were actually added after approval. */
  inserted?: { cash: number; closed: number; open: number };
};

export type ActionResult = { error: Msg } | undefined;
