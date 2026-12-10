import { ImportHistoryView } from "@/components/import/import-history-view";
import { getImportHistory } from "@/lib/import/service";

/** The uploaded files, each of which can be taken back. */
export async function ImportHistory() {
  const items = await getImportHistory();
  if (items.length === 0) return null;
  return <ImportHistoryView items={items} />;
}
