import { notFound } from "next/navigation";
import { z } from "zod";
import { ImportPreviewView } from "@/components/import/import-preview-view";
import { parseStaged, type StagedImport } from "@/lib/import/staged";
import { getImportWithAccount, getLatestConfirmedExportedAt } from "@/lib/import/service";

const idSchema = z.uuid();

export async function ImportPreview({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!idSchema.safeParse(id).success) notFound();

  const data = await getImportWithAccount(id);
  if (!data) notFound();
  const pending = data.import.status === "pending";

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

  return (
    <ImportPreviewView
      // The raw staged rows are not needed by the view (they come parsed in `staged`).
      imp={{ ...data.import, staged: null }}
      account={data.account}
      staged={staged}
      stagedBroken={stagedBroken}
      latestExportedAt={latestExportedAt}
    />
  );
}
