import { notFound } from "next/navigation";
import { ImportBatchView } from "@/components/import/import-batch-view";
import { loadImportPreview } from "@/components/import/load-import-preview";
import { MAX_IMPORT_FILES } from "@/lib/import/limits";

export async function ImportBatch({
  searchParams,
}: {
  searchParams: Promise<{ id?: string | string[] }>;
}) {
  const { id } = await searchParams;
  const ids = [...new Set([id ?? []].flat())].slice(0, MAX_IMPORT_FILES);
  const loaded = await Promise.all(ids.map(loadImportPreview));
  const items = loaded.filter((item) => item !== null);
  if (items.length === 0 || items.length !== ids.length) notFound();
  return <ImportBatchView items={items} />;
}
