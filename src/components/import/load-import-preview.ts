import { z } from "zod";
import type { ImportPreviewData } from "@/components/import/import-preview-view";
import { getImportWithAccount, getLatestConfirmedExportedAt } from "@/lib/import/service";
import { parseStaged, type StagedImport } from "@/lib/import/staged";
import { ImportStatus } from "@/lib/domain";

const idSchema = z.uuid();

/** What a preview of one import needs; `null` for an unknown or malformed id. */
export async function loadImportPreview(id: string): Promise<ImportPreviewData | null> {
  if (!idSchema.safeParse(id).success) return null;

  const data = await getImportWithAccount(id);
  if (!data) return null;
  const pending = data.import.status === ImportStatus.Pending;

  let staged: StagedImport | null = null;
  let stagedBroken = false;
  if (pending) {
    try {
      staged = parseStaged(data.import.staged);
    } catch {
      stagedBroken = true;
    }
  }

  const latestExportedAt = pending ? await getLatestConfirmedExportedAt(data.account.id) : null;

  return {
    // The raw staged rows are not needed by the view (they come parsed in `staged`).
    imp: { ...data.import, staged: null },
    account: data.account,
    staged,
    stagedBroken,
    latestExportedAt,
  };
}
