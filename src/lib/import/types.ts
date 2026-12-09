import type { IntegrityCheck, ParseWarning } from "@/lib/xtb/types";

/** Podsumowanie importu zapisane w `imports.summary` (tylko wartości bezpieczne dla JSON). */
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
  /** Ten sam plik (SHA-256) był już zatwierdzony. */
  duplicateOf: { importId: string; decidedAt: string | null } | null;
  /** Zakres tego pliku zaczyna się po końcu zakresu ostatniego zatwierdzonego importu konta. */
  gap: { previousDateTo: string } | null;
  /** Numer konta był wcześniej zapisany z innym rodzajem (Product). */
  productMismatch: { stored: string; file: string } | null;
  /** Ile rekordów faktycznie dodano po zatwierdzeniu. */
  inserted?: { cash: number; closed: number; open: number };
};

export type ActionResult = { error: string } | undefined;
